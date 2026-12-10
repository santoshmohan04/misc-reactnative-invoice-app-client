import React, { memo } from 'react';
import { View, TextInput, Text, StyleSheet } from 'react-native';
import { Controller } from 'react-hook-form';
import { Picker } from '@react-native-picker/picker';
import type { InvoiceCalculationLine } from '../utils/calculations';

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
  return (
    <View style={styles.row}>
      <View style={styles.colLarge}>
        <Text style={styles.label}>Item</Text>
        <TextInput
          accessibilityLabel="Search catalogue items"
          placeholder="Search catalogue"
          value={itemSearch}
          onChangeText={onItemSearchChange}
          style={styles.search}
        />
        <Controller
          control={control}
          name={`${prefix}.item` as any}
          defaultValue=""
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <View>
              <View style={[styles.pickerWrap, error && styles.invalid]}>
                <Picker
                  selectedValue={value ?? ''}
                  onValueChange={(itemValue) => {
                    const selected = String(itemValue ?? '');
                    if (onSelectItem(index, selected)) onChange(selected);
                  }}
                  onBlur={onBlur}
                  style={styles.picker}
                >
                  <Picker.Item label="Select item" value="" />
                  {itemOptions.map((opt) => (
                    <Picker.Item key={opt.value} label={opt.label} value={opt.value} />
                  ))}
                </Picker>
              </View>
              {error ? <Text style={styles.error}>{error.message}</Text> : null}
            </View>
          )}
        />
        {description ? <Text style={styles.lineBreakdown}>{description}</Text> : null}
        {price !== undefined ? <Text style={styles.lineBreakdown}>Unit price: {formatMoney(price)}</Text> : null}
      </View>

      <View style={styles.colSmall}>
        <Text style={styles.label}>Qty</Text>
        <Controller
          control={control}
          name={`${prefix}.quantity` as any}
          defaultValue={0}
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <View>
              <TextInput
                style={[styles.input, error && styles.invalid]}
                value={value != null ? String(value) : ''}
                onChangeText={(t) => onChange(t === '' ? 0 : Number(t))}
                onBlur={onBlur}
                keyboardType="numeric"
              />
              {error ? <Text style={styles.error}>{error.message}</Text> : null}
            </View>
          )}
        />
      </View>

      <View style={styles.colSmall}>
        <Text style={styles.label}>Subtotal</Text>
        <View style={styles.subtotalWrap}>
          <Text style={styles.subtotalText}>{linePreview ? formatMoney(linePreview.subtotal) : '--'}</Text>
        </View>
        {linePreview ? (
          <>
            <Text style={styles.lineBreakdown}>Discount: {formatMoney(linePreview.discount)}</Text>
            <Text style={styles.lineBreakdown}>
              Tax ({(linePreview.taxRateBps / 100).toFixed(2).replace(/\.?0+$/, '')}%): {formatMoney(linePreview.taxAmount)}
            </Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginBottom: 8 },
  colLarge: { flex: 2 },
  colSmall: { flex: 1 },
  label: { fontSize: 12, color: '#475569', marginBottom: 4 },
  input: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.12)',
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  search: {
    minHeight: 36,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.12)',
    borderRadius: 6,
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  pickerWrap: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.12)',
    borderRadius: 6,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  picker: {
    minHeight: 40,
  },
  invalid: { borderColor: '#f32013' },
  error: { color: '#f32013', fontSize: 12, marginTop: 4 },
  subtotalWrap: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.12)',
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  subtotalText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  lineBreakdown: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 3,
    textAlign: 'right',
  },
});

export const InvoiceItemRow = memo(InvoiceItemRowInner);
export default InvoiceItemRow;
