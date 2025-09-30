/**
 * Design System Constants
 * Centralizes colors, spacing, typography, and other design tokens
 * to ensure consistency across the application
 */

// Color Palette
export const colors = {
  // Primary Colors
  primary: '#60A5FA',      // Blue - used for primary actions and highlights
  secondary: '#A78BFA',    // Purple - used for secondary elements
  
  // Status Colors
  success: '#22C55E',      // Green - success states, positive trends
  warning: '#F59E0B',      // Amber - warnings, optional items
  error: '#F87171',        // Red - errors, declining trends
  info: '#60A5FA',         // Blue - informational states
  
  // Semantic Colors
  improving: '#34D399',    // Emerald - improving/increasing trends
  declining: '#F87171',    // Red - declining/decreasing trends
  neutral: '#8B5CF6',      // Violet - neutral/unchanged states
  
  // Background Colors
  surface: {
    primary: 'rgba(255, 255, 255, 0.05)',
    secondary: 'rgba(255, 255, 255, 0.03)',
    elevated: 'rgba(255, 255, 255, 0.08)',
    dark: 'rgba(0, 0, 0, 0.8)',
  },
  
  // Border Colors
  border: {
    light: 'rgba(255, 255, 255, 0.05)',
    medium: 'rgba(255, 255, 255, 0.1)',
    strong: 'rgba(255, 255, 255, 0.15)',
  },
  
  // Text Colors
  text: {
    primary: 'rgba(255, 255, 255, 0.95)',
    secondary: 'rgba(255, 255, 255, 0.9)',
    tertiary: 'rgba(255, 255, 255, 0.7)',
    muted: 'rgba(255, 255, 255, 0.6)',
  },
};

// Color variants with opacity
export const colorVariants = {
  primary: {
    solid: colors.primary,
    background: 'rgba(96, 165, 250, 0.08)',
    backgroundStrong: 'rgba(96, 165, 250, 0.15)',
    backgroundSurface: 'rgba(96, 165, 250, 0.2)',
    border: 'rgba(96, 165, 250, 0.2)',
    borderStrong: 'rgba(96, 165, 250, 0.3)',
    borderActive: 'rgba(96, 165, 250, 0.4)',
  },
  success: {
    solid: colors.success,
    background: 'rgba(34, 197, 94, 0.08)',
    backgroundStrong: 'rgba(34, 197, 94, 0.15)',
    backgroundSurface: 'rgba(34, 197, 94, 0.2)',
    border: 'rgba(34, 197, 94, 0.2)',
    borderStrong: 'rgba(34, 197, 94, 0.3)',
    borderActive: 'rgba(34, 197, 94, 0.4)',
  },
  error: {
    solid: colors.error,
    background: 'rgba(248, 113, 113, 0.08)',
    backgroundStrong: 'rgba(248, 113, 113, 0.15)',
    backgroundSurface: 'rgba(248, 113, 113, 0.2)',
    border: 'rgba(248, 113, 113, 0.2)',
    borderStrong: 'rgba(248, 113, 113, 0.3)',
    borderActive: 'rgba(248, 113, 113, 0.4)',
  },
  warning: {
    solid: colors.warning,
    background: 'rgba(245, 158, 11, 0.08)',
    backgroundStrong: 'rgba(245, 158, 11, 0.15)',
    backgroundSurface: 'rgba(245, 158, 11, 0.2)',
    border: 'rgba(245, 158, 11, 0.2)',
    borderStrong: 'rgba(245, 158, 11, 0.3)',
    borderActive: 'rgba(245, 158, 11, 0.4)',
  },
  neutral: {
    solid: colors.neutral,
    background: 'rgba(139, 92, 246, 0.08)',
    backgroundStrong: 'rgba(139, 92, 246, 0.15)',
    backgroundSurface: 'rgba(139, 92, 246, 0.2)',
    border: 'rgba(139, 92, 246, 0.2)',
    borderStrong: 'rgba(139, 92, 246, 0.3)',
    borderActive: 'rgba(139, 92, 246, 0.4)',
  },
};

// Spacing System
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// Border Radius
export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

// Typography
export const typography = {
  fontSize: {
    xs: 10,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 18,
    xxl: 20,
    xxxl: 24,
    display: 28,
  },
  fontWeight: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
    black: '900' as const,
  },
};

// Shadow System
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
};

// Common Style Patterns
export const stylePatterns = {
  // Glass card styles
  glassCard: {
    backgroundColor: colors.surface.primary,
    borderWidth: 1,
    borderColor: colors.border.medium,
    borderRadius: borderRadius.md,
  },
  
  // Icon container styles
  iconContainer: {
    sm: {
      width: 32,
      height: 32,
      borderRadius: borderRadius.sm,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      padding: spacing.sm,
    },
    md: {
      width: 48,
      height: 48,
      borderRadius: borderRadius.md,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      padding: spacing.md,
    },
    lg: {
      width: 64,
      height: 64,
      borderRadius: borderRadius.lg,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      padding: spacing.lg,
    },
  },
  
  // Badge/chip styles
  badge: {
    borderRadius: borderRadius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
  },
  
  // Status indicator styles
  statusIndicator: {
    width: 6,
    height: 6,
    borderRadius: borderRadius.pill,
  },
};

// Animation Durations
export const animations = {
  fast: 150,
  normal: 250,
  slow: 350,
};

// Breakpoints (for responsive design)
export const breakpoints = {
  sm: 480,
  md: 768,
  lg: 1024,
  xl: 1280,
};

// Helper functions
export const getColorVariant = (color: keyof typeof colorVariants, variant: keyof typeof colorVariants.primary) => {
  return colorVariants[color]?.[variant] || colorVariants.primary[variant];
};

export const getSpacing = (...values: (keyof typeof spacing)[]) => {
  return values.map(value => spacing[value]);
};

export const createIconContainerStyle = (
  size: keyof typeof stylePatterns.iconContainer,
  colorType: keyof typeof colorVariants
) => ({
  ...stylePatterns.iconContainer[size],
  backgroundColor: colorVariants[colorType].backgroundSurface,
  borderWidth: 1,
  borderColor: colorVariants[colorType].borderStrong,
});

export const createBadgeStyle = (colorType: keyof typeof colorVariants) => ({
  ...stylePatterns.badge,
  backgroundColor: colorVariants[colorType].background,
  borderColor: colorVariants[colorType].borderStrong,
});