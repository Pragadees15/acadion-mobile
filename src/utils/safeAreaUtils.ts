import {Platform} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

/**
 * Utility functions for handling safe area spacing consistently across the app
 */

export const useSafeAreaSpacing = () => {
  const insets = useSafeAreaInsets();
  
  return {
    // Top spacing - accounts for status bar with minimal padding
    // With edge-to-edge display, we need less padding since status bar is transparent
    topSpacing: Platform.OS === 'android' ? Math.max(insets.top - 12, 2) : 4,
    
    // Bottom spacing - accounts for navigation bar/home indicator
    bottomSpacing: Platform.OS === 'android' ? Math.max(insets.bottom, 16) : insets.bottom,
    
    // Left/Right spacing - accounts for notches and rounded corners
    horizontalSpacing: Math.max(insets.left, insets.right, 16),
    
    // All insets for custom usage
    insets,
  };
};

/**
 * Get safe area styles for common use cases
 */
export const getSafeAreaStyles = (insets: any) => ({
  // For headers that need status bar spacing
  header: {
    paddingTop: Platform.OS === 'android' ? Math.max(insets.top - 12, 2) : 4,
    paddingBottom: 8,
  },
  
  // For content that needs bottom spacing
  content: {
    paddingBottom: Platform.OS === 'android' ? Math.max(insets.bottom, 16) : insets.bottom,
  },
  
  // For full screen content
  fullScreen: {
    paddingTop: insets.top,
    paddingBottom: insets.bottom,
    paddingLeft: insets.left,
    paddingRight: insets.right,
  },
  
  // For drawer content
  drawer: {
    paddingTop: Math.max(insets.top, 60),
    paddingBottom: Math.max(insets.bottom, 40),
  },
});

/**
 * Safe area edges configuration for different components
 */
export const SAFE_AREA_EDGES = {
  // For main content screens
  content: ['top', 'left', 'right'] as const,
  
  // For full screen modals
  fullScreen: ['top', 'bottom', 'left', 'right'] as const,
  
  // For headers only
  header: ['top', 'left', 'right'] as const,
  
  // For bottom sheets
  bottomSheet: ['bottom', 'left', 'right'] as const,
} as const;
