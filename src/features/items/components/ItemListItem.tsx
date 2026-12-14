import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Item } from '../../../types/domain';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';
import { formatMoney } from '../../../utils/money';
import { getItemDescription, getItemPrice, getItemTaxPercent } from '../itemUtils';

export const ItemListItem: React.FC<{
  item: Item;
  currency: string;
  onEdit: () => void;
}> = ({ item, currency, onEdit }) => {
  const { colors } = useAppTheme();
  const description = getItemDescription(item);
  const taxPercent = getItemTaxPercent(item);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit item ${item.name}`}
      onPress={onEdit}
      style={({ pressed }) => ({
        minHeight: 88,
        marginHorizontal: spacing.lg,
        marginBottom: spacing.sm,
        flexDirection: 'row',
        alignItems: 'flex-start',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.card,
        backgroundColor: colors.surface,
        padding: spacing.md,
        opacity: pressed ? 0.82 : 1,
      })}
    >
      <View style={{
        width: 44,
        height: 44,
        borderRadius: radius.small,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceSecondary,
        marginRight: spacing.sm,
      }}>
        <Ionicons name="cube-outline" size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1, minWidth: 0, paddingRight: spacing.sm }}>
        <Text numberOfLines={2} style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700' }}>
          {item.name || 'Unnamed item'}
        </Text>
        {description ? (
          <Text numberOfLines={2} ellipsizeMode="tail" style={{ color: colors.textSecondary, fontSize: 12, marginTop: 5 }}>
            {description}
          </Text>
        ) : null}
        {taxPercent !== undefined ? (
          <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 5 }}>
            Tax: {taxPercent.toFixed(2).replace(/\.?0+$/, '')}%
          </Text>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', maxWidth: '38%' }}>
        <Text numberOfLines={2} style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', textAlign: 'right' }}>
          {formatMoney(getItemPrice(item), currency)}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} style={{ marginTop: spacing.xs }} />
      </View>
    </Pressable>
  );
};
