import {MD3DarkTheme, MD3Theme} from 'react-native-paper';
import {DarkTheme as NavDarkTheme, Theme as NavigationTheme} from '@react-navigation/native';

// Export design system constants
export * from './designSystem';

export type AppTheme = MD3Theme;

export const darkTheme: AppTheme = {
  ...MD3DarkTheme,
  roundness: 10,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#87B4FF',
    secondary: '#BFA6FF',
    background: '#0F1116',
    surface: '#151823',
  },
};

export function getNavigationTheme(paperTheme: AppTheme): NavigationTheme {
  // Always use dark navigation theme to enforce a consistent dark-only UI
  const base = NavDarkTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: paperTheme.colors.primary,
      background: paperTheme.colors.background,
      card: paperTheme.colors.elevation.level2,
      text: paperTheme.colors.onSurface,
      border: paperTheme.colors.outlineVariant,
      notification: paperTheme.colors.error,
    },
  };
}


