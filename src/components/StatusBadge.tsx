import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  draft: { bg: '#e2e8f0', fg: '#334155' },
  issued: { bg: '#dbeafe', fg: '#1d4ed8' },
  paid: { bg: '#dcfce7', fg: '#15803d' },
  void: { bg: '#fee2e2', fg: '#b91c1c' },
  archived: { bg: '#f1f5f9', fg: '#64748b' },
};

interface StatusBadgeProps {
  status?: string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  if (!status) return null;
  const key = status.toLowerCase();
  const palette = STATUS_STYLES[key] ?? STATUS_STYLES.draft;
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.fg }]}>{key.toUpperCase()}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});

export default StatusBadge;
