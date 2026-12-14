import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import StatusBadge from '../../../src/components/StatusBadge';
import BottomActionBar from '../../../src/components/BottomActionBar';
import ListView from '../../../src/components/ListView';
import NavBar from '../../../src/components/NavBar';

describe('shared UI components', () => {
  describe('StatusBadge', () => {
    it('renders nothing when status is undefined', async () => {
      const { toJSON } = await render(<StatusBadge />);
      expect(toJSON()).toBeNull();
    });

    it.each(['draft', 'issued', 'paid', 'void', 'archived'])(
      'renders uppercased label for %s status',
      async (status) => {
        const { getByText } = await render(<StatusBadge status={status} />);
        expect(getByText(status.toUpperCase())).toBeTruthy();
      },
    );
  });

  describe('BottomActionBar', () => {
    it('renders children inside the safe-area action container', async () => {
      const { getByText } = await render(
        <BottomActionBar>
          <Text>Save Invoice</Text>
        </BottomActionBar>,
      );
      expect(getByText('Save Invoice')).toBeTruthy();
    });
  });

  describe('ListView', () => {
    it('renders title, subtitle, right value, badge, and fires callbacks', async () => {
      const onRowPress = jest.fn();
      const onPrint = jest.fn();
      const { getByText } = await render(
        <ListView
          title="Acme Client"
          subtitle="INV-000101"
          right="US$300.00"
          rightSub="01/12/2026"
          badge={<StatusBadge status="paid" />}
          handleClickEvent={onRowPress}
          actions={[{ label: 'Print', onPress: onPrint }]}
        />,
      );

      expect(getByText('Acme Client')).toBeTruthy();
      expect(getByText('INV-000101')).toBeTruthy();
      expect(getByText('US$300.00')).toBeTruthy();
      expect(getByText('PAID')).toBeTruthy();

      await fireEvent.press(getByText('Acme Client'));
      expect(onRowPress).toHaveBeenCalledTimes(1);

      await fireEvent.press(getByText('Print'));
      expect(onPrint).toHaveBeenCalledTimes(1);
    });
  });

  describe('NavBar', () => {
    it('renders all 3 tabs and navigates when pressed', async () => {
      const navigate = jest.fn();
      const mockProps = {
        state: {
          index: 0,
          routes: [
            { key: 'invoices', name: 'invoices' },
            { key: 'customers', name: 'customers' },
            { key: 'items', name: 'items' },
          ],
        },
        navigation: { navigate },
        descriptors: {},
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      } as unknown as React.ComponentProps<typeof NavBar>;

      const { getByText } = await render(<NavBar {...mockProps} />);

      await fireEvent.press(getByText('Customers'));
      expect(navigate).toHaveBeenCalledWith('customers');

      await fireEvent.press(getByText('Items'));
      expect(navigate).toHaveBeenCalledWith('items');

      await fireEvent.press(getByText('Invoice'));
      expect(navigate).toHaveBeenCalledWith('invoices');
    });
  });
});
