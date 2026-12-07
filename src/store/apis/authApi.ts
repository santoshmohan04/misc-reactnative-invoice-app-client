import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryApi, FetchArgs } from '@reduxjs/toolkit/query';
import { API_ENDPOINTS } from '@shared-contracts';
import { RefreshMutex, extractAccessToken, extractRefreshToken, unwrapSuccessPayload } from '@shared-api';
import { getApiUrl } from '@config/env';
import { setCredentials, setUser, updateTokens, logout } from '../slices/authSlice';
import type { RootState } from '../index';
import type { User } from '../../types';
import type { LoginRequest, RegisterRequest, UpdateUserRequest } from '../../types/api';
import { instrumentApiError, instrumentApiSuccess } from '../../shared/observability/apiInstrumentation';
import { withLatencyMetric } from '../../shared/observability/performance';

// Single shared mutex prevents concurrent token refresh calls
const refreshMutex = new RefreshMutex();

const isUser = (value: unknown): value is User => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.email === 'string' && typeof candidate.name === 'string';
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' ? value as Record<string, unknown> : null;

/**
 * Custom base query that adds auth header and handles automatic token refresh on 401.
 */
const baseQueryWithReauth = async (args: string | FetchArgs, api: BaseQueryApi, extraOptions: {}) => {
  const state = api.getState() as RootState;
  const token = state.auth.token;
  const request: FetchArgs = typeof args === 'string' ? { url: args } : { ...args };
  const headers = new Headers();
  if (request.headers instanceof Headers) {
    request.headers.forEach((value, key) => headers.set(key, value));
  } else if (Array.isArray(request.headers)) {
    request.headers.forEach(([key, value]) => headers.set(key, value));
  } else if (request.headers) {
    Object.entries(request.headers).forEach(([key, value]) => { if (value !== undefined) headers.set(key, value); });
  }
  if (token) {
    headers.set('authorization', `Bearer ${token}`);
  }
  request.headers = headers;

  const baseQuery = fetchBaseQuery({ baseUrl: getApiUrl() });
  let result = await withLatencyMetric(`auth:${request.url}`, () =>
    baseQuery(request, api, extraOptions),
  );

  if (result.error && 'status' in result.error && result.error.status === 401) {
    const currentToken = (api.getState() as RootState).auth.token;
    // A concurrent request may already have refreshed this token. Retry with
    // the current access token before attempting another rotation.
    const newTokens = currentToken && currentToken !== token
      ? { token: currentToken, refreshToken: null }
      : await refreshMutex.run(async () => {
      const refreshState = api.getState() as RootState;
      const refreshResult = await withLatencyMetric('auth:refresh_token', () =>
        baseQuery(
          {
            url: API_ENDPOINTS.user.refreshPrimary,
            method: 'POST',
            body: { refresh_token: refreshState.auth.refreshToken },
          },
          api,
          extraOptions,
        ),
      );

      if (refreshResult.data) {
        const payload = unwrapSuccessPayload(refreshResult.data);
        const newAccessToken = extractAccessToken(undefined, payload);
        const newRefreshToken = extractRefreshToken(undefined, payload);

        if (newAccessToken) {
          api.dispatch(
            updateTokens({
              access_token: newAccessToken,
              refresh_token: newRefreshToken ?? undefined,
            }),
          );
          instrumentApiSuccess('auth_refresh_success');
          return { token: newAccessToken, refreshToken: newRefreshToken };
        }
      }

      instrumentApiError('auth_refresh_failure', refreshResult.error ?? new Error('Token refresh failed'));
      // A transport/server outage is not proof that a refresh token is revoked.
      // Keep the persisted session available for cached/offline startup and retry later.
      const refreshStatus = refreshResult.error && 'status' in refreshResult.error
        ? refreshResult.error.status
        : undefined;
      if (refreshStatus === 401 || refreshStatus === 403 || (refreshResult.data && !extractAccessToken(undefined, refreshResult.data))) {
        api.dispatch(logout());
      }
      return null;
      });

    if (newTokens?.token) {
      headers.set('authorization', `Bearer ${newTokens.token}`);
      request.headers = headers;
      result = await withLatencyMetric(`auth:retry:${request.url}`, () =>
        baseQuery(request, api, extraOptions),
      );
    }
  }

  return result;
};

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['User'],
  endpoints: (builder) => ({
    login: builder.mutation<unknown, LoginRequest>({
      query: (credentials) => ({
        url: API_ENDPOINTS.user.login,
        method: 'POST',
        body: credentials,
      }),
      onQueryStarted: async (_, { dispatch, queryFulfilled }) => {
        try {
          const { data } = await queryFulfilled;
          const payload = unwrapSuccessPayload(data);
          const accessToken = extractAccessToken(undefined, payload);
          const user = asRecord(payload)?.user;
          if (!isUser(user) || !accessToken) throw new Error('Login response is missing required session data');
          dispatch(
            setCredentials({
              user,
              access_token: accessToken,
              refresh_token: extractRefreshToken(undefined, payload) ?? undefined,
            }),
          );
          instrumentApiSuccess('login');
        } catch (error) {
          instrumentApiError('login', error, {
            baseUrl: getApiUrl(),
            endpoint: API_ENDPOINTS.user.login,
          });
        }
      },
    }),

    register: builder.mutation<unknown, RegisterRequest & { phone: string; address: string; base_currency: string; company?: string }>({
      query: (credentials) => ({
        url: API_ENDPOINTS.user.register,
        method: 'POST',
        body: credentials,
      }),
      onQueryStarted: async (_, { dispatch, queryFulfilled }) => {
        try {
          const { data } = await queryFulfilled;
          const payload = unwrapSuccessPayload(data);
          const accessToken = extractAccessToken(undefined, payload);
          const user = asRecord(payload)?.user;
          if (!isUser(user) || !accessToken) throw new Error('Registration response is missing required session data');
          dispatch(
            setCredentials({
              user,
              access_token: accessToken,
              refresh_token: extractRefreshToken(undefined, payload) ?? undefined,
            }),
          );
          instrumentApiSuccess('register');
        } catch (error) {
          instrumentApiError('register', error);
        }
      },
    }),

    getCurrentUser: builder.query<unknown, void>({
      query: () => API_ENDPOINTS.user.profile,
      providesTags: ['User'],
    }),

    updateUser: builder.mutation<unknown, UpdateUserRequest>({
      query: (body) => ({
        url: API_ENDPOINTS.user.edit,
        method: 'POST',
        body,
      }),
      onQueryStarted: async (_, { dispatch, queryFulfilled }) => {
        try {
          const { data } = await queryFulfilled;
          const payload = unwrapSuccessPayload(data);
          const updatedUser =
            payload && typeof payload === 'object' && 'user' in payload
              ? payload.user
              : undefined;
          if (isUser(updatedUser)) {
            // Update Redux auth state with new user data from server
            dispatch(setUser(updatedUser));
          }
          instrumentApiSuccess('update_user');
        } catch (error) {
          instrumentApiError('update_user', error);
        }
      },
      invalidatesTags: ['User'],
    }),

    logoutUser: builder.mutation<unknown, string | null>({
      query: (refreshToken) => ({
        url: API_ENDPOINTS.user.logout,
        method: 'DELETE',
        body: { refresh_token: refreshToken },
      }),
      onQueryStarted: async (_, { dispatch, queryFulfilled }) => {
        try {
          await queryFulfilled;
          dispatch(logout());
          instrumentApiSuccess('logout');
        } catch {
          dispatch(logout());
          instrumentApiError('logout', new Error('Logout request failed'));
        }
      },
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useGetCurrentUserQuery,
  useUpdateUserMutation,
  useLogoutUserMutation,
} = authApi;
