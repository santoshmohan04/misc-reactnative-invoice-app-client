import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';

export const CustomerSearchBar: React.FC<{
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
}> = ({ value, onChange, onClear }) => {
  const { colors } = useAppTheme();
  return (
    <View style={{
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
        accessibilityLabel="Search customers"
        placeholder="Search name, email or phone"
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
          accessibilityLabel="Clear customer search"
          onPress={onClear}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="close-circle-outline" size={20} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
};
