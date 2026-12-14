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
    'expo-file-system': {},
    './money': money,
  },
);
const { loadInvoiceDetail, invoiceFormValues, issuedInvoiceValues, reconcileRecoveredDraft, draftDisplayTotals } = loadTypeScriptModule(
  path.join(root, 'src', 'features', 'invoices', 'utils', 'invoiceFormData.ts'),
  { './calculations': calculations },
);

const savedDetail = () => ({
  _id: 'invoice-1', number: 'INV-000123', status: 'draft',
  issued: '2025-01-01', due: '2025-02-01', currency: 'KWD', currencyPrecision: 3,
  customer: { _id: 'customer-1', name: 'Updated customer' },
  items: [
    { _id: 'line-1', clientLineKey: 'key-1', item: { _id: 'item-1', name: 'Updated item' }, quantity: 2, unitPrice: '99.000' },
    { _id: 'line-2', item: { _id: 'item-2', name: 'Updated item 2' }, quantity: 3, unitPrice: '88.000' },
  ],
  discount: '0.500', total: '9.999',
  snapshot: {
    currency: 'KWD', currencyPrecision: 3,
    customer: { id: 'customer-1', name: 'Original customer' },
    items: [
      { itemId: 'item-1', name: 'Original 1', description: 'First description', quantity: 2, unitPrice: '1.234', discount: '0.200', taxRateBps: 500 },
      { itemId: 'item-2', name: 'Original 2', description: 'Second description', quantity: 3, unitPrice: '2.345', discount: '0.300', taxRateBps: 0 },
    ],
    totals: { subtotal: '9.503', discount: '0.500', taxableSubtotal: '9.003', tax: '0.113', total: '9.116' },
  },
});

test('waits for complete detail before initializing a multi-line draft', async () => {
  let resolveDetail;
  const pending = new Promise((resolve) => { resolveDetail = resolve; });
  let initialized = false;
  const result = loadInvoiceDetail('invoice-1', () => pending).then((invoice) => {
    initialized = true;
    return invoiceFormValues(invoice);
  });
  await Promise.resolve();
  assert.equal(initialized, false);
  resolveDetail(savedDetail());
  const values = await result;
  assert.equal(values.discount, '0.500');
  assert.equal(values.items[0].lineId, 'line-1');
  assert.equal(values.items[0].clientLineKey, 'key-1');
  assert.deepEqual(values.items.map((line) => [line.item, line.quantity, line.price, line.discount, line.taxRateBps, line.description]), [
    ['item-1', 2, '1.234', '0.200', 500, 'First description'],
    ['item-2', 3, '2.345', '0.300', 0, 'Second description'],
  ]);
  await assert.rejects(loadInvoiceDetail('invoice-1', async () => ({ _id: 'invoice-1' })), /Complete invoice/);
  await assert.rejects(loadInvoiceDetail('invoice-1', async () => ({ ...savedDetail(), _id: 'other' })), /Complete invoice/);
});

test('recovery keeps local quantities and discount but uses server line prices and identities', () => {
  const invoice = savedDetail();
  const initial = invoiceFormValues(invoice);
  const local = {
    ...initial,
    discount: '0.800',
    items: [
      { ...initial.items[0], price: '99.999', taxRateBps: 9999, quantity: 4, description: 'Stale' },
      { ...initial.items[1], lineId: undefined, quantity: 5 },
      { item: 'new-item', clientLineKey: 'new-line-key', price: '7.000', quantity: 1, taxRateBps: 0 },
    ],
  };
  const restored = reconcileRecoveredDraft(invoice, local);
  assert.equal(restored.discount, '0.800');
  assert.equal(restored.items[0].quantity, 4);
  assert.equal(restored.items[0].price, '1.234');
  assert.equal(restored.items[0].taxRateBps, 500);
  assert.equal(restored.items[0].description, 'First description');
  assert.equal(restored.items[1].lineId, 'line-2');
  assert.equal(restored.items[1].quantity, 5);
  assert.equal(restored.items[2].clientLineKey, 'new-line-key');
  assert.throws(() => reconcileRecoveredDraft(invoice, {
    ...local, items: [{ ...local.items[0], lineId: 'removed-line' }],
  }), /no longer exists/);
});

test('draft shows saved tax and totals until financial inputs change', () => {
  const invoice = savedDetail();
  invoice.items = invoice.items.slice(0, 1);
  invoice.snapshot.items = [{
    itemId: 'item-1', name: 'Saved', quantity: 2, unitPrice: '10.000',
    subtotal: '20.000', discount: '1.000', taxableAmount: '19.000',
    taxRateBps: 1000, taxAmount: '1.890', total: '20.890',
  }];
  invoice.snapshot.totals = {
    subtotal: '20.000', discount: '1.000', taxableSubtotal: '19.000', tax: '1.890', total: '20.890',
  };
  const initial = invoiceFormValues(invoice);
  const calculate = (items) => calculations.calculateGrandTotal(items, initial.discount, 3);
  const unchanged = draftDisplayTotals(invoice, initial, initial.items, calculate(initial.items));
  assert.equal(unchanged.tax, '1.890');
  assert.equal(unchanged.total, '20.890');
  assert.equal(unchanged.lines[0].taxAmount, '1.890');
  const edited = [{ ...initial.items[0], quantity: 3 }];
  assert.equal(draftDisplayTotals(invoice, initial, edited, calculate(edited)).tax, '2.900');
  const discountChanged = calculations.calculateGrandTotal(initial.items, '2.000', 3);
  assert.equal(draftDisplayTotals(invoice, initial, initial.items, discountChanged).total, '19.800');
  const descriptionChanged = [{ ...initial.items[0], description: 'Different description' }];
  const displayed = draftDisplayTotals(invoice, initial, descriptionChanged, calculate(descriptionChanged));
  assert.equal(descriptionChanged[0].price, '10.000');
  assert.equal(displayed.total, '20.890');
});

test('reordered duplicate lines keep their own saved amounts in preview and recovery', () => {
  const invoice = savedDetail();
  invoice.items[1].item = invoice.items[0].item;
  invoice.items[1].clientLineKey = 'key-2';
  invoice.snapshot.items = [
    { itemId: 'item-1', name: 'First', description: 'First description', quantity: 2, unitPrice: '10.000', subtotal: '20.000', discount: '0.800', taxableAmount: '19.200', taxRateBps: 1000, taxAmount: '1.919', total: '21.119' },
    { itemId: 'item-1', name: 'Second', description: 'Second description', quantity: 1, unitPrice: '5.000', subtotal: '5.000', discount: '0.200', taxableAmount: '4.800', taxRateBps: 500, taxAmount: '0.240', total: '5.040' },
  ];
  invoice.snapshot.totals = { subtotal: '25.000', discount: '1.000', taxableSubtotal: '24.000', tax: '2.159', total: '26.159' };
  const initial = invoiceFormValues(invoice);
  const reversed = [initial.items[1], initial.items[0]];
  const recovered = reconcileRecoveredDraft(invoice, { ...initial, items: reversed });
  assert.deepEqual(recovered.items.map((line) => [line.lineId, line.price, line.description]), [
    ['line-2', '5.000', 'Second description'], ['line-1', '10.000', 'First description'],
  ]);
  assert.throws(() => reconcileRecoveredDraft(invoice, {
    ...initial, items: initial.items.map((line) => ({ ...line, lineId: undefined, clientLineKey: undefined })),
  }), /unambiguously/);
  const calculated = calculations.calculateGrandTotal(reversed, initial.discount, 3);
  const displayed = draftDisplayTotals(invoice, initial, reversed, calculated);
  assert.deepEqual(displayed.lines.map((line) => [line.discount, line.taxAmount]), [['0.200', '0.240'], ['0.800', '1.919']]);
  assert.equal(displayed.total, '26.159');
});

test('issued view uses saved currency, descriptions, prices and authoritative totals', () => {
  const invoice = savedDetail();
  invoice.status = 'issued';
  invoice.issuedSnapshot = invoice.snapshot;
  invoice.snapshot = { ...invoice.snapshot, currency: 'USD', totals: { total: '999.00' } };
  invoice.customer = null;
  invoice.items[0].item = null;
  const data = issuedInvoiceValues(invoice);
  assert.equal(data.currency, 'KWD');
  assert.equal(data.customer, 'Original customer');
  assert.equal(data.lines[0].name, 'Original 1');
  assert.equal(data.lines[0].price, '1.234');
  assert.equal(data.lines[0].description, 'First description');
  assert.equal(data.total, '9.116');
  assert.equal(data.tax, '0.113');
});

test('exports frozen customer and item data when both current references are deleted', () => {
  const invoice = savedDetail();
  invoice.status = 'issued';
  invoice.issuedSnapshot = invoice.snapshot;
  invoice.customer = null;
  invoice.items.forEach((line) => { line.item = null; });
  const data = buildInvoiceDocumentData(invoice);
  const html = buildInvoiceHtml(data);
  assert.equal(data.customer.name, 'Original customer');
  assert.equal(data.lines[0].price, '1.234');
  assert.equal(data.total, '9.116');
  assert.match(html, /Original customer/);
  assert.match(html, /Original 1/);
  assert.ok(html.includes(money.formatMoney('9.116', 'KWD', 3)));
});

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
