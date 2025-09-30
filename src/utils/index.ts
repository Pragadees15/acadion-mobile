/**
 * Unified Utilities Index
 * Central export point for all standardized utilities
 */

// Error Handling
export {
  ErrorType,
  ApiError,
  NetworkError,
  createAppError,
  categorizeError,
  getErrorMessage,
  logError,
  getRecoveryAction,
  // Backward compatibility
  ErrorType as AttendanceErrorType,
  createAppError as createAttendanceError,
} from './errorHandling';
export type { AppError, AttendanceError } from './errorHandling';

// Network Utilities
export {
  useNetworkState,
  useIsOffline,
  checkNetworkConnectivity,
  withNetworkCheck,
  isNetworkAvailable,
  getNetworkType,
  createNetworkError,
  // Backward compatibility
  useIsOffline as useOffline,
} from './networkUtils';
export type { NetworkState } from './networkUtils';

// Refresh Utilities
export {
  useRefresh,
  usePullToRefresh,
  useManualRefresh,
  useAutoRefresh,
  useRefreshOnFocus,
  getTimeSinceLastRefresh,
  shouldAutoRefresh,
  // Screen-specific refresh hooks
  useScreenRefresh,
  useProfileRefresh,
  useDashboardRefresh,
  useMarksRefresh,
  useCalendarRefresh,
  useAttendanceRefresh,
  useCoursesRefresh,
  useTimetableRefresh,
} from './refreshUtils';
export type {
  RefreshState,
  RefreshOptions,
  UseRefreshResult,
} from './refreshUtils';

// Cache Management
export {
  CacheManager,
  cacheManager,
  CACHE_CONFIGS,
  getCacheConfig,
  getCachedData,
  clearCachedData,
  clearAllCachedData,
} from './cacheUtils';
export type { CacheConfig } from './cacheUtils';

// Validation Utilities
export {
  ValidationType,
  ValidationRules,
  CommonSchemas,
  validateField,
  validateFields,
  validateForm,
  useFormValidation,
  createValidationError,
} from './validationUtils';
export type {
  ValidationResult,
  FieldValidation,
  ValidationRule,
  FormValidationState,
  ValidationSchema,
} from './validationUtils';

// Loading State Utilities
export {
  LoadingType,
  useLoadingState,
  useMultipleLoadingStates,
  useAsyncOperation,
  useQueryLoadingState,
  getLoadingMessage,
  shouldShowSpinner,
  shouldShowRefreshIndicator,
  shouldShowProgressBar,
  LoadingConfigs,
} from './loadingUtils';
export type {
  LoadingState,
  LoadingOptions,
} from './loadingUtils';

// Storage Keys
export {
  STORAGE_KEYS,
  LEGACY_STORAGE_KEYS,
} from './storageKeys';

// Safe Area Utilities
export {
  useSafeAreaSpacing,
  getSafeAreaStyles,
  SAFE_AREA_EDGES,
} from './safeAreaUtils';

// Initials Utilities
export {
  getInitials,
  getInitialsWithMaxLength,
  getAvatarInitials,
} from './initialsUtils';