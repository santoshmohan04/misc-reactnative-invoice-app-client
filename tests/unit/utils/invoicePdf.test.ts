import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File } from 'expo-file-system';
import {
  buildInvoiceHtml,
  downloadInvoicePdf,
  generateInvoicePdfFile,
  openInvoicePdf,
  printInvoice,
  type InvoiceDocumentData,
} from '../../../src/utils/invoicePdf';

const sampleDoc: InvoiceDocumentData = {
  number: 'INV-000101',
  issued: '2026-12-01',
  due: '2026-12-31',
  currency: 'USD',
  currencyPrecision: 2,
  merchant: {
    name: 'Mark <Rayn>',
    email: 'mark@example.com',
  },
  customer: {
    name: 'Acme & Co',
    email: 'billing@acme.com',
  },
  lines: [
    {
      name: 'Consulting',
      description: 'Architecture & Review',
      quantity: 2,
      price: '150.00',
      subtotal: '300.00',
      discount: '0.00',
      taxableAmount: '300.00',
      taxRateBps: 750,
      taxAmount: '22.50',
      total: '322.50',
    },
  ],
  subtotal: '300.00',
  discount: '0.00',
  taxableSubtotal: '300.00',
  tax: '22.50',
  total: '322.50',
  notes: 'Thank you for your business!',
};

describe('invoicePdf', () => {
  it('escapes HTML characters and renders totals and notes', () => {
    const html = buildInvoiceHtml(sampleDoc);
    expect(html).toContain('Mark &lt;Rayn&gt;');
    expect(html).toContain('Acme &amp; Co');
    expect(html).toContain('7.5%');
    expect(html).toContain('Thank you for your business!');
    expect(html).toContain('322.50');
  });

  it('calls Print.printAsync with generated HTML', async () => {
    await printInvoice(sampleDoc);
    expect(Print.printAsync).toHaveBeenCalledTimes(1);
    expect(Print.printAsync).toHaveBeenCalledWith({
      html: expect.stringContaining('INV-000101'),
    });
  });

  it('writes base64 PDF to cache directory with readable filename and shares it', async () => {
    await downloadInvoicePdf(sampleDoc);

    expect(Print.printToFileAsync).toHaveBeenCalledWith({
      html: expect.stringContaining('INV-000101'),
      base64: true,
    });
    expect(File).toHaveBeenCalledWith('file:///cache', 'invoice-INV-000101.pdf');
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/invoice-INV-000101.pdf',
      {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: 'invoice-INV-000101.pdf',
      },
    );
  });

  it('skips Sharing.shareAsync when sharing is unavailable', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
    await downloadInvoicePdf(sampleDoc);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });

  it('generates a named cached PDF and opens it through the native share/preview flow', async () => {
    const file = await generateInvoicePdfFile(sampleDoc);
    expect(file).toEqual({
      uri: 'file:///cache/invoice-INV-000101.pdf',
      name: 'invoice-INV-000101.pdf',
    });
    expect(await openInvoicePdf(file.uri)).toBe(true);
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/invoice-INV-000101.pdf',
      {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
      },
    );
  });
});
