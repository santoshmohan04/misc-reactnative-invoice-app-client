const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');

const loadTypeScriptModule = (filePath, mocks = {}) => {
  const source = fs.readFileSync(filePath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filePath,
  });
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (id) => Object.prototype.hasOwnProperty.call(mocks, id) ? mocks[id] : require(id),
    loaded,
    loaded.exports,
  );
  return loaded.exports;
};

const money = loadTypeScriptModule(path.join(root, 'src', 'utils', 'money.ts'));
const calculations = loadTypeScriptModule(
  path.join(root, 'src', 'features', 'invoices', 'utils', 'calculations.ts'),
);
const { buildInvoiceDocumentData } = loadTypeScriptModule(
  path.join(root, 'src', 'features', 'invoices', 'utils', 'invoiceDocument.ts'),
  {
    '../../../utils/money': money,
    './calculations': calculations,
  },
);
const { buildInvoiceHtml } = loadTypeScriptModule(
  path.join(root, 'src', 'utils', 'invoicePdf.ts'),
  {
    'expo-print': {},
    'expo-sharing': {},
    './money': money,
  },
);

test('matches backend taxable totals and proportional fixed-discount allocation', () => {
  const taxable = calculations.calculateGrandTotal([
    { quantity: 2, price: '10.00', taxRateBps: 750 },
    { quantity: 1, price: '5.00', taxRateBps: 750 },
  ], '1.00', 2);

  assert.deepEqual({
    subtotal: taxable.subtotal,
    discount: taxable.discount,
    taxableSubtotal: taxable.taxableSubtotal,
    tax: taxable.tax,
    total: taxable.total,
  }, {
    subtotal: '25.00',
    discount: '1.00',
    taxableSubtotal: '24.00',
    tax: '1.80',
    total: '25.80',
  });
  assert.deepEqual(taxable.lines.map((line) => line.discount), ['0.80', '0.20']);

  const nonTaxable = calculations.calculateGrandTotal([
    { quantity: 1, price: '10.00', taxRateBps: 0 },
  ], '0.50', 2);
  assert.equal(nonTaxable.tax, '0.00');
  assert.equal(nonTaxable.total, '9.50');
});

test('rounds zero- and three-decimal currencies in integer minor units', () => {
  const yen = calculations.calculateGrandTotal([
    { quantity: 1, price: '1000', taxRateBps: 800 },
  ], '0', 0);
  assert.equal(yen.total, '1080');

  const dinar = calculations.calculateGrandTotal([
    { quantity: 2, price: '1.2345', taxRateBps: 500 },
  ], '0', 3);
  assert.equal(dinar.subtotal, '2.470');
  assert.equal(dinar.tax, '0.124');
  assert.equal(dinar.total, '2.594');
});

test('keeps invalid form quantities and discounts visible without throwing during preview', () => {
  const invalidQuantity = calculations.calculateGrandTotal([
    { quantity: 1.5, price: '10.00' },
  ], '0', 2);
  assert.equal(invalidQuantity.isValid, false);
  assert.match(invalidQuantity.error, /whole-number quantity/);

  const invalidDiscount = calculations.calculateGrandTotal([
    { quantity: 1, price: '5.00' },
  ], '5.01', 2);
  assert.equal(invalidDiscount.isValid, false);
  assert.match(invalidDiscount.error, /cannot exceed/);
});

test('builds historical documents from issued snapshots, not current related records', () => {
  const data = buildInvoiceDocumentData({
    number: 'INV-000123',
    issued: '2025-01-01',
    due: '2025-02-01',
    currency: 'USD',
    currencyPrecision: 2,
    customer: { name: 'Current customer', addresses: ['Current address'] },
    items: [{
      quantity: 1,
      unitPrice: '99.00',
      subtotal: '99.00',
      item: { name: 'Current catalogue name' },
    }],
    subtotal: '99.00',
    discount: '0.00',
    tax: '0.00',
    total: '99.00',
    issuedSnapshot: {
      invoiceNumber: 'INV-000123',
      currency: 'EUR',
      currencyPrecision: 2,
      merchant: { company: 'Historical business', address: 'Historical business address' },
      customer: { name: 'Historical customer', addresses: ['Historical address'] },
      items: [{
        name: 'Historical service',
        quantity: 2,
        unitPrice: '10.00',
        subtotal: '20.00',
        discount: '1.00',
        taxableAmount: '19.00',
        taxRateBps: 1000,
        taxAmount: '1.90',
        total: '20.90',
      }],
      totals: {
        subtotal: '20.00',
        discount: '1.00',
        taxableSubtotal: '19.00',
        tax: '1.90',
        total: '20.90',
      },
    },
  });

  assert.equal(data.currency, 'EUR');
  assert.equal(data.customer.name, 'Historical customer');
  assert.equal(data.customer.address, 'Historical address');
  assert.equal(data.merchant.name, 'Historical business');
  assert.equal(data.merchant.address, 'Historical business address');
  assert.equal(data.lines[0].name, 'Historical service');
  assert.equal(data.lines[0].price, '10.00');
  assert.equal(data.total, '20.90');
});

test('uses saved legacy prices and totals without reading live customer or item names', () => {
  const data = buildInvoiceDocumentData({
    number: 'INV-000124',
    issued: '2025-01-01',
    due: '2025-02-01',
    currency: 'KWD',
    currencyPrecision: 3,
    customer: { name: 'Changed customer', email: 'current@example.test' },
    items: [{
      quantity: 2,
      unitPrice: '1.234',
      subtotal: '2.468',
      discount: '0.001',
      taxableAmount: '2.467',
      taxRateBps: 500,
      taxAmount: '0.123',
      item: { name: 'Changed catalogue item' },
    }],
    subtotal: '2.468',
    discount: '0.001',
    tax: '0.123',
    total: '2.590',
  });

  assert.equal(data.currency, 'KWD');
  assert.equal(data.merchant.name, 'Business details unavailable (legacy invoice)');
  assert.equal(data.customer.name, 'Customer details unavailable (legacy invoice)');
  assert.equal(data.lines[0].name, 'Item');
  assert.equal(data.lines[0].price, '1.234');
  assert.equal(data.total, '2.590');
});

test('rejects summary responses and incomplete snapshots rather than exporting partial invoices', () => {
  assert.throws(() => buildInvoiceDocumentData({
    number: 'INV-000126', issued: '2025-01-01', due: '2025-02-01', total: '10.00',
  }), /Complete invoice details/);
  assert.throws(() => buildInvoiceDocumentData({
    number: 'INV-000126', issued: '2025-01-01', due: '2025-02-01', items: [],
    issuedSnapshot: { totals: { total: '10.00' } },
  }), /Complete invoice details/);
});

test('renders snapshot totals and escaped historical party and line text in PDF HTML', () => {
  const data = buildInvoiceDocumentData({
    number: 'INV-000127', issued: '2025-01-01', due: '2025-02-01', items: [],
    total: '99.00',
    issuedSnapshot: {
      currency: 'USD', currencyPrecision: 2,
      merchant: { company: 'Old <business>' },
      customer: { name: 'Old & customer' },
      items: [{
        name: '<service>', quantity: 2, unitPrice: '10.00', subtotal: '20.00',
        discount: '1.00', taxableAmount: '19.00', taxRateBps: 1000,
        taxAmount: '1.90', total: '20.90',
      }],
      totals: { subtotal: '20.00', discount: '1.00', taxableSubtotal: '19.00', tax: '1.90', total: '20.90' },
    },
  });
  const html = buildInvoiceHtml(data);
  assert.match(html, /Old &lt;business&gt;/);
  assert.match(html, /Old &amp; customer/);
  assert.match(html, /&lt;service&gt;/);
  assert.ok(html.includes(money.formatMoney('20.90', 'USD', 2)));
  assert.ok(!html.includes(money.formatMoney('99.00', 'USD', 2)));
  assert.match(html, /<th class="num">Discount<\/th>/);
});

test('PDF includes taxable subtotal, per-line tax and exact currency precision', () => {
  const html = buildInvoiceHtml({
    number: 'INV-000125',
    currency: 'JPY',
    currencyPrecision: 0,
    merchant: { name: 'Merchant' },
    customer: { name: 'Customer' },
    lines: [{
      name: 'Consulting',
      quantity: 1,
      price: '1000',
      subtotal: '1000',
      discount: '0',
      taxableAmount: '1000',
      taxRateBps: 800,
      taxAmount: '80',
      total: '1080',
    }],
    subtotal: '1000',
    discount: '0',
    taxableSubtotal: '1000',
    tax: '80',
    total: '1080',
  });

  assert.match(html, /Taxable subtotal/);
  assert.match(html, /Tax \(rate\)/);
  assert.match(html, /8%/);
  assert.match(html, /Consulting/);
  assert.ok(html.includes(money.formatMoney('1080', 'JPY', 0)));
});
