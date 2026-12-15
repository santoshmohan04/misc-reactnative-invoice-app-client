/**
 * RehydrationLoader - Shows during Redux persist rehydration
 * Prevents flashing login screen while persisted auth state loads
 */

import React from 'react';
import { View } from 'react-native';
import Logo from '../components/Logo';
import { useAppTheme } from '../theme/ThemeProvider';
import { AppLoadingState } from './components/AppLoadingState';
import { spacing } from '../theme/tokens';

const RehydrationLoader: React.FC = () => {
  const { colors } = useAppTheme();
  return (
    <View style={{
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
    }}>
      <Logo />
      <AppLoadingState message="Preparing your account..." style={{ padding: spacing.md }} />
    </View>
  );
};

export default RehydrationLoader;
