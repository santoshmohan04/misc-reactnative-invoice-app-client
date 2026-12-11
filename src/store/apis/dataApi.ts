import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_ENDPOINTS } from '@shared-contracts';
import { unwrapSuccessPayload } from '@shared-api';
import { getApiUrl } from '@config/env';
import { createAuthenticatedBaseQuery } from './authenticatedBaseQuery';
import { instrumentApiError, instrumentApiSuccess } from '../../shared/observability/apiInstrumentation';
import type { Invoice, Customer, Item } from '../../types/domain';
import type { UpsertCustomerRequest, UpsertInvoiceRequest, UpsertItemRequest } from '../../types/api';

const objectValue = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' ? value as Record<string, unknown> : null;

const listFrom = <T>(response: unknown, key: string): T[] => {
  const payload = unwrapSuccessPayload(response);
  if (Array.isArray(payload)) return payload as T[];
  const list = objectValue(payload)?.[key];
  if (!Array.isArray(list)) {
    throw new Error(`The API response did not contain a valid ${key} list.`);
  }
  return list as T[];
};

export interface ListQueryParams {
  page?: number;
  limit?: number;
  skip?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: string;
  startDate?: string;
  endDate?: string;
}

export interface ListPagination {
  page: number;
  limit: number;
  skip: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

const paginationFrom = (value: unknown): ListPagination | undefined => {
  const pagination = objectValue(value);
  if (!pagination) return undefined;

  const limit = Number(pagination.limit);
  const skip = Number(pagination.skip ?? 0);
  const totalItems = Number(pagination.totalItems ?? pagination.total);
  if (!Number.isInteger(limit) || limit < 1 || !Number.isInteger(skip) || skip < 0
    || !Number.isInteger(totalItems) || totalItems < 0) {
    throw new Error('The API response contained invalid pagination metadata.');
  }

  const page = Number(pagination.page ?? Math.floor(skip / limit) + 1);
  const totalPages = Number(pagination.totalPages ?? Math.ceil(totalItems / limit));
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(totalPages) || totalPages < 0) {
    throw new Error('The API response contained invalid pagination metadata.');
  }

  return {
    page,
    limit,
    skip,
    totalItems,
    totalPages,
    hasNextPage: Boolean(pagination.hasNextPage ?? pagination.hasMore),
    hasPreviousPage: Boolean(pagination.hasPreviousPage ?? (page > 1 && totalItems > 0)),
  };
};

const baseQuery = createAuthenticatedBaseQuery(
  fetchBaseQuery({ baseUrl: getApiUrl() }),
  'data',
);

/**
 * Data API – CRUD for invoices, customers, and items.
 * Matches actual backend endpoints (single edit endpoint handles create + update).
 */
export const dataApi = createApi({
  reducerPath: 'dataApi',
  baseQuery,
  tagTypes: ['Invoice', 'InvoiceDelivery', 'Customer', 'Item'],
  endpoints: (builder) => ({

    // ── INVOICE ──────────────────────────────────────────────────────────────

    getInvoices: builder.query<{ invoices: Invoice[]; pagination?: ListPagination }, ListQueryParams | void>({
      query: (params) => ({ url: API_ENDPOINTS.invoice.all, params: params ?? { page: 1, limit: 25 } }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        return { invoices: listFrom<Invoice>(response, 'invoices'), pagination: paginationFrom(payload?.pagination) };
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
      invalidatesTags: (_result, _error, { body }) => [
        { type: 'Invoice', id: 'LIST' },
        { type: 'Customer', id: 'LIST' },
        ...(body._id ? [{ type: 'Invoice' as const, id: body._id }] : []),
      ],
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
      invalidatesTags: (_result, _error, { invoiceId }) => [
        { type: 'Invoice', id: 'LIST' },
        { type: 'Invoice', id: invoiceId },
        { type: 'InvoiceDelivery', id: invoiceId },
      ],
    }),

    getInvoice: builder.query<Invoice, string>({
      query: (invoiceId) => API_ENDPOINTS.invoice.detail(invoiceId),
      transformResponse: (response: unknown) => (objectValue(unwrapSuccessPayload(response))?.invoice ?? unwrapSuccessPayload(response)) as Invoice,
      providesTags: (result, _error, id) => {
        const customer = result?.customer;
        const customerId = typeof customer === 'string' ? customer : customer?._id ?? customer?.id;
        const itemIds = (result?.items ?? []).flatMap(({ item }) => {
          const itemId = typeof item === 'string' ? item : item?._id ?? item?.id;
          return itemId ? [itemId] : [];
        });
        return [
          { type: 'Invoice', id },
          ...(customerId ? [{ type: 'Customer' as const, id: customerId }] : []),
          ...itemIds.map((itemId) => ({ type: 'Item' as const, id: itemId })),
        ];
      },
    }),
    getInvoiceDelivery: builder.query<unknown, string>({
      query: (id) => API_ENDPOINTS.invoice.delivery(id),
      providesTags: (_result, _error, id) => [{ type: 'InvoiceDelivery', id }],
    }),
    updateInvoiceStatus: builder.mutation<unknown, { invoiceId: string; status: 'void' | 'archived'; reason?: string }>({
      query: ({ invoiceId, ...body }) => ({ url: API_ENDPOINTS.invoice.status(invoiceId), method: 'PATCH', body }),
      transformResponse: (response: unknown) => unwrapSuccessPayload(response),
      invalidatesTags: (_result, _error, { invoiceId }) => [{ type: 'Invoice', id: invoiceId }, { type: 'Invoice', id: 'LIST' }],
    }),

    // ── CUSTOMER ─────────────────────────────────────────────────────────────

    getCustomers: builder.query<{ customers: Customer[]; pagination?: ListPagination }, ListQueryParams | void>({
      query: (params) => ({ url: API_ENDPOINTS.customer.all, params: params ?? { page: 1, limit: 50 } }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        return { customers: listFrom<Customer>(response, 'customers'), pagination: paginationFrom(payload?.pagination) };
      },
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
      invalidatesTags: (_result, _error, { _id }) => [
        { type: 'Customer', id: 'LIST' },
        ...(_id ? [{ type: 'Customer' as const, id: _id }, { type: 'Invoice' as const, id: 'LIST' }] : []),
      ],
    }),

    // ── ITEM ─────────────────────────────────────────────────────────────────

    getItems: builder.query<{ items: Item[]; pagination?: ListPagination }, ListQueryParams | void>({
      query: (params) => ({ url: API_ENDPOINTS.item.all, params: params ?? { page: 1, limit: 50 } }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        return { items: listFrom<Item>(response, 'items'), pagination: paginationFrom(payload?.pagination) };
      },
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
      invalidatesTags: (_result, _error, { _id }) => [
        { type: 'Item', id: 'LIST' },
        ...(_id ? [{ type: 'Item' as const, id: _id }] : []),
      ],
    }),
  }),
});

export const {
  useGetInvoicesQuery,
  useGetInvoiceQuery,
  useLazyGetInvoiceQuery,
  useGetInvoiceDeliveryQuery,
  useUpdateInvoiceStatusMutation,
  useUpsertInvoiceMutation,
  useSendInvoiceMutation,
  useGetCustomersQuery,
  useUpsertCustomerMutation,
  useGetItemsQuery,
  useUpsertItemMutation,
} = dataApi;
