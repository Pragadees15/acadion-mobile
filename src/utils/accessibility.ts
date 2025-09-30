import React from 'react';
import {AccessibilityInfo, Platform} from 'react-native';

/**
 * Accessibility utilities for better app inclusivity
 */

// Screen reader detection
export const useScreenReader = () => {
  const [isScreenReaderEnabled, setIsScreenReaderEnabled] = React.useState(false);

  React.useEffect(() => {
    const checkScreenReader = async () => {
      try {
        const enabled = await AccessibilityInfo.isScreenReaderEnabled();
        setIsScreenReaderEnabled(enabled);
      } catch (error) {
        console.warn('Failed to check screen reader status:', error);
      }
    };

    checkScreenReader();

    const subscription = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      setIsScreenReaderEnabled
    );

    return () => subscription?.remove();
  }, []);

  return isScreenReaderEnabled;
};

// Accessibility announcements
export const announceForAccessibility = (message: string) => {
  if (Platform.OS === 'ios') {
    AccessibilityInfo.announceForAccessibility(message);
  } else {
    // Android
    AccessibilityInfo.announceForAccessibilityWithOptions(message, {
      queue: false,
    });
  }
};

// Enhanced accessibility props generator
export const createAccessibilityProps = (options: {
  label?: string;
  hint?: string;
  role?: 'button' | 'link' | 'text' | 'image' | 'header' | 'summary' | 'none';
  state?: 'disabled' | 'selected' | 'checked' | 'expanded' | 'busy';
  value?: string;
  live?: 'polite' | 'assertive' | 'off';
}) => {
  const props: any = {};

  if (options.label) {
    props.accessibilityLabel = options.label;
  }

  if (options.hint) {
    props.accessibilityHint = options.hint;
  }

  if (options.role) {
    props.accessibilityRole = options.role;

    // Add appropriate traits for iOS
    if (Platform.OS === 'ios') {
      switch (options.role) {
        case 'button':
          props.accessibilityTraits = 'button';
          break;
        case 'link':
          props.accessibilityTraits = 'link';
          break;
        case 'header':
          props.accessibilityTraits = 'header';
          break;
      }
    }
  }

  if (options.state) {
    switch (options.state) {
      case 'disabled':
        props.accessibilityState = { disabled: true };
        break;
      case 'selected':
        props.accessibilityState = { selected: true };
        break;
      case 'checked':
        props.accessibilityState = { checked: true };
        break;
      case 'expanded':
        props.accessibilityState = { expanded: true };
        break;
      case 'busy':
        props.accessibilityState = { busy: true };
        break;
    }
  }

  if (options.value) {
    props.accessibilityValue = { text: options.value };
  }

  if (options.live) {
    props.accessibilityLiveRegion = options.live;
  }

  return props;
};

// Common accessibility patterns
export const AccessibilityPatterns = {
  // Loading state
  loading: createAccessibilityProps({
    label: 'Loading',
    state: 'busy',
    live: 'polite',
  }),

  // Error state
  error: (message: string) => createAccessibilityProps({
    label: `Error: ${message}`,
    role: 'text',
    live: 'assertive',
  }),

  // Success state
  success: (message: string) => createAccessibilityProps({
    label: `Success: ${message}`,
    role: 'text',
    live: 'polite',
  }),

  // Navigation button
  navButton: (label: string, hint?: string) => createAccessibilityProps({
    label,
    hint: hint || `Navigates to ${label}`,
    role: 'button',
  }),

  // Form input
  formInput: (label: string, hint?: string, required?: boolean) => createAccessibilityProps({
    label: required ? `${label}, required` : label,
    hint: hint || `Enter ${label.toLowerCase()}`,
    role: 'text',
  }),

  // Toggle switch
  toggle: (label: string, isOn: boolean) => createAccessibilityProps({
    label,
    hint: `${isOn ? 'Enabled' : 'Disabled'}. Double tap to toggle`,
    role: 'button',
    state: isOn ? 'checked' : undefined,
  }),

  // Progress indicator
  progress: (current: number, total: number) => createAccessibilityProps({
    label: `Progress ${current} of ${total}`,
    value: `${Math.round((current / total) * 100)}%`,
    live: 'polite',
  }),

  // Card/item
  card: (title: string, subtitle?: string) => createAccessibilityProps({
    label: subtitle ? `${title}, ${subtitle}` : title,
    role: 'button',
    hint: 'Double tap to open',
  }),

  // Header
  header: (title: string, level: number = 1) => createAccessibilityProps({
    label: title,
    role: 'header',
    value: `heading level ${level}`,
  }),
};

// Focus management
export const FocusManager = {
  // Set focus to element after delay
  setFocus: (ref: React.RefObject<any>, delay: number = 100) => {
    setTimeout(() => {
      if (ref.current) {
        AccessibilityInfo.setAccessibilityFocus(ref.current);
      }
    }, delay);
  },

  // Announce and focus
  announceAndFocus: (message: string, ref?: React.RefObject<any>) => {
    announceForAccessibility(message);
    if (ref) {
      FocusManager.setFocus(ref, 500);
    }
  },
};

// Color contrast utilities
export const ColorContrast = {
  // Calculate relative luminance
  getLuminance: (hex: string): number => {
    const rgb = ColorContrast.hexToRgb(hex);
    if (!rgb) return 0;

    const rsRGB = rgb.r / 255;
    const gsRGB = rgb.g / 255;
    const bsRGB = rgb.b / 255;

    const r = rsRGB <= 0.03928 ? rsRGB / 12.92 : Math.pow((rsRGB + 0.055) / 1.055, 2.4);
    const g = gsRGB <= 0.03928 ? gsRGB / 12.92 : Math.pow((gsRGB + 0.055) / 1.055, 2.4);
    const b = bsRGB <= 0.03928 ? bsRGB / 12.92 : Math.pow((bsRGB + 0.055) / 1.055, 2.4);

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  },

  // Convert hex to RGB
  hexToRgb: (hex: string): {r: number; g: number; b: number} | null => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16),
    } : null;
  },

  // Calculate contrast ratio
  getContrastRatio: (color1: string, color2: string): number => {
    const l1 = ColorContrast.getLuminance(color1);
    const l2 = ColorContrast.getLuminance(color2);

    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);

    return (lighter + 0.05) / (darker + 0.05);
  },

  // Check if contrast meets WCAG standards
  meetsWCAG: (color1: string, color2: string, level: 'AA' | 'AAA' = 'AA'): boolean => {
    const ratio = ColorContrast.getContrastRatio(color1, color2);
    return level === 'AA' ? ratio >= 4.5 : ratio >= 7;
  },
};

// Text scaling support
export const TextScaling = {
  // Get scaled font size
  getScaledFontSize: (baseFontSize: number, maxScale: number = 1.3): number => {
    // This would ideally use AccessibilityInfo.getMultiplier() but it's not available
    // For now, we'll use a reasonable default
    return Math.min(baseFontSize * 1.2, baseFontSize * maxScale);
  },

  // Check if large text is enabled
  isLargeTextEnabled: async (): Promise<boolean> => {
    // This is a placeholder - actual implementation would depend on platform APIs
    return false;
  },
};

// Gesture accessibility
export const GestureAccessibility = {
  // Make gesture accessible with alternative actions
  makeAccessible: (gesture: any, alternativeAction: () => void, description: string) => ({
    ...gesture,
    accessible: true,
    accessibilityRole: 'button',
    accessibilityLabel: description,
    onAccessibilityTap: alternativeAction,
  }),
};

// Development tools for accessibility testing
export const A11yDevTools = {
  // Log accessibility tree (development only)
  logAccessibilityTree: (component: any) => {
    if (__DEV__) {
      console.log('Accessibility Tree:', component);
    }
  },

  // Validate accessibility props
  validateProps: (props: any) => {
    if (__DEV__) {
      const warnings: string[] = [];

      if (props.accessibilityRole === 'button' && !props.accessibilityLabel) {
        warnings.push('Button missing accessibilityLabel');
      }

      if (props.onPress && !props.accessibilityRole) {
        warnings.push('Pressable element missing accessibilityRole');
      }

      if (warnings.length > 0) {
        console.warn('Accessibility warnings:', warnings);
      }
    }
  },
};


