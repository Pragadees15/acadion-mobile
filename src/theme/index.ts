import {MD3DarkTheme, MD3LightTheme, MD3Theme} from 'react-native-paper';
import {DarkTheme as NavDarkTheme, DefaultTheme as NavLightTheme, Theme as NavigationTheme} from '@react-navigation/native';

export type AppTheme = MD3Theme;

export const lightTheme: AppTheme = {
  ...MD3LightTheme,
  roundness: 10,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#4E8DF5',
    secondary: '#7F56D9',
    background: '#F7F7FB',
    surface: '#FFFFFF',
  },
};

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
  const base = paperTheme.dark ? NavDarkTheme : NavLightTheme;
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


