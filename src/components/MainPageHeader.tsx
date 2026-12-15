import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeProvider';
import { spacing } from '../theme/tokens';

interface MainPageHeaderProps {
  title?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

const MainPageHeader: React.FC<MainPageHeaderProps> = ({
  title = '',
  onRefresh,
  isRefreshing = false,
}) => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  return (
    <View style={{
      minHeight: 56 + insets.top,
      paddingTop: insets.top,
      paddingHorizontal: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
    }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Navigate to profile"
        onPress={() => navigation.navigate('profile' as never)}
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="person-outline" size={22} color={colors.textPrimary} />
      </Pressable>

      <Text numberOfLines={1} style={{ flex: 1, color: colors.textPrimary, fontSize: 18, fontWeight: '700', textAlign: 'center', paddingHorizontal: spacing.sm }}>
        {title}
      </Text>

      {onRefresh ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isRefreshing ? 'Refreshing data' : 'Refresh data'}
          accessibilityState={{ disabled: isRefreshing }}
          disabled={isRefreshing}
          onPress={onRefresh}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: isRefreshing ? 0.55 : 1 }}
        >
          {isRefreshing
            ? <ActivityIndicator size="small" color={colors.primary} />
            : <Ionicons name="refresh-outline" size={22} color={colors.textPrimary} />}
        </Pressable>
      ) : (
        <View style={{ width: 48, height: 48 }} />
      )}
    </View>
  );
};

export default MainPageHeader;
