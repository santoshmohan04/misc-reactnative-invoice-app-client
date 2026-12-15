import React from 'react';
import { Text, View } from 'react-native';
import { Sentry } from '../observability/sentry';
import { logger } from '../logger';
import { AppButton } from '../components/AppButton';
import { AppErrorMessage } from '../components/AppErrorMessage';
import { AppCard } from '../components/AppCard';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onRetry?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  retryCount: number;
  message: string;
}

const ErrorFallback: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.md, backgroundColor: colors.background }}>
      <AppCard>
        <Text accessibilityRole="header" style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: spacing.sm }}>
          We hit a snag
        </Text>
        <AppErrorMessage message={message} />
        <AppButton title="Retry" onPress={onRetry} />
      </AppCard>
    </View>
  );
};

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    retryCount: 0,
    message: 'Something went wrong. Please try again.',
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    const isNetworkError = /network|timeout|offline/i.test(error.message);
    return {
      hasError: true,
      message: isNetworkError
        ? 'You appear to be offline. Check your connection and retry.'
        : 'Something went wrong. Please try again.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    logger.error('Unhandled UI crash captured by ErrorBoundary', 'ui_crash', {
      message: error.message,
      componentStack: errorInfo.componentStack,
    });

    Sentry.captureException(error, {
      contexts: {
        react: {
          componentStack: errorInfo.componentStack,
        },
      },
      tags: {
        boundary: 'global',
      },
    });
  }

  private handleRetry = (): void => {
    this.setState((prev) => ({
      hasError: false,
      retryCount: prev.retryCount + 1,
      message: 'Something went wrong. Please try again.',
    }));

    this.props.onRetry?.();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return <ErrorFallback message={this.state.message} onRetry={this.handleRetry} />;
  }
}

export default ErrorBoundary;
