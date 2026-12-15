export type ThemeName = 'light' | 'dark';
export type ThemePreference = 'system' | ThemeName;

export const colors = {
  light: {
    background: '#F7F8FA',
    surface: '#FFFFFF',
    surfaceSecondary: '#F1F3F7',
    textPrimary: '#172033',
    textSecondary: '#687386',
    textDisabled: '#667085',
    primary: '#315FEA',
    primaryHover: '#254DCC',
    border: '#E3E7EE',
    inputBackground: '#FFFFFF',
    inputBorder: '#7B8798',
    placeholder: '#667085',
    success: '#15803D',
    error: '#DC2626',
    warning: '#9A5A00',
    buttonText: '#FFFFFF',
  },
  dark: {
    background: '#111827',
    surface: '#1B2535',
    surfaceSecondary: '#243044',
    textPrimary: '#F3F4F6',
    textSecondary: '#A6B0C0',
    textDisabled: '#929DB0',
    primary: '#7295FF',
    primaryHover: '#8CA8FF',
    border: '#354257',
    inputBackground: '#1B2535',
    inputBorder: '#718097',
    placeholder: '#929DB0',
    success: '#4ADE80',
    error: '#F87171',
    warning: '#FBBF24',
    buttonText: '#111827',
  },
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48,
} as const;

export const radius = {
  small: 8,
  input: 10,
  card: 16,
  large: 20,
  pill: 999,
} as const;

