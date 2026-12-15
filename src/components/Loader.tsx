/**
 * Loader component - Loading indicator overlay
 * Shows when data is being retrieved or sent
 */

import React from 'react';
import { ActivityIndicator, StyleSheet, View, ViewStyle } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';

interface LoaderProps {
  visible?: boolean;
  color?: string;
  size?: 'small' | 'large';
  opacity?: number;
  message?: string;
}

/**
 * Loader - Full-screen overlay with loading spinner
 * Used during API calls and async operations
 */
const Loader: React.FC<LoaderProps> = ({
  visible = true,
  color,
  size = 'large',
  opacity = 0.4,
  message = 'Loading',
}) => {
  const { colors } = useAppTheme();
  if (!visible) {
    return null;
  }

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityState={{ busy: true }}
      style={[styles.container, { backgroundColor: `rgba(0,0,0,${opacity})` }]}
    >
      <ActivityIndicator accessible={false} color={color ?? colors.primary} size={size} testID="loader-indicator" />
    </View>
  );
};

type Styles = {
  container: ViewStyle;
};

const styles = StyleSheet.create<Styles>({
  container: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    zIndex: 99,
    justifyContent: 'center',
  },
});

export default Loader;
