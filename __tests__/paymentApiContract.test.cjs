const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const endpointsPath = path.resolve(__dirname, '..', 'packages', 'api-contracts', 'src', 'endpoints.ts');
const dataApiPath = path.resolve(__dirname, '..', 'src', 'store', 'apis', 'dataApi.ts');
const endpointsSource = fs.readFileSync(endpointsPath, 'utf8');
const dataApiSource = fs.readFileSync(dataApiPath, 'utf8');

test('payment endpoint contract uses canonical payment routes', () => {
  for (const route of [
    '/api/payment/create',
    '/api/payment/all',
    '/api/payment/statistics/overview',
    '/api/payment/${paymentId}',
  ]) {
    assert.ok(endpointsSource.includes(route), `missing endpoint ${route}`);
  }
  assert.ok(endpointsSource.includes('/api/invoice/${invoiceId}/payments'));
});

test('payment API sends idempotency and invalidates authoritative payment state', () => {
  assert.ok(dataApiSource.includes("'Idempotency-Key': idempotencyKey"));
  assert.ok(dataApiSource.includes("{ type: 'PaymentStatistics', id: 'OVERVIEW' }"));
  assert.ok(dataApiSource.includes("{ type: 'Invoice', id: arg.body.invoice }"));
  assert.ok(dataApiSource.includes('expectedVersion'));
  assert.ok(dataApiSource.includes('API_ENDPOINTS.payment.updateStatus'));
});

test('manual payment UI preserves decimal precision and submission keys', () => {
  const manualPath = path.resolve(__dirname, '..', 'src', 'pages', 'payments', 'ManualPayment.tsx');
  const source = fs.readFileSync(manualPath, 'utf8');
  assert.ok(source.includes('makeIdempotencyKey'));
  assert.ok(source.includes('logicalRequestRef'));
  assert.ok(source.includes('bank_transfer'));
  assert.ok(source.includes('completed'));
  assert.ok(source.includes('decimal places'));
});
