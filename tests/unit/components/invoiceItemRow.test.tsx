import React from 'react';
import { render } from '@testing-library/react-native';
import { useForm } from 'react-hook-form';
import InvoiceItemRow from '../../../src/features/invoices/components/InvoiceItemRow';

const ItemRowHarness: React.FC = () => {
  const { control } = useForm({
    defaultValues: {
      items: [{
        item: '507f1f77bcf86cd799439011',
        quantity: 2,
        price: '125.50',
        taxRateBps: 725,
      }],
    },
  });
  return (
    <InvoiceItemRow
      control={control}
      index={0}
      name="items"
      itemOptions={[{
        value: '507f1f77bcf86cd799439011',
        label: 'Consulting Hour',
        price: '125.50',
      }]}
      itemSearch=""
      onItemSearchChange={jest.fn()}
      onSelectItem={() => true}
      formatMoney={(value) => `$${value}`}
      linePreview={{
        subtotal: '251.00',
        discount: '0.00',
        taxableAmount: '251.00',
        taxRateBps: 725,
        taxAmount: '18.20',
        total: '269.20',
      }}
      description="Professional consulting"
      price="125.50"
    />
  );
};

describe('InvoiceItemRow', () => {
  test('renders item description, quantity controls and financial preview', async () => {
    const view = await render(<ItemRowHarness />);
    expect(view.getByText('Professional consulting')).toBeTruthy();
    expect(view.getByText('Unit price: $125.50')).toBeTruthy();
    expect(view.getByText('$251.00')).toBeTruthy();
    expect(view.getByText('Tax (7.25%): $18.20')).toBeTruthy();
    expect(view.getByLabelText('Search catalogue items')).toBeTruthy();
    expect(view.getByLabelText('Item 1, required')).toBeTruthy();
    expect(view.getByLabelText('Quantity for item 1, required')).toBeTruthy();
  });
});
