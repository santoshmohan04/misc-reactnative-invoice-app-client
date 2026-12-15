import { invoiceFormTitle, isInvoiceEditable } from '../../src/features/invoices/utils/invoiceUiUtils';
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
});
