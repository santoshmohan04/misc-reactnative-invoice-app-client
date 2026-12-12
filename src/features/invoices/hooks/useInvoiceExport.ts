import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useLazyGetInvoiceQuery } from '@store/apis/dataApi';
import { downloadInvoicePdf, printInvoice, type InvoiceDocumentData } from '../../../utils/invoicePdf';
import { buildInvoiceDocumentData } from '../utils/invoiceDocument';
import type { Invoice } from '../../../types/domain';

type InvoiceReference = { _id?: string; id?: string };

/**
 * Builds the printable invoice document from a saved invoice and exposes
 * print / PDF-download actions.
 */
export const useInvoiceExport = () => {
  const [getInvoice] = useLazyGetInvoiceQuery();

  const buildData = useCallback(
    (invoice: Invoice): InvoiceDocumentData => {
      return buildInvoiceDocumentData(invoice);
    },
    [],
  );

  const run = useCallback(
    async (action: (d: InvoiceDocumentData) => Promise<void>, invoice: InvoiceReference, failure: string) => {
      try {
        const id = invoice._id ?? invoice.id;
        if (!id) throw new Error('Invoice ID is required for export');
        const detail = await getInvoice(id).unwrap();
        await action(buildData(detail));
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        console.warn('Invoice export failed:', message);
        Alert.alert('Error', `${failure}${__DEV__ ? `\n\n${message}` : ''}`);
      }
    },
    [buildData, getInvoice],
  );

  return {
    print: (invoice: InvoiceReference) => run(printInvoice, invoice, 'Failed to print the invoice.'),
    downloadPdf: (invoice: InvoiceReference) => run(downloadInvoicePdf, invoice, 'Failed to create the PDF.'),
  };
};
