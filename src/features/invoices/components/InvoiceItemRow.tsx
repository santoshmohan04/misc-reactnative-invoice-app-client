import React, { memo } from 'react';
import { View, TextInput, Text, StyleSheet } from 'react-native';
import { Controller } from 'react-hook-form';
import { Picker } from '@react-native-picker/picker';
import type { InvoiceCalculationLine } from '../utils/calculations';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';

type Props = {
  control: any;
  index: number;
  name: string; // e.g. `items`
  itemOptions: Array<{ label: string; value: string; price: number | string }>;
  itemSearch: string;
  onItemSearchChange: (value: string) => void;
  onSelectItem: (index: number, itemId: string) => boolean;
  formatMoney: (value: number | string) => string;
  linePreview?: InvoiceCalculationLine;
  description?: string;
  price?: number | string;
  onRemove?: () => void;
};

function InvoiceItemRowInner({
  control,
  index,
  name,
  itemOptions,
  itemSearch,
  onItemSearchChange,
  onSelectItem,
  formatMoney,
  linePreview,
  description,
  price,
}: Props) {
  const prefix = `${name}.${index}`;
  const { colors } = useAppTheme();
  return (
    <View style={[styles.row, { borderTopColor: colors.border }]}>
      <View style={[styles.colLarge, { marginBottom: spacing.sm }]}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Item *</Text>
        <TextInput
          accessibilityLabel="Search catalogue items"
          accessibilityHint="Search the catalogue, then choose an item from the selector."
          placeholder="Search catalogue"
          value={itemSearch}
          onChangeText={onItemSearchChange}
          placeholderTextColor={colors.placeholder}
          style={[styles.search, {
            borderColor: colors.inputBorder,
            backgroundColor: colors.inputBackground,
            color: colors.textPrimary,
          }]}
        />
        <Controller
          control={control}
          name={`${prefix}.item` as any}
          defaultValue=""
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <View>
              <View style={[styles.pickerWrap, {
                borderColor: error ? colors.error : colors.inputBorder,
                backgroundColor: colors.inputBackground,
              }]}>
                <Picker
                  accessibilityLabel={`Item ${index + 1}, required`}
                  accessibilityHint={error?.message}
                  selectedValue={value ?? ''}
                  onValueChange={(itemValue) => {
                    const selected = String(itemValue ?? '');
                    if (onSelectItem(index, selected)) onChange(selected);
                  }}
                  onBlur={onBlur}
                  style={[styles.picker, { color: colors.textPrimary }]}
                >
                  <Picker.Item label="Select item" value="" />
                  {itemOptions.map((opt) => (
                    <Picker.Item key={opt.value} label={opt.label} value={opt.value} />
                  ))}
                </Picker>
              </View>
              {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.error, { color: colors.error }]}>{error.message}</Text> : null}
            </View>
          )}
        />
        {description ? <Text style={[styles.lineBreakdown, { color: colors.textSecondary }]}>{description}</Text> : null}
        {price !== undefined ? <Text style={[styles.lineBreakdown, { color: colors.textSecondary }]}>Unit price: {formatMoney(price)}</Text> : null}
      </View>

      <View style={styles.colSmall}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Quantity *</Text>
        <Controller
          control={control}
          name={`${prefix}.quantity` as any}
          defaultValue={0}
          render={({ field: { onChange, onBlur, value, ref }, fieldState: { error } }) => (
            <View>
              <TextInput
                ref={ref}
                accessibilityLabel={`Quantity for item ${index + 1}, required`}
                accessibilityHint={error?.message}
                style={[styles.input, {
                  borderColor: error ? colors.error : colors.inputBorder,
                  backgroundColor: colors.inputBackground,
                  color: colors.textPrimary,
                }]}
                value={value != null ? String(value) : ''}
                onChangeText={(t) => onChange(t === '' ? 0 : Number(t))}
                onBlur={onBlur}
                keyboardType="numeric"
              />
              {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.error, { color: colors.error }]}>{error.message}</Text> : null}
            </View>
          )}
        />
      </View>

      <View style={styles.colSmall}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Subtotal</Text>
        <View style={[styles.subtotalWrap, {
          borderColor: colors.inputBorder,
          backgroundColor: colors.surfaceSecondary,
        }]}>
          <Text style={[styles.subtotalText, { color: colors.textPrimary }]}>{linePreview ? formatMoney(linePreview.subtotal) : '--'}</Text>
        </View>
        {linePreview ? (
          <>
            <Text style={[styles.lineBreakdown, { color: colors.textSecondary }]}>Discount: {formatMoney(linePreview.discount)}</Text>
            <Text style={[styles.lineBreakdown, { color: colors.textSecondary }]}>
              Tax ({(linePreview.taxRateBps / 100).toFixed(2).replace(/\.?0+$/, '')}%): {formatMoney(linePreview.taxAmount)}
            </Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'flex-start', marginBottom: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1 },
  colLarge: { flexGrow: 2, flexBasis: 220 },
  colSmall: { flexGrow: 1, flexBasis: 72 },
  label: { fontSize: 12, marginBottom: 4 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  search: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  pickerWrap: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 6,
    justifyContent: 'center',
  },
  picker: {
    minHeight: 48,
  },
  invalid: {},
  error: { fontSize: 12, marginTop: 4 },
  subtotalWrap: {
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 6,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  subtotalText: {
    fontSize: 13,
    fontWeight: '600',
  },
  lineBreakdown: {
    fontSize: 10,
    marginTop: 3,
    textAlign: 'right',
  },
});

export const InvoiceItemRow = memo(InvoiceItemRowInner);
export default InvoiceItemRow;
