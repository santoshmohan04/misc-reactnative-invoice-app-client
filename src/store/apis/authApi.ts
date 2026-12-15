import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_ENDPOINTS } from '@shared-contracts';
import { extractAccessToken, extractRefreshToken, unwrapSuccessPayload } from '@shared-api';
import { getApiUrl } from '@config/env';
import { setCredentials, setUser, logout } from '../slices/authSlice';
import { createAuthenticatedBaseQuery } from './authenticatedBaseQuery';
import type { User } from '../../types';
import type { LoginRequest, RegisterRequest, UpdateUserRequest } from '../../types/api';
import { instrumentApiError, instrumentApiSuccess } from '../../shared/observability/apiInstrumentation';

const isUser = (value: unknown): value is User => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.email === 'string' && typeof candidate.name === 'string';
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' ? value as Record<string, unknown> : null;

const baseQueryWithReauth = createAuthenticatedBaseQuery(
  fetchBaseQuery({ baseUrl: getApiUrl() }),
  'auth',
);

interface RecoveryResponse {
  success: boolean;
  message: string;
  data: null;
}

interface ResetPasswordRequest {
  token: string;
  password: string;
  confirmPassword: string;
}

interface ChangePasswordRequest {
  email: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['User'],
  endpoints: (builder) => ({
    requestPasswordReset: builder.mutation<RecoveryResponse, { email: string }>({
      query: (body) => ({ url: API_ENDPOINTS.user.passwordResetRequest, method: 'POST', body }),
    }),
    confirmPasswordReset: builder.mutation<RecoveryResponse, ResetPasswordRequest>({
      query: (body) => ({ url: API_ENDPOINTS.user.passwordResetConfirm, method: 'POST', body }),
    }),
    changePassword: builder.mutation<RecoveryResponse, ChangePasswordRequest>({
      query: (body) => ({ url: API_ENDPOINTS.user.changePassword, method: 'PATCH', body }),
    }),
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

    getCurrentUser: builder.query<User, void>({
      query: () => API_ENDPOINTS.user.profile,
      transformResponse: (response: unknown): User => {
        const payload = unwrapSuccessPayload(response);
        const user = asRecord(payload)?.user ?? payload;
        if (!isUser(user)) {
          throw new Error('Profile response is missing required user data');
        }
        return user;
      },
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
  useRequestPasswordResetMutation,
  useConfirmPasswordResetMutation,
  useChangePasswordMutation,
} = authApi;
