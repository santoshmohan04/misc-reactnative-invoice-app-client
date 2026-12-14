import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { navigationRef, Actions } from '../utils/NavigationService';
import { useAppTheme } from '../theme/ThemeProvider';
import { spacing } from '../theme/tokens';

interface InnerPageHeaderProps {
  title: string;
}

const InnerPageHeader: React.FC<InnerPageHeaderProps> = ({ title }) => {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const goBack = (): void => {
    if (navigationRef.isReady() && navigationRef.canGoBack()) {
      navigationRef.goBack();
      return;
    }
    Actions.home();
  };

  return (
    <View style={{
      minHeight: 56 + insets.top,
      paddingTop: insets.top,
      paddingHorizontal: spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
    }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={goBack}
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
      </Pressable>
      <Text numberOfLines={1} style={{ flex: 1, color: colors.textPrimary, fontSize: 18, fontWeight: '700', textAlign: 'center', paddingHorizontal: spacing.sm }}>
        {title}
      </Text>
      <View style={{ width: 48, height: 48 }} />
    </View>
  );
};

export default InnerPageHeader;
