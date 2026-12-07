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

    getInvoices: builder.query<{ invoices: Invoice[]; pagination?: { limit: number; skip: number; total: number; hasMore: boolean } }, { limit?: number; skip?: number; search?: string; status?: string; startDate?: string; endDate?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' } | void>({
      query: (params) => ({ url: API_ENDPOINTS.invoice.all, params: params ?? { limit: 100, skip: 0 } }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        return { invoices: listFrom<Invoice>(response, 'invoices'), pagination: objectValue(payload?.pagination) as { limit: number; skip: number; total: number; hasMore: boolean } | undefined };
      },
      providesTags: [{ type: 'Invoice', id: 'LIST' }],
    }),

    /** Create and update use server-authoritative invoice routes. */
    upsertInvoice: builder.mutation<unknown, { body: Omit<UpsertInvoiceRequest, 'number' | 'payment' | 'subtotal' | 'total' | 'discount'> & { discount?: string | number }; idempotencyKey: string }>({
      query: ({ body, idempotencyKey }) => ({
        url: body._id ? API_ENDPOINTS.invoice.detail(body._id) : API_ENDPOINTS.invoice.create,
        method: body._id ? 'PUT' : 'POST',
        headers: body._id ? undefined : { 'Idempotency-Key': idempotencyKey },
        body: Object.fromEntries(Object.entries(body).filter(([key]) => key !== '_id')),
      }),
      transformResponse: (response: unknown) => unwrapSuccessPayload(response),
      // Preserve the legacy server response contract until its replacement ships.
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
    sendInvoice: builder.mutation<unknown, { invoiceId: string; idempotencyKey: string }>({
      query: ({ invoiceId, idempotencyKey }) => ({
        url: API_ENDPOINTS.invoice.send,
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: { invoiceId },
      }),
      transformResponse: (response: unknown) => unwrapSuccessPayload(response),
    }),

    getInvoice: builder.query<Invoice, string>({
      query: (invoiceId) => API_ENDPOINTS.invoice.detail(invoiceId),
      transformResponse: (response: unknown) => (objectValue(unwrapSuccessPayload(response))?.invoice ?? unwrapSuccessPayload(response)) as Invoice,
      providesTags: (_result, _error, id) => [{ type: 'Invoice', id }],
    }),
    getInvoiceDelivery: builder.query<unknown, string>({ query: (id) => API_ENDPOINTS.invoice.delivery(id) }),
    updateInvoiceStatus: builder.mutation<unknown, { invoiceId: string; status: 'void' | 'archived'; reason?: string }>({
      query: ({ invoiceId, ...body }) => ({ url: API_ENDPOINTS.invoice.status(invoiceId), method: 'PATCH', body }),
      transformResponse: (response: unknown) => unwrapSuccessPayload(response),
      invalidatesTags: (_result, _error, { invoiceId }) => [{ type: 'Invoice', id: invoiceId }, { type: 'Invoice', id: 'LIST' }],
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
  useGetInvoiceQuery,
  useGetInvoiceDeliveryQuery,
  useUpdateInvoiceStatusMutation,
  useUpsertInvoiceMutation,
  useSendInvoiceMutation,
  useGetCustomersQuery,
  useUpsertCustomerMutation,
  useGetItemsQuery,
  useUpsertItemMutation,
} = dataApi;
