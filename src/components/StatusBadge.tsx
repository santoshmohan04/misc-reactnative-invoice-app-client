import React from 'react';
import { Text, View } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';

interface StatusBadgeProps {
  status?: string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const { colors } = useAppTheme();
  if (!status) return null;

  const key = status.toLowerCase();
  let backgroundColor: string = colors.surfaceSecondary;
  let textColor: string = colors.textSecondary;

  if (key === 'paid') {
    backgroundColor = colors.success;
    textColor = colors.buttonText;
  } else if (key === 'completed') {
    backgroundColor = colors.success;
    textColor = colors.buttonText;
  } else if (key === 'pending') {
    backgroundColor = colors.warning;
    textColor = colors.buttonText;
  } else if (key === 'failed') {
    backgroundColor = colors.error;
    textColor = colors.buttonText;
  } else if (key === 'issued' || key === 'sent') {
    backgroundColor = colors.primary;
    textColor = colors.buttonText;
  } else if (key === 'overdue') {
    backgroundColor = colors.error;
    textColor = colors.buttonText;
  } else if (key === 'void' || key === 'cancelled' || key === 'archived') {
    backgroundColor = colors.surfaceSecondary;
    textColor = colors.textPrimary;
  }

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Status: ${key}`}
      style={{
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 3,
        alignSelf: 'flex-start',
        backgroundColor,
      }}
    >
      <Text style={{ color: textColor, fontSize: 10, lineHeight: 12, fontWeight: '700', letterSpacing: 0.4 }}>
        {key.toUpperCase()}
      </Text>
    </View>
  );
};

export default StatusBadge;
