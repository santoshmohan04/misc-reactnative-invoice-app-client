import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { formatMoney } from './money';

export type InvoiceDocumentData = {
  number: string;
  issued?: string | number | Date;
  due?: string | number | Date;
  currency: string;
  merchant: { name?: string; company?: string; email?: string; phone?: string; address?: string };
  customer: { name?: string; company?: string; email?: string; phone?: string; address?: string };
  currencyPrecision: number;
  lines: Array<{
    name: string;
    quantity: number;
    price: number | string;
    subtotal: number | string;
    discount: number | string;
    taxableAmount: number | string;
    taxRateBps: number;
    taxAmount: number | string;
    total: number | string;
    description?: string;
  }>;
  subtotal: number | string;
  discount: number | string;
  taxableSubtotal: number | string;
  tax: number | string;
  total: number | string;
  notes?: string;
};

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatDate = (value?: string | number | Date): string => {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toISOString().split('T')[0];
};

const money = (data: InvoiceDocumentData, value: number | string): string =>
  escapeHtml(formatMoney(value, data.currency, data.currencyPrecision));

const formatTaxRate = (basisPoints: number): string =>
  `${(basisPoints / 100).toFixed(2).replace(/\.?0+$/, '')}%`;

const partyBlock = (title: string, p: InvoiceDocumentData['customer']): string => `
  <div class="party">
    <div class="muted">${title}</div>
    <div class="strong">${escapeHtml(p.name)}</div>
    ${p.company ? `<div>${escapeHtml(p.company)}</div>` : ''}
    ${p.email ? `<div>${escapeHtml(p.email)}</div>` : ''}
    ${p.phone ? `<div>${escapeHtml(p.phone)}</div>` : ''}
    ${p.address ? `<div>${escapeHtml(p.address)}</div>` : ''}
  </div>`;

export const buildInvoiceHtml = (d: InvoiceDocumentData): string => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 18mm 14mm 16mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 13px; margin: 0; }
  h1 { margin: 0; font-size: 26px; }
  .muted { color: #64748b; font-size: 12px; margin-bottom: 2px; }
  .strong { font-weight: 700; }
  .header, .parties { display: flex; justify-content: space-between; margin-bottom: 24px; }
  .party { max-width: 48%; line-height: 1.5; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; table-layout: fixed; }
  th { text-align: left; background: #f1f5f9; padding: 8px; border-bottom: 1px solid #cbd5e1; }
  td { padding: 6px 4px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  th, td { overflow-wrap: anywhere; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; break-inside: avoid; }
  table { font-size: 10px; }
  .num { text-align: right; }
  .num { white-space: nowrap; }
  .totals { margin-left: auto; width: 260px; }
  .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
  .grand { font-weight: 700; font-size: 16px; border-top: 2px solid #0f172a; margin-top: 4px; padding-top: 8px; }
  .notes { margin-top: 24px; color: #475569; }
</style>
</head>
<body>
  <div class="header">
    <div><h1>INVOICE</h1><div class="muted">${escapeHtml(d.number)}</div></div>
    <div style="text-align:right">
      <div><span class="muted">Issued:</span> ${escapeHtml(formatDate(d.issued))}</div>
      <div><span class="muted">Due:</span> ${escapeHtml(formatDate(d.due))}</div>
    </div>
  </div>
  <div class="parties">
    ${partyBlock('From', d.merchant)}
    ${partyBlock('Bill to', d.customer)}
  </div>
  <table>
    <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Subtotal</th><th class="num">Discount</th><th class="num">Tax (rate)</th><th class="num">Line total</th></tr></thead>
    <tbody>
      ${d.lines
        .map(
          (l) => `<tr><td>${escapeHtml(l.name)}${l.description ? `<div class="muted">${escapeHtml(l.description)}</div>` : ''}</td><td class="num">${escapeHtml(l.quantity)}</td>` +
            `<td class="num">${money(d, l.price)}</td><td class="num">${money(d, l.subtotal)}</td>` +
            `<td class="num">${money(d, l.discount)}</td><td class="num">${money(d, l.taxAmount)} (${escapeHtml(formatTaxRate(l.taxRateBps))})</td>` +
            `<td class="num">${money(d, l.total)}</td></tr>`,
        )
        .join('')}
    </tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${money(d, d.subtotal)}</span></div>
    <div><span>Discount</span><span>${money(d, d.discount)}</span></div>
    <div><span>Taxable subtotal</span><span>${money(d, d.taxableSubtotal)}</span></div>
    <div><span>Tax</span><span>${money(d, d.tax)}</span></div>
    <div class="grand"><span>Total</span><span>${money(d, d.total)}</span></div>
  </div>
  ${d.notes ? `<div class="notes"><div class="muted">Notes</div>${escapeHtml(d.notes)}</div>` : ''}
</body>
</html>`;

const fileName = (number: string): string => `invoice-${number.replace(/[^\w-]+/g, '_')}.pdf`;

export const generateInvoicePdfFile = async (data: InvoiceDocumentData): Promise<{ uri: string; name: string }> => {
  const html = buildInvoiceHtml(data);
  const name = fileName(data.number);
  const { uri, base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) return { uri, name };

  const target = new File(Paths.cache, name);
  target.write(base64, { encoding: 'base64' });
  return { uri: target.uri, name };
};

export const openInvoicePdf = async (uri: string): Promise<boolean> => {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
  });
  return true;
};

export const deleteInvoicePdf = (uri: string): void => {
  try {
    const file = new File(uri);
    if (typeof file.delete === 'function') file.delete();
  } catch {
    // Cache cleanup is best-effort and must not affect document sharing.
  }
};

export const printInvoice = async (data: InvoiceDocumentData): Promise<void> => {
  const html = buildInvoiceHtml(data);

  await Print.printAsync({ html });
};

export const downloadInvoicePdf = async (data: InvoiceDocumentData): Promise<void> => {
  const file = await generateInvoicePdfFile(data);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: file.name,
    });
  }
};
