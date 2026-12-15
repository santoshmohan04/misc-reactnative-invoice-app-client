import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import StatusBadge from '../../../src/components/StatusBadge';
import BottomActionBar from '../../../src/components/BottomActionBar';
import ListView from '../../../src/components/ListView';
import NavBar from '../../../src/components/NavBar';
import { DashboardQuickActions } from '../../../src/features/dashboard/DashboardQuickActions';
import { RecentInvoices } from '../../../src/features/dashboard/RecentInvoices';
import { AppButton } from '../../../src/shared/components/AppButton';
import { AppEmptyState } from '../../../src/shared/components/AppEmptyState';
import { AppErrorState } from '../../../src/shared/components/AppErrorState';
import { AppLoadingState } from '../../../src/shared/components/AppLoadingState';
import { AppPasswordInput } from '../../../src/shared/components/AppPasswordInput';
import { AppTextInput } from '../../../src/shared/components/AppTextInput';
import { colors } from '../../../src/theme/tokens';

const contrastRatio = (foreground: string, background: string) => {
  const luminance = (hex: string) => {
    const channels = hex.slice(1).match(/.{2}/g)!.map((channel) => parseInt(channel, 16) / 255);
    const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
};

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

    it('exposes the status as one accessible text element', async () => {
      const { getByRole } = await render(<StatusBadge status="paid" />);
      expect(getByRole('text', { name: 'Status: paid' })).toBeTruthy();
    });
  });

  describe('accessible shared states', () => {
    it('announces loading and provides a real retry button for errors', async () => {
      const loading = await render(<AppLoadingState message="Loading invoices..." />);
      expect(loading.getByRole('progressbar', { name: 'Loading invoices...' }).props.accessibilityState).toEqual({ busy: true });

      const retry = jest.fn();
      const error = await render(<AppErrorState title="Invoices unavailable" message="Try again shortly." onRetry={retry} />);
      await fireEvent.press(error.getByRole('button', { name: 'Retry' }));
      expect(retry).toHaveBeenCalledTimes(1);
    });

    it('gives empty states an accessible action when provided', async () => {
      const onAction = jest.fn();
      const empty = await render(
        <AppEmptyState
          title="No invoices"
          message="Create an invoice to get started."
          actionLabel="Create invoice"
          onAction={onAction}
        />,
      );
      await fireEvent.press(empty.getByRole('button', { name: 'Create invoice' }));
      expect(onAction).toHaveBeenCalledTimes(1);
    });

    it('exposes required and invalid input feedback to assistive technology', async () => {
      const { getByLabelText } = await render(<AppTextInput label="Email" required error="Enter a valid email address." />);
      const input = getByLabelText('Email, required');
      expect(input.props.accessibilityHint).toBe('Error: Enter a valid email address.');
    });

    it('marks loading and disabled buttons in their accessibility state', async () => {
      const { getByRole } = await render(<AppButton title="Save invoice" onPress={jest.fn()} loading />);
      expect(getByRole('button', { name: 'Save invoice' }).props.accessibilityState).toEqual({ disabled: true, busy: true });
    });

    it('exposes password visibility as a labeled button', async () => {
      const { getByLabelText } = await render(<AppPasswordInput label="Password" />);
      await fireEvent.press(getByLabelText('Show password'));
      expect(getByLabelText('Hide password')).toBeTruthy();
    });

    it('meets text and non-text contrast thresholds for adjusted semantic tokens', () => {
      expect(contrastRatio(colors.light.textDisabled, colors.light.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.light.placeholder, colors.light.inputBackground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.light.buttonText, colors.light.warning)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.dark.textDisabled, colors.dark.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.dark.buttonText, colors.dark.warning)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.light.inputBorder, colors.light.inputBackground)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colors.dark.inputBorder, colors.dark.inputBackground)).toBeGreaterThanOrEqual(3);
    });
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
    it('renders all tabs and dispatches tab navigation', async () => {
      const navigate = jest.fn();
      const emit = jest.fn(() => ({ defaultPrevented: false }));
      const mockProps = {
        state: {
          index: 0,
          routes: [
            { key: 'dashboard', name: 'dashboard' },
            { key: 'invoices', name: 'invoices' },
            { key: 'customers', name: 'customers' },
            { key: 'items', name: 'items' },
          ],
        },
        navigation: { navigate, emit },
        descriptors: {},
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      } as unknown as React.ComponentProps<typeof NavBar>;

      const { getByText } = await render(<NavBar {...mockProps} />);

      await fireEvent.press(getByText('Customers'));
      expect(navigate).toHaveBeenCalledWith('customers');

      await fireEvent.press(getByText('Items'));
      expect(navigate).toHaveBeenCalledWith('items');

      await fireEvent.press(getByText('Invoices'));
      expect(navigate).toHaveBeenCalledWith('invoices');
    });
  });

  describe('dashboard components', () => {
    it('renders quick actions and calls the selected action', async () => {
      const createInvoice = jest.fn();
      const { getByText } = await render(
        <DashboardQuickActions
          actions={[{
            label: 'Create invoice',
            icon: 'document-text-outline',
            onPress: createInvoice,
          }]}
        />,
      );
      await fireEvent.press(getByText('Create invoice'));
      expect(createInvoice).toHaveBeenCalledTimes(1);
    });

    it('renders an actionable empty recent-invoices state', async () => {
      const createInvoice = jest.fn();
      const { getByText } = await render(
        <RecentInvoices
          invoices={[]}
          currency="USD"
          onViewAll={jest.fn()}
          onCreate={createInvoice}
        />,
      );
      expect(getByText('No invoices yet')).toBeTruthy();
      await fireEvent.press(getByText('Create invoice'));
      expect(createInvoice).toHaveBeenCalledTimes(1);
    });
  });
});
