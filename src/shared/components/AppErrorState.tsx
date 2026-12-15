import React from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppButton } from './AppButton';
import { AppErrorMessage } from './AppErrorMessage';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';

interface AppErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const AppErrorState: React.FC<AppErrorStateProps> = ({
  title,
  message,
  onRetry,
  retryLabel = 'Retry',
  style,
}) => {
  const { colors } = useAppTheme();
  return (
    <View style={[{ flex: 1, justifyContent: 'center', padding: spacing.lg }, style]}>
      <AppErrorMessage message={title} />
      <Text style={{ color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.md }}>
        {message}
      </Text>
      {onRetry ? <AppButton title={retryLabel} onPress={onRetry} /> : null}
    </View>
  );
};
