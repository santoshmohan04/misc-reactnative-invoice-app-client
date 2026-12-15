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

  it('copies the generated PDF to the cache directory with a readable filename and shares it', async () => {
    await downloadInvoicePdf(sampleDoc);

    expect(Print.printToFileAsync).toHaveBeenCalledWith({
      html: expect.stringContaining('INV-000101'),
    });
    expect(File).toHaveBeenCalledWith('file:///cache', 'invoice-INV-000101.pdf');
    expect(File).toHaveBeenCalledWith('file:///cache/invoice.pdf');
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/invoice-INV-000101.pdf',
      {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: 'invoice-INV-000101.pdf',
      },
    );
  });

  it('waits for the cached PDF copy before opening the share sheet', async () => {
    const fileSystemMock = jest.requireMock('expo-file-system') as { File: jest.Mock };
    const originalImplementation = fileSystemMock.File.getMockImplementation();
    let finishCopy: (() => void) | undefined;
    const copy = jest.fn(() => new Promise<void>((resolve) => {
      finishCopy = resolve;
    }));

    fileSystemMock.File.mockImplementation((...uris: string[]) => ({
      uri: uris.length === 1 ? uris[0] : `${uris[0]}/${uris[1]}`,
      copy,
    }));

    try {
      const download = downloadInvoicePdf(sampleDoc);
      await Promise.resolve();
      expect(copy).toHaveBeenCalled();
      expect(Sharing.shareAsync).not.toHaveBeenCalled();

      finishCopy?.();
      await download;
      expect(Sharing.shareAsync).toHaveBeenCalled();
    } finally {
      if (originalImplementation) {
        fileSystemMock.File.mockImplementation(originalImplementation);
      }
    }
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
