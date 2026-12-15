import React from 'react';
import { ActivityIndicator, Pressable, Text, type TextStyle, type ViewStyle } from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
}

export const AppButton: React.FC<AppButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = true,
  accessibilityLabel,
}) => {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading;

  const base: ViewStyle = {
    minHeight: 48,
    borderRadius: radius.small,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    width: fullWidth ? '100%' : undefined,
  };
  let style: ViewStyle = { ...base, backgroundColor: colors.primary, borderColor: colors.primary };
  let textStyle: TextStyle = { color: colors.buttonText };

  if (variant === 'secondary') {
    style = { ...base, backgroundColor: colors.surfaceSecondary, borderColor: colors.border };
    textStyle = { color: colors.textPrimary };
  } else if (variant === 'outline') {
    style = { ...base, backgroundColor: 'transparent', borderColor: colors.primary };
    textStyle = { color: colors.primary };
  } else if (variant === 'ghost') {
    style = { ...base, backgroundColor: 'transparent', borderColor: 'transparent' };
    textStyle = { color: colors.primary };
  } else if (variant === 'destructive') {
    style = { ...base, backgroundColor: colors.error, borderColor: colors.error };
  }
  if (isDisabled) style = { ...style, opacity: 0.55 };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [style, pressed && !isDisabled ? { opacity: 0.82 } : null]}
    >
      {loading ? (
        <ActivityIndicator
          accessible={false}
          color={variant === 'outline' || variant === 'ghost' || variant === 'secondary' ? colors.primary : colors.buttonText}
        />
      ) : (
        <Text style={[{ fontSize: 16, fontWeight: '600' }, textStyle]}>{title}</Text>
      )}
    </Pressable>
  );
};

