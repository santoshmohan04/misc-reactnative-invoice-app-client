import React from 'react';
import { ActivityIndicator, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';

interface AppLoadingStateProps {
  message: string;
  size?: 'small' | 'large';
  style?: StyleProp<ViewStyle>;
}

export const AppLoadingState: React.FC<AppLoadingStateProps> = ({
  message,
  size = 'large',
  style,
}) => {
  const { colors } = useAppTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityState={{ busy: true }}
      style={[{ alignItems: 'center', justifyContent: 'center', padding: spacing.lg }, style]}
    >
      <ActivityIndicator accessible={false} size={size} color={colors.primary} />
      <Text accessible={false} style={{ color: colors.textSecondary, marginTop: spacing.sm }}>
        {message}
      </Text>
    </View>
  );
};
