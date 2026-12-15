import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeProvider';

interface BottomActionBarProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared sticky footer for fixed bottom actions (e.g. Save / Submit buttons).
 * Automatically pads above the Android system navigation bar (gesture or 3-button)
 * and the iOS home indicator while keeping its solid background flush to the bottom edge.
 */
const BottomActionBar: React.FC<BottomActionBarProps> = ({ children, style }) => {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  return (
    <View style={[styles.container, {
      paddingBottom: 10 + insets.bottom,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    }, style]}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    paddingHorizontal: 10,
    paddingTop: 10,
  },
});

export default BottomActionBar;
