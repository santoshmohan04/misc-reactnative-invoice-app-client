import React from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TamaguiProvider } from 'tamagui';
import tamaguiConfig from '../../tamagui.config';
import { colors, type ThemeName, type ThemePreference } from './tokens';

const THEME_STORAGE_KEY = '@invoice-app/theme';

interface ThemeContextValue {
  preference: ThemePreference;
  theme: ThemeName;
  colors: typeof colors.light | typeof colors.dark;
  setPreference: (preference: ThemePreference) => Promise<void>;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export const useAppTheme = () => {
  const context = React.useContext(ThemeContext);
  if (context) return context;
  return {
    preference: 'light' as const,
    theme: 'light' as const,
    colors: colors.light,
    setPreference: () => Promise.resolve(),
  };
};

export const ThemeProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = React.useState<ThemePreference>('system');
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    void AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setPreferenceState(stored);
        }
      })
      .finally(() => setHydrated(true));
  }, []);

  const setPreference = React.useCallback(async (nextPreference: ThemePreference) => {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, nextPreference);
    setPreferenceState(nextPreference);
  }, []);

  const theme: ThemeName =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
  const value = React.useMemo(
    () => ({ preference, theme, colors: colors[theme], setPreference }),
    [preference, theme, setPreference],
  );

  if (!hydrated) return null;

  return (
    <ThemeContext.Provider value={value}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme={theme}>
        {children}
      </TamaguiProvider>
    </ThemeContext.Provider>
  );
};

