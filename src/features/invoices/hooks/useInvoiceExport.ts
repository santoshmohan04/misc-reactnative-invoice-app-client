import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useLazyGetInvoiceQuery } from '@store/apis/dataApi';
import { useAuthUser } from '@store/hooks';
import { downloadInvoicePdf, printInvoice, type InvoiceDocumentData } from '../../../utils/invoicePdf';
import { buildInvoiceDocumentData } from '../utils/invoiceDocument';
import type { Invoice } from '../../../types/domain';

/**
 * Builds the printable invoice document from a saved invoice and exposes
 * print / PDF-download actions.
 */
export const useInvoiceExport = () => {
  const user = useAuthUser() as any;
  const [getInvoice] = useLazyGetInvoiceQuery();

  const buildData = useCallback(
    (invoice: Invoice): InvoiceDocumentData => {
      return buildInvoiceDocumentData(invoice, user);
    },
    [user],
  );

  const run = useCallback(
    async (action: (d: InvoiceDocumentData) => Promise<void>, invoice: Invoice, failure: string) => {
      try {
        const id = invoice._id ?? invoice.id;
        const detail = id ? await getInvoice(id).unwrap() : invoice;
        await action(buildData(detail));
      } catch (e) {
        Alert.alert('Error', failure);
      }
    },
    [buildData, getInvoice],
  );

  return {
    print: (invoice: any) => run(printInvoice, invoice, 'Failed to print the invoice.'),
    downloadPdf: (invoice: any) => run(downloadInvoicePdf, invoice, 'Failed to create the PDF.'),
  };
};
