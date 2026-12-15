import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useAppTheme } from '../theme/ThemeProvider';
import { spacing } from '../theme/tokens';

const NavBar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const tabConfig: Record<string, { label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
    dashboard: { label: 'Dashboard', icon: 'grid-outline' },
    invoices: { label: 'Invoices', icon: 'receipt-outline' },
    payments: { label: 'Payments', icon: 'wallet-outline' },
    customers: { label: 'Customers', icon: 'people-outline' },
    items: { label: 'Items', icon: 'cube-outline' },
  };

  return (
    <View style={{
      flexDirection: 'row',
      paddingTop: spacing.xs,
      paddingBottom: spacing.xs + insets.bottom,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    }}>
      {state.routes.map((route, index) => {
        const selected = state.index === index;
        const config = tabConfig[route.name] ?? { label: route.name, icon: 'ellipse-outline' as const };
        const onPress = () => {
          if (typeof navigation.emit === 'function') {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!selected && !event.defaultPrevented) navigation.navigate(route.name);
          } else if (!selected) {
            navigation.navigate(route.name);
          }
        };
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={config.label}
            accessibilityState={{ selected }}
            onPress={onPress}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Ionicons name={config.icon} size={20} color={selected ? colors.primary : colors.textSecondary} />
            <Text style={{ color: selected ? colors.primary : colors.textSecondary, fontSize: 12, fontWeight: selected ? '700' : '500' }}>
              {config.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export default NavBar;
