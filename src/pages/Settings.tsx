import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import InnerPageHeader from '../components/InnerPageHeader';
import { AppCard } from '../shared/components/AppCard';
import { AppErrorMessage } from '../shared/components/AppErrorMessage';
import { AppScreen } from '../shared/components/AppScreen';
import { useAppTheme } from '../theme/ThemeProvider';
import { spacing } from '../theme/tokens';
import type { ThemePreference } from '../theme/tokens';

const themeOptions: Array<{ value: ThemePreference; label: string; description: string }> = [
  { value: 'system', label: 'System', description: 'Follow your device appearance' },
  { value: 'light', label: 'Light', description: 'Always use the light appearance' },
  { value: 'dark', label: 'Dark', description: 'Always use the dark appearance' },
];

const Settings: React.FC = () => {
  const { colors, preference, setPreference } = useAppTheme();
  const [preferenceError, setPreferenceError] = useState('');

  const choosePreference = async (value: ThemePreference) => {
    setPreferenceError('');
    try {
      await setPreference(value);
    } catch {
      setPreferenceError('Theme preference could not be saved. Please try again.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <InnerPageHeader title="Settings" />
      <AppScreen centered={false} scrollProps={{
        contentContainerStyle: { paddingTop: spacing.md },
      }}>
        <AppCard>
          <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: spacing.xxs }}>
            Appearance
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14, marginBottom: spacing.md }}>
            Choose how the app looks on this device.
          </Text>
          <AppErrorMessage message={preferenceError || null} />
          <View accessibilityLabel="Theme preference">
            {themeOptions.map((option) => {
              const selected = preference === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityLabel={`${option.label} theme`}
                  accessibilityState={{ checked: selected, selected }}
                  onPress={() => { void choosePreference(option.value); }}
                  style={{
                    minHeight: 64,
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    marginBottom: spacing.xs,
                    borderWidth: 1,
                    borderColor: selected ? colors.primary : colors.border,
                    borderRadius: 10,
                    backgroundColor: selected ? colors.surfaceSecondary : colors.surface,
                  }}
                >
                  <View style={{
                    width: 20,
                    height: 20,
                    borderRadius: 10,
                    borderWidth: 2,
                    borderColor: selected ? colors.primary : colors.textSecondary,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: spacing.md,
                  }}>
                    {selected ? (
                      <View style={{
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: colors.primary,
                      }} />
                    ) : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: '600' }}>
                      {option.label}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>
                      {option.description}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary, fontSize: 12, marginTop: spacing.xs }}>
            Theme preference is saved on this device.
          </Text>
        </AppCard>
      </AppScreen>
    </View>
  );
};

export default Settings;
