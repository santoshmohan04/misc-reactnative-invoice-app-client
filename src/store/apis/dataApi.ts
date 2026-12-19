import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_ENDPOINTS } from '@shared-contracts';
import { unwrapSuccessPayload } from '@shared-api';
import { getApiUrl } from '@config/env';
import { createAuthenticatedBaseQuery } from './authenticatedBaseQuery';
import { instrumentApiError, instrumentApiSuccess } from '../../shared/observability/apiInstrumentation';
import type { Invoice, Customer, Item, Payment } from '../../types/domain';
import type { CreatePaymentRequest, UpsertCustomerRequest, UpsertInvoiceRequest, UpsertItemRequest } from '../../types/api';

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

export type PaymentStatus = Payment['status'];

export interface PaymentListParams {
  page?: number;
  limit?: number;
  status?: PaymentStatus;
  sortBy?: 'createdAt' | 'updatedAt' | 'amount' | 'paid_on' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface PaymentCurrencyStatistics {
  _id: string;
  currency: string;
  totalPayments: number;
  totalAmount: string | null;
  successfulPayments: number;
  failedPayments: number;
  refundedPayments: number;
}

export interface PaymentStatistics {
  totalPayments: number;
  successfulPayments: number;
  failedPayments: number;
  refundedPayments: number;
  totalAmount: string | null;
  byCurrency: PaymentCurrencyStatistics[];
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
  tagTypes: ['Invoice', 'InvoiceDelivery', 'Customer', 'Item', 'Payment', 'PaymentStatistics'],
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
    sendInvoice: builder.mutation<unknown, { invoiceId: string; paymentId: string; idempotencyKey: string }>({
      query: ({ paymentId, idempotencyKey }) => ({
        url: API_ENDPOINTS.invoice.send,
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: { payment: paymentId },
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
    updateInvoiceStatus: builder.mutation<{ invoice?: { status?: string } }, { invoiceId: string; status: 'issued' | 'void' | 'archived'; reason?: string }>({
      query: ({ invoiceId, ...body }) => ({ url: API_ENDPOINTS.invoice.status(invoiceId), method: 'PATCH', body }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        const invoice = objectValue(payload?.invoice);
        return { invoice: typeof invoice?.status === 'string' ? { status: invoice.status } : undefined };
      },
      invalidatesTags: (_result, _error, { invoiceId }) => [{ type: 'Invoice', id: invoiceId }, { type: 'Invoice', id: 'LIST' }],
    }),

    // ── PAYMENT ──────────────────────────────────────────────────────────────

    createPayment: builder.mutation<{ payment: Payment }, { body: CreatePaymentRequest; idempotencyKey: string }>({
      query: ({ body, idempotencyKey }) => ({
        url: API_ENDPOINTS.payment.create,
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body,
      }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        const payment = objectValue(payload?.payment) as Payment | null;
        if (!payment) throw new Error('The API response did not contain a payment.');
        return { payment };
      },
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Payment', id: 'LIST' },
        { type: 'Payment', id: 'STATUS' },
        { type: 'Payment', id: `INVOICE:${arg.body.invoice}` },
        { type: 'PaymentStatistics', id: 'OVERVIEW' },
        { type: 'Invoice', id: arg.body.invoice },
        { type: 'Invoice', id: 'LIST' },
      ],
    }),

    getPayments: builder.query<{ payments: Payment[]; pagination?: ListPagination }, PaymentListParams | void>({
      query: (params) => ({
        url: API_ENDPOINTS.payment.all,
        params: params ?? { page: 1, limit: 50 },
      }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        return {
          payments: listFrom<Payment>(response, 'payments'),
          pagination: paginationFrom(payload),
        };
      },
      providesTags: (result) => [
        { type: 'Payment', id: 'LIST' },
        ...(result?.payments ?? []).flatMap((payment) =>
          payment._id ? [{ type: 'Payment' as const, id: payment._id }] : []
        ),
      ],
    }),

    getPaymentsByStatus: builder.query<{ payments: Payment[]; pagination?: ListPagination }, { status: PaymentStatus } & PaymentListParams>({
      query: ({ status, ...params }) => ({
        url: API_ENDPOINTS.payment.status(status),
        params: { page: 1, limit: 50, ...params },
      }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        return {
          payments: listFrom<Payment>(response, 'payments'),
          pagination: paginationFrom(payload),
        };
      },
      providesTags: (_result, _error, arg) => [
        { type: 'Payment', id: 'STATUS' },
        { type: 'Payment', id: `STATUS:${arg.status}` },
      ],
    }),

    getPayment: builder.query<Payment, string>({
      query: (paymentId) => API_ENDPOINTS.payment.detail(paymentId),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        const payment = objectValue(payload?.payment) as Payment | null;
        if (!payment) throw new Error('The API response did not contain a payment.');
        return payment;
      },
      providesTags: (_result, _error, id) => [{ type: 'Payment', id }],
    }),

    getPaymentStatistics: builder.query<PaymentStatistics, void>({
      query: () => API_ENDPOINTS.payment.statistics,
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        if (!payload) throw new Error('The API response did not contain payment statistics.');
        const byCurrency = Array.isArray(payload.byCurrency)
          ? payload.byCurrency.flatMap((value) => {
              const row = objectValue(value);
              return row ? [row as unknown as PaymentCurrencyStatistics] : [];
            })
          : [];
        return {
          totalPayments: Number(payload.totalPayments ?? 0),
          successfulPayments: Number(payload.successfulPayments ?? 0),
          failedPayments: Number(payload.failedPayments ?? 0),
          refundedPayments: Number(payload.refundedPayments ?? 0),
          totalAmount: typeof payload.totalAmount === 'string' ? payload.totalAmount : null,
          byCurrency,
        };
      },
      providesTags: [{ type: 'PaymentStatistics', id: 'OVERVIEW' }],
    }),

    getInvoicePayments: builder.query<{ payments: Payment[]; pagination?: ListPagination }, { invoiceId: string } & PaymentListParams>({
      query: ({ invoiceId, ...params }) => ({
        url: API_ENDPOINTS.payment.invoiceHistory(invoiceId),
        params: { page: 1, limit: 25, ...params },
      }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        return {
          payments: listFrom<Payment>(response, 'payments'),
          pagination: paginationFrom(payload),
        };
      },
      providesTags: (_result, _error, arg) => [
        { type: 'Payment', id: `INVOICE:${arg.invoiceId}` },
        { type: 'Invoice', id: arg.invoiceId },
      ],
    }),

    updatePaymentStatus: builder.mutation<{ payment: Payment }, { paymentId: string; status: PaymentStatus; expectedVersion: number; reason?: string }>({
      query: ({ paymentId, status, expectedVersion, reason }) => ({
        url: API_ENDPOINTS.payment.updateStatus(paymentId),
        method: 'PUT',
        body: { status, expectedVersion, ...(reason ? { reason } : {}) },
      }),
      transformResponse: (response: unknown) => {
        const payload = objectValue(unwrapSuccessPayload(response));
        const payment = objectValue(payload?.payment) as Payment | null;
        if (!payment) throw new Error('The API response did not contain a payment.');
        return { payment };
      },
      invalidatesTags: (result, _error, arg) => {
        const invoice = result?.payment.invoice;
        const invoiceId = typeof invoice === 'string' ? invoice : invoice?._id ?? invoice?.id;
        return [
          { type: 'Payment', id: arg.paymentId },
          { type: 'Payment', id: 'LIST' },
          { type: 'Payment', id: 'STATUS' },
          { type: 'PaymentStatistics', id: 'OVERVIEW' },
          ...(invoiceId ? [
            { type: 'Invoice' as const, id: invoiceId },
            { type: 'Invoice' as const, id: 'LIST' },
            { type: 'Payment' as const, id: `INVOICE:${invoiceId}` },
          ] : []),
        ];
      },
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
  useCreatePaymentMutation,
  useGetPaymentsQuery,
  useGetPaymentsByStatusQuery,
  useGetPaymentQuery,
  useGetPaymentStatisticsQuery,
  useGetInvoicePaymentsQuery,
  useUpdatePaymentStatusMutation,
  useGetCustomersQuery,
  useUpsertCustomerMutation,
  useGetItemsQuery,
  useUpsertItemMutation,
} = dataApi;
