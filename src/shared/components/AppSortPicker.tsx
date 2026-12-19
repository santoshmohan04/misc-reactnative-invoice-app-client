import React from 'react';
import { Text, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';

interface Option {
  label: string;
  value: string;
}

interface AppSortPickerProps {
  label: string;
  testID: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
}

export const AppSortPicker: React.FC<AppSortPickerProps> = ({ label, testID, value, options, onChange }) => {
  const { colors } = useAppTheme();
  const selected = options.find((option) => option.value === value);

  return (
    <View style={{ flex: 1, height: 48 }}>
      <Picker
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label }}
        selectedValue={value}
        onValueChange={(next) => onChange(String(next))}
        style={{ flex: 1, height: 48, color: colors.textPrimary }}
        dropdownIconColor={colors.textSecondary}
      >
        {options.map((option) => <Picker.Item key={option.value} label={option.label} value={option.value} color={colors.textPrimary} />)}
      </Picker>
      <View
        pointerEvents="none"
        accessible={false}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.sm, backgroundColor: colors.surface }}
      >
        <Text testID={testID} accessible={false} numberOfLines={1} style={{ flex: 1, color: colors.textPrimary, fontSize: 14, lineHeight: 20 }}>{selected?.label ?? ''}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </View>
    </View>
  );
};
