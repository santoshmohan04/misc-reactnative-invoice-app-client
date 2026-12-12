import type {
  BaseQueryApi,
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  FetchBaseQueryMeta,
} from '@reduxjs/toolkit/query';
import { API_ENDPOINTS } from '@shared-contracts';
import {
  RefreshMutex,
  extractAccessToken,
  extractRefreshToken,
  unwrapSuccessPayload,
} from '@shared-api';
import type { RootState } from '../index';
import { logout, updateTokens } from '../slices/authSlice';
import { instrumentApiError, instrumentApiSuccess } from '../../shared/observability/apiInstrumentation';
import { withLatencyMetric } from '../../shared/observability/performance';

type AuthenticatedBaseQuery = BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError,
  {},
  FetchBaseQueryMeta
>;

const refreshMutex = new RefreshMutex();

const withAuthorization = (args: string | FetchArgs, token: string | null): FetchArgs => {
  const request: FetchArgs = typeof args === 'string' ? { url: args } : { ...args };
  const headers = new Headers();
  if (request.headers instanceof Headers) {
    request.headers.forEach((value, key) => headers.set(key, value));
  } else if (Array.isArray(request.headers)) {
    request.headers.forEach(([key, value]) => headers.set(key, value));
  } else if (request.headers) {
    Object.entries(request.headers).forEach(([key, value]) => {
      if (value !== undefined) headers.set(key, value);
    });
  }
  if (token) headers.set('authorization', `Bearer ${token}`);
  request.headers = headers;
  return request;
};

const isUnauthorized = (error: FetchBaseQueryError | undefined): boolean =>
  error?.status === 401;

const isRefreshRequest = (args: string | FetchArgs): boolean => {
  const url = typeof args === 'string' ? args : args.url;
  return url.split('?')[0] === API_ENDPOINTS.user.refreshPrimary;
};

const authStateOf = (api: BaseQueryApi): RootState['auth'] =>
  (api.getState() as RootState).auth;

const runWithMetric = (
  baseQuery: AuthenticatedBaseQuery,
  args: string | FetchArgs,
  api: BaseQueryApi,
  extraOptions: {},
  operation: string,
) => withLatencyMetric(
  operation,
  () => baseQuery(args, api, extraOptions),
  (result) => Boolean(result.error),
);

export const createAuthenticatedBaseQuery = (
  baseQuery: AuthenticatedBaseQuery,
  operationPrefix: 'auth' | 'data',
): AuthenticatedBaseQuery => async (args, api, extraOptions) => {
  const initialAuth = authStateOf(api);
  const initialSessionVersion = initialAuth.sessionVersion;
  const initialToken = initialAuth.token;
  const operationUrl = (typeof args === 'string' ? args : args.url).split('?')[0];

  let result = await runWithMetric(
    baseQuery,
    withAuthorization(args, initialToken),
    api,
    extraOptions,
    `${operationPrefix}:${operationUrl}`,
  );

  if (!isUnauthorized(result.error) || isRefreshRequest(args)) return result;

  const currentAuth = authStateOf(api);
  if (
    !initialAuth.isAuthenticated ||
    currentAuth.sessionVersion !== initialSessionVersion ||
    !currentAuth.isAuthenticated
  ) {
    return result;
  }

  if (currentAuth.token && currentAuth.token !== initialToken) {
    return runWithMetric(
      baseQuery,
      withAuthorization(args, currentAuth.token),
      api,
      extraOptions,
      `${operationPrefix}:retry:${operationUrl}`,
    );
  }

  const refreshToken = initialAuth.refreshToken;
  if (!refreshToken) {
    api.dispatch(logout());
    return result;
  }

  const refreshed = await refreshMutex.run(async () => {
    const auth = authStateOf(api);
    if (auth.sessionVersion !== initialSessionVersion || !auth.isAuthenticated) return null;

    if (auth.token && auth.token !== initialToken) {
      return { token: auth.token, refreshToken: auth.refreshToken };
    }

    if (!auth.refreshToken || auth.refreshToken !== refreshToken) return null;

    const refreshResult = await runWithMetric(
      baseQuery,
      {
        url: API_ENDPOINTS.user.refreshPrimary,
        method: 'POST',
        body: { refresh_token: refreshToken },
      },
      api,
      extraOptions,
      `${operationPrefix}:refresh_token`,
    );

    const payload = refreshResult.data === undefined
      ? undefined
      : unwrapSuccessPayload(refreshResult.data);
    const accessToken = extractAccessToken(refreshResult.meta?.response, payload);
    const nextRefreshToken = extractRefreshToken(refreshResult.meta?.response, payload);

    if (refreshResult.error || !accessToken) {
      instrumentApiError(
        'auth_refresh_failure',
        refreshResult.error ?? new Error('Refresh response is missing an access token'),
      );

      const failedAuth = authStateOf(api);
      if (
        failedAuth.sessionVersion === initialSessionVersion &&
        failedAuth.token === initialToken &&
        failedAuth.refreshToken === refreshToken &&
        (
          refreshResult.error?.status === 401 ||
          refreshResult.error?.status === 403 ||
          (!refreshResult.error && refreshResult.data !== undefined && !accessToken)
        )
      ) {
        api.dispatch(logout());
      }
      return null;
    }

    const latestAuth = authStateOf(api);
    if (
      latestAuth.sessionVersion !== initialSessionVersion ||
      latestAuth.token !== initialToken ||
      latestAuth.refreshToken !== refreshToken ||
      !latestAuth.isAuthenticated
    ) {
      return null;
    }

    const tokens = {
      token: accessToken,
      refreshToken: nextRefreshToken ?? refreshToken,
    };
    api.dispatch(updateTokens({
      access_token: tokens.token,
      refresh_token: tokens.refreshToken,
    }));
    instrumentApiSuccess('auth_refresh_success');
    return tokens;
  });

  const latestAuth = authStateOf(api);
  if (
    !refreshed?.token ||
    latestAuth.sessionVersion !== initialSessionVersion ||
    !latestAuth.isAuthenticated ||
    latestAuth.token !== refreshed.token
  ) {
    return result;
  }

  result = await runWithMetric(
    baseQuery,
    withAuthorization(args, refreshed.token),
    api,
    extraOptions,
    `${operationPrefix}:retry:${operationUrl}`,
  );
  return result;
};
