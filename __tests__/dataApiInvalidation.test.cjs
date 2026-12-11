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
const endpoints = {
  invoice: {
    all: '/invoice/all', create: '/invoice/create', send: '/invoice/send',
    detail: (id) => `/invoice/${id}`, delivery: (id) => `/invoice/${id}/delivery`,
    status: (id) => `/invoice/${id}/status`,
  },
  customer: { all: '/customer/all', create: '/customer/create' },
  item: { all: '/item/all', create: '/item/create' },
};
const baseQuery = async (arg) => {
  const url = typeof arg === 'string' ? arg : arg.url;
  const method = typeof arg === 'string' ? 'GET' : arg.method ?? 'GET';
  calls.push(`${method} ${url}`);
  if (method !== 'GET') return { data: {} };
  if (url === '/invoice/all') return { data: { invoices: [] } };
  if (url === '/customer/all') return { data: { customers: [] } };
  if (url === '/item/all') return { data: { items: [] } };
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
  }), ['GET /invoice/all', 'GET /customer/all', 'GET /invoice/inv-1']);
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
    invoiceId: 'inv-1', idempotencyKey: 'key-1234',
  }), ['GET /invoice/all', 'GET /invoice/inv-1', 'GET /invoice/inv-1/delivery']);
});
