import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';

interface InvoiceSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
}

export const InvoiceSearchBar: React.FC<InvoiceSearchBarProps> = ({
  value,
  onChange,
  onClear,
}) => {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{
        flex: 1,
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.inputBorder,
        borderRadius: radius.input,
        backgroundColor: colors.inputBackground,
      }}>
        <Ionicons name="search-outline" size={18} color={colors.textSecondary} style={{ marginLeft: spacing.md }} />
        <TextInput
          accessibilityLabel="Search invoices"
          placeholder="Search invoice or customer"
          placeholderTextColor={colors.placeholder}
          value={value}
          onChangeText={onChange}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={{ flex: 1, minHeight: 48, paddingHorizontal: spacing.sm, color: colors.textPrimary, fontSize: 14 }}
        />
        {value.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={onClear}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="close-circle-outline" size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};
