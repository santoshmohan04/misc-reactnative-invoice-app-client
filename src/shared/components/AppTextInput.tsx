import React from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';

interface AppTextInputProps extends TextInputProps {
  label: string;
  error?: string;
  required?: boolean;
  trailing?: React.ReactNode;
  onTrailingPress?: () => void;
  trailingAccessibilityLabel?: string;
}

export const AppTextInput = React.forwardRef<React.ComponentRef<typeof TextInput>, AppTextInputProps>(({
  label,
  error,
  required,
  trailing,
  onTrailingPress,
  trailingAccessibilityLabel,
  multiline,
  editable = true,
  ...inputProps
}, ref) => {
  const { colors } = useAppTheme();
  const [focused, setFocused] = React.useState(false);
  const labelId = React.useId();
  const errorId = React.useId();
  const accessibleLabel = inputProps.accessibilityLabel ?? label;

  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text nativeID={labelId} style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 }}>
        {label}{required ? ', required' : ''}
      </Text>
      <View
        style={{
          minHeight: multiline ? 96 : 48,
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          borderWidth: 1,
          borderColor: error ? colors.error : focused ? colors.primary : colors.inputBorder,
          borderRadius: radius.input,
          backgroundColor: editable ? colors.inputBackground : colors.surfaceSecondary,
        }}
      >
        <TextInput
          ref={ref}
          {...inputProps}
          editable={editable}
          multiline={multiline}
          accessibilityLabel={required ? `${accessibleLabel}, required` : accessibleLabel}
          accessibilityLabelledBy={labelId}
          accessibilityHint={[inputProps.accessibilityHint, error ? `Error: ${error}` : undefined].filter(Boolean).join('. ') || undefined}
          accessibilityState={{ disabled: !editable }}
          onFocus={(event) => { setFocused(true); inputProps.onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); inputProps.onBlur?.(event); }}
          placeholderTextColor={colors.placeholder}
          style={{
            flex: 1,
            minHeight: multiline ? 96 : 48,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            fontSize: 16,
            color: colors.textPrimary,
            textAlignVertical: multiline ? 'top' : 'center',
          }}
        />
        {trailing ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={trailingAccessibilityLabel}
            disabled={!onTrailingPress}
            onPress={onTrailingPress}
            style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}
          >
            {trailing}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text nativeID={errorId} accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: colors.error, fontSize: 12, marginTop: 4 }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
});

