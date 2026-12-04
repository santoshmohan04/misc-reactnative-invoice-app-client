import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_ENDPOINTS } from '@shared-contracts';
import { unwrapSuccessPayload } from '@shared-api';
import { getApiUrl } from '@config/env';
import type { RootState } from '../index';
import { instrumentApiError, instrumentApiSuccess } from '../../shared/observability/apiInstrumentation';
import { withLatencyMetric } from '../../shared/observability/performance';
import type { Invoice, Customer, Item } from '../../types/domain';
import type { UpsertCustomerRequest, UpsertInvoiceRequest, UpsertItemRequest } from '../../types/api';

const objectValue = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' ? value as Record<string, unknown> : null;

const listFrom = <T>(response: unknown, key: string): T[] => {
  const payload = unwrapSuccessPayload(response);
  if (Array.isArray(payload)) return payload as T[];
  const list = objectValue(payload)?.[key];
  return Array.isArray(list) ? list as T[] : [];
};

/**
 * Base query: adds authorization header from Redux auth state.
 */
const rawBaseQuery = fetchBaseQuery({
  baseUrl: getApiUrl(),
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.token;
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

const baseQuery: typeof rawBaseQuery = async (args, api, extraOptions) => {
  const operation = typeof args === 'string' ? args : args.url;
  return withLatencyMetric(`data:${operation ?? 'request'}`, () =>
    rawBaseQuery(args, api, extraOptions),
  );
};

/**
 * Data API – CRUD for invoices, customers, and items.
 * Matches actual backend endpoints (single edit endpoint handles create + update).
 */
export const dataApi = createApi({
  reducerPath: 'dataApi',
  baseQuery,
  tagTypes: ['Invoice', 'Customer', 'Item'],
  endpoints: (builder) => ({

    // ── INVOICE ──────────────────────────────────────────────────────────────

    getInvoices: builder.query<Invoice[], void>({
      query: () => API_ENDPOINTS.invoice.all,
      transformResponse: (response: unknown) => listFrom<Invoice>(response, 'invoices'),
      providesTags: [{ type: 'Invoice', id: 'LIST' }],
    }),

    /** Create (no _id) or update (with _id) an invoice via POST /invoice/edit */
    upsertInvoice: builder.mutation<unknown, { body: UpsertInvoiceRequest; idempotencyKey: string }>({
      query: ({ body, idempotencyKey }) => ({
        url: API_ENDPOINTS.invoice.edit,
        method: 'POST',
        body,
        headers: { 'idempotency-key': idempotencyKey },
      }),
      transformResponse: (response: unknown) => unwrapSuccessPayload(response),
      // Invoice number and record identity are assigned by the server.
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          instrumentApiSuccess('upsert_invoice');
        } catch (err) {
          instrumentApiError('upsert_invoice', err, {
            hasOptimisticUpdate: false,
          });
        }
      },
      invalidatesTags: [{ type: 'Invoice', id: 'LIST' }],
    }),

    /** Send invoice by email (POST /invoice/send) */
    sendInvoice: builder.mutation<unknown, { invoiceId: string }>({
      query: (body) => ({
        url: API_ENDPOINTS.invoice.send,
        method: 'POST',
        body,
      }),
      transformResponse: (response: unknown) => unwrapSuccessPayload(response),
    }),

    // ── CUSTOMER ─────────────────────────────────────────────────────────────

    getCustomers: builder.query<Customer[], void>({
      query: () => API_ENDPOINTS.customer.all,
      transformResponse: (response: unknown) => listFrom<Customer>(response, 'customers'),
      providesTags: [{ type: 'Customer', id: 'LIST' }],
    }),

    /** Create (no _id) via POST /customer/create, or update (with _id) via PUT /customer/:id */
    upsertCustomer: builder.mutation<unknown, UpsertCustomerRequest>({
      query: ({ _id, ...body }) =>
        _id
          ? { url: `/customer/${_id}`, method: 'PUT', body }
          : { url: API_ENDPOINTS.customer.create, method: 'POST', body },
      transformResponse: (response: unknown) => unwrapSuccessPayload(response),
      async onQueryStarted(_, { queryFulfilled }) {
        try {
          await queryFulfilled;
          instrumentApiSuccess('upsert_customer');
        } catch (error) {
          instrumentApiError('upsert_customer', error);
        }
      },
      invalidatesTags: [{ type: 'Customer', id: 'LIST' }],
    }),

    // ── ITEM ─────────────────────────────────────────────────────────────────

    getItems: builder.query<Item[], void>({
      query: () => API_ENDPOINTS.item.all,
      transformResponse: (response: unknown) => listFrom<Item>(response, 'items'),
      providesTags: [{ type: 'Item', id: 'LIST' }],
    }),

    /** Create (no _id) via POST /item/create, or update (with _id) via PUT /item/:id */
    upsertItem: builder.mutation<unknown, UpsertItemRequest>({
      query: ({ _id, ...body }) =>
        _id
          ? { url: `/item/${_id}`, method: 'PUT', body }
          : { url: API_ENDPOINTS.item.create, method: 'POST', body },
      transformResponse: (response: unknown) => unwrapSuccessPayload(response),
      async onQueryStarted(_, { queryFulfilled }) {
        try {
          await queryFulfilled;
          instrumentApiSuccess('upsert_item');
        } catch (error) {
          instrumentApiError('upsert_item', error);
        }
      },
      invalidatesTags: [{ type: 'Item', id: 'LIST' }],
    }),
  }),
});

export const {
  useGetInvoicesQuery,
  useUpsertInvoiceMutation,
  useSendInvoiceMutation,
  useGetCustomersQuery,
  useUpsertCustomerMutation,
  useGetItemsQuery,
  useUpsertItemMutation,
} = dataApi;
