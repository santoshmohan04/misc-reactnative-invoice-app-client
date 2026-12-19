const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const { configureStore } = require('@reduxjs/toolkit');

const sourcePath = path.resolve(__dirname, '..', 'src', 'store', 'apis', 'dataApi.ts');
const { outputText } = ts.transpileModule(fs.readFileSync(sourcePath, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  fileName: sourcePath,
});
const calls = [];
const requests = [];
const endpoints = {
  invoice: {
    all: '/invoice/all', create: '/invoice/create', send: '/invoice/send',
    detail: (id) => `/invoice/${id}`, delivery: (id) => `/invoice/${id}/delivery`,
    status: (id) => `/invoice/${id}/status`,
  },
  customer: { all: '/customer/all', create: '/customer/create' },
  item: { all: '/item/all', create: '/item/create' },
  payment: {
    all: '/api/payment/all',
    create: '/api/payment/create',
    status: (status) => `/api/payment/status/${status}`,
    updateStatus: (id) => `/api/payment/${id}/status`,
    invoiceHistory: (id) => `/api/invoice/${id}/payments`,
  },
};
const baseQuery = async (arg) => {
  const url = typeof arg === 'string' ? arg : arg.url;
  const method = typeof arg === 'string' ? 'GET' : arg.method ?? 'GET';
  calls.push(`${method} ${url}`);
  requests.push(arg);
  if (method !== 'GET') {
    if (url === '/api/payment/create' || url.startsWith('/api/payment/') && url.endsWith('/status')) {
      return { data: { payment: { _id: 'pay-1', invoice: 'inv-1', status: 'pending', amount: '10.00' } } };
    }
    return { data: {} };
  }
  if (url === '/invoice/all') return { data: { invoices: [] } };
  if (url === '/customer/all') return { data: { customers: [] } };
  if (url === '/item/all') return { data: { items: [] } };
  if (url === '/api/invoice/inv-1/payments') {
    return { data: { payments: [], page: 1, limit: 25, skip: 0, totalItems: 0, totalPages: 0 } };
  }
  if (url.startsWith('/api/payment/')) {
    return { data: { payments: [], page: 1, limit: 25, skip: 0, totalItems: 0, totalPages: 0 } };
  }
  if (url === '/invoice/inv-1') {
    return { data: { invoice: { customer: { _id: 'cust-1' }, items: [{ item: { _id: 'item-1' } }] } } };
  }
  if (url === '/invoice/inv-2') {
    return { data: { invoice: { customer: { _id: 'cust-2' }, items: [{ item: { _id: 'item-2' } }] } } };
  }
  return { data: {} };
};
const mocks = {
  '@shared-contracts': { API_ENDPOINTS: endpoints },
  '@shared-api': { unwrapSuccessPayload: (value) => value },
  '@config/env': { getApiUrl: () => 'http://localhost' },
  './authenticatedBaseQuery': { createAuthenticatedBaseQuery: () => baseQuery },
  '../../shared/observability/apiInstrumentation': {
    instrumentApiSuccess() {}, instrumentApiError() {},
  },
};
const loaded = { exports: {} };
new Function('require', 'module', 'exports', outputText)(
  (id) => Object.hasOwn(mocks, id) ? mocks[id] : require(id), loaded, loaded.exports,
);
const { dataApi } = loaded.exports;

async function setup() {
  calls.length = 0;
  const store = configureStore({
    reducer: { [dataApi.reducerPath]: dataApi.reducer },
    middleware: (getDefault) => getDefault().concat(dataApi.middleware),
  });
  const subscriptions = [
    dataApi.endpoints.getInvoices.initiate({ page: 1 }),
    dataApi.endpoints.getCustomers.initiate({ page: 1 }),
    dataApi.endpoints.getItems.initiate({ page: 1 }),
    dataApi.endpoints.getInvoice.initiate('inv-1'),
    dataApi.endpoints.getInvoice.initiate('inv-2'),
    dataApi.endpoints.getInvoiceDelivery.initiate('inv-1'),
    dataApi.endpoints.getPayments.initiate({ page: 1, limit: 25 }),
    dataApi.endpoints.getInvoicePayments.initiate({ invoiceId: 'inv-1', page: 1, limit: 25 }),
    ...['pending', 'completed', 'failed', 'cancelled'].map((status) =>
      dataApi.endpoints.getPaymentsByStatus.initiate({ status, page: 1, limit: 25 })),
  ].map((action) => store.dispatch(action));
  await Promise.all(subscriptions);
  calls.length = 0;
  return { store, cleanup: () => {
    subscriptions.forEach((subscription) => subscription.unsubscribe());
    store.dispatch(dataApi.util.resetApiState());
  } };
}

async function checkMutation(action, expected) {
  const { store, cleanup } = await setup();
  try {
    await store.dispatch(action);
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.deepEqual(calls.filter((call) => call.startsWith('GET ')).sort(), expected.sort());
  } finally {
    cleanup();
  }
}

test('creating and updating invoices invalidate affected lists and only the updated detail', async () => {
  await checkMutation(dataApi.endpoints.upsertInvoice.initiate({
    body: {}, idempotencyKey: 'key-1234',
  }), ['GET /invoice/all', 'GET /customer/all']);
  await checkMutation(dataApi.endpoints.upsertInvoice.initiate({
    body: { _id: 'inv-1' }, idempotencyKey: 'key-1234',
  }), ['GET /invoice/all', 'GET /customer/all', 'GET /invoice/inv-1', 'GET /api/invoice/inv-1/payments']);
});

test('customer and item updates invalidate related populated details but not unrelated details', async () => {
  await checkMutation(dataApi.endpoints.upsertCustomer.initiate({ _id: 'cust-1' }),
    ['GET /customer/all', 'GET /invoice/all', 'GET /invoice/inv-1']);
  await checkMutation(dataApi.endpoints.upsertItem.initiate({ _id: 'item-1' }),
    ['GET /item/all', 'GET /invoice/inv-1']);
  await checkMutation(dataApi.endpoints.upsertCustomer.initiate({}),
    ['GET /customer/all']);
  await checkMutation(dataApi.endpoints.upsertItem.initiate({}),
    ['GET /item/all']);
});

test('sending an invoice refreshes its status and delivery data', async () => {
  await checkMutation(dataApi.endpoints.sendInvoice.initiate({
    invoiceId: 'inv-1', paymentId: 'pay-1', idempotencyKey: 'key-1234',
  }), [
    'GET /invoice/all',
    'GET /invoice/inv-1',
    'GET /invoice/inv-1/delivery',
    'GET /api/invoice/inv-1/payments',
  ]);
  const send = requests.find((request) => request.url === '/invoice/send');
  assert.deepEqual(send.body, { payment: 'pay-1' });
  assert.equal(send.headers['Idempotency-Key'], 'key-1234');
});

test('issuing an invoice sends the supported PATCH status and refreshes its detail and list', async () => {
  await checkMutation(dataApi.endpoints.updateInvoiceStatus.initiate({
    invoiceId: 'inv-1', status: 'issued',
  }), ['GET /invoice/all', 'GET /invoice/inv-1', 'GET /api/invoice/inv-1/payments']);
  const issue = requests.find((request) => request.url === '/invoice/inv-1/status');
  assert.equal(issue.method, 'PATCH');
  assert.deepEqual(issue.body, { status: 'issued' });
});

test('creating a payment refreshes all and status-filtered payment lists', async () => {
  await checkMutation(dataApi.endpoints.createPayment.initiate({
    body: { invoice: 'inv-1', amount: '10.00', method: 'cash' }, idempotencyKey: 'key-1234',
  }), [
    'GET /api/payment/all',
    'GET /api/payment/status/pending',
    'GET /api/payment/status/completed',
    'GET /api/payment/status/failed',
    'GET /api/payment/status/cancelled',
    'GET /api/invoice/inv-1/payments',
    'GET /invoice/all',
    'GET /invoice/inv-1',
  ]);
});

test('updating payment status refreshes all status-filtered payment lists', async () => {
  await checkMutation(dataApi.endpoints.updatePaymentStatus.initiate({
    paymentId: 'pay-1', status: 'completed', expectedVersion: 1,
  }), [
    'GET /api/payment/all',
    'GET /api/payment/status/pending',
    'GET /api/payment/status/completed',
    'GET /api/payment/status/failed',
    'GET /api/payment/status/cancelled',
    'GET /api/invoice/inv-1/payments',
    'GET /invoice/all',
    'GET /invoice/inv-1',
  ]);
});
