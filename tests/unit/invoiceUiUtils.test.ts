import { invoiceFormTitle, invoicePaymentId, isInvoiceEditable, retryInvoiceSendWithNewKey } from '../../src/features/invoices/utils/invoiceUiUtils';
import type { Invoice } from '../../src/types/domain';

describe('invoice UI lifecycle utilities', () => {
  test('allows create mode and draft invoices', () => {
    expect(isInvoiceEditable()).toBe(true);
    expect(isInvoiceEditable({ name: 'unused' } as unknown as Invoice)).toBe(true);
    expect(isInvoiceEditable({ status: 'draft' } as Invoice)).toBe(true);
  });

  test('restricts issued, paid, void, archived and cancelled invoices', () => {
    for (const status of ['issued', 'sent', 'paid', 'void', 'archived', 'cancelled'] as const) {
      expect(isInvoiceEditable({ status } as Invoice)).toBe(false);
    }
  });

  test('uses create and edit titles consistently', () => {
    expect(invoiceFormTitle()).toBe('Create Invoice');
    expect(invoiceFormTitle({ status: 'draft' } as Invoice)).toBe('Edit Invoice');
    expect(invoiceFormTitle({ status: 'issued' } as Invoice)).toBe('Invoice');
  });

  test('finds a populated payment reference without confusing invoice IDs with payment IDs', () => {
    expect(invoicePaymentId({ _id: 'invoice-1', payment: { _id: 'payment-1' } } as Invoice)).toBe('payment-1');
    expect(invoicePaymentId({ payment: 'payment-2' } as Invoice)).toBe('payment-2');
    expect(invoicePaymentId({ payments: [{ id: 'payment-3' }] } as Invoice)).toBe('payment-3');
    expect(invoicePaymentId({ _id: 'invoice-1' } as Invoice)).toBeUndefined();
  });

  test('only resets a send key when the backend explicitly requires a new key', () => {
    expect(retryInvoiceSendWithNewKey({ data: { errors: { retryableWithSameKey: false } } })).toBe(true);
    expect(retryInvoiceSendWithNewKey({ data: { errors: { retryableWithSameKey: true } } })).toBe(false);
    expect(retryInvoiceSendWithNewKey({ status: 'FETCH_ERROR' })).toBe(false);
  });
});
