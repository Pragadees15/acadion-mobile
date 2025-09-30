/**
 * Unified Error Handling System
 * Consolidates all error handling approaches across the application
 */

// Base error types
export enum ErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  API_ERROR = 'API_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  STORAGE_ERROR = 'STORAGE_ERROR',
  PARSE_ERROR = 'PARSE_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  SYNC_ERROR = 'SYNC_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

// Unified error interface
export interface AppError {
  type: ErrorType;
  message: string;
  originalError?: Error;
  timestamp: number;
  context?: string;
  statusCode?: number;
  retryable?: boolean;
}

// Error factory function
export function createAppError(
  type: ErrorType,
  message: string,
  originalError?: Error,
  context?: string,
  statusCode?: number,
  retryable: boolean = false
): AppError {
  return {
    type,
    message,
    originalError,
    timestamp: Date.now(),
    context,
    statusCode,
    retryable,
  };
}

// Legacy error classes for backward compatibility
export class ApiError extends Error {
  public statusCode?: number;
  public retryable: boolean;

  constructor(message: string, statusCode?: number, retryable: boolean = false) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.retryable = retryable;
  }

  toAppError(context?: string): AppError {
    return createAppError(
      this.statusCode === 401 ? ErrorType.AUTHENTICATION_ERROR : ErrorType.API_ERROR,
      this.message,
      this,
      context,
      this.statusCode,
      this.retryable
    );
  }
}

export class NetworkError extends Error {
  constructor(message: string = 'Network connection failed') {
    super(message);
    this.name = 'NetworkError';
  }

  toAppError(context?: string): AppError {
    return createAppError(
      ErrorType.NETWORK_ERROR,
      this.message,
      this,
      context,
      undefined,
      true // Network errors are typically retryable
    );
  }
}

// Error categorization utility
export function categorizeError(error: unknown, context?: string): AppError {
  if (error instanceof ApiError) {
    return error.toAppError(context);
  }
  
  if (error instanceof NetworkError) {
    return error.toAppError(context);
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    
    // Network-related errors
    if (message.includes('network') || message.includes('connection') || 
        message.includes('internet') || message.includes('timeout')) {
      return createAppError(ErrorType.NETWORK_ERROR, error.message, error, context, undefined, true);
    }
    
    // Authentication errors
    if (message.includes('credentials') || message.includes('unauthorized') || 
        message.includes('authentication') || message.includes('401')) {
      return createAppError(ErrorType.AUTHENTICATION_ERROR, error.message, error, context, 401, false);
    }
    
    // Storage errors
    if (message.includes('storage') || message.includes('asyncstorage') || 
        message.includes('cache')) {
      return createAppError(ErrorType.STORAGE_ERROR, error.message, error, context, undefined, true);
    }
    
    // Parse errors
    if (message.includes('json') || message.includes('parse') || 
        message.includes('unexpected token')) {
      return createAppError(ErrorType.PARSE_ERROR, error.message, error, context, undefined, false);
    }
    
    // API errors
    if (message.includes('api') || message.includes('server') || 
        message.includes('http')) {
      return createAppError(ErrorType.API_ERROR, error.message, error, context, undefined, true);
    }
  }
  
  // Fallback for unknown errors
  return createAppError(
    ErrorType.UNKNOWN_ERROR,
    error instanceof Error ? error.message : String(error),
    error instanceof Error ? error : undefined,
    context,
    undefined,
    false
  );
}

// User-friendly error messages
export function getErrorMessage(error: AppError): string {
  switch (error.type) {
    case ErrorType.NETWORK_ERROR:
      return 'Unable to connect to the server. Please check your internet connection.';
    case ErrorType.AUTHENTICATION_ERROR:
      return 'Authentication failed. Please log in again.';
    case ErrorType.API_ERROR:
      return error.statusCode === 500 
        ? 'Server error. Please try again later.'
        : error.message || 'An error occurred while communicating with the server.';
    case ErrorType.STORAGE_ERROR:
      return 'Storage error. Please restart the app.';
    case ErrorType.PARSE_ERROR:
      return 'Data format error. Please try refreshing.';
    case ErrorType.VALIDATION_ERROR:
      return error.message || 'Please check your input and try again.';
    case ErrorType.SYNC_ERROR:
      return 'Synchronization failed. Please try again.';
    default:
      return error.message || 'An unexpected error occurred. Please try again.';
  }
}

// Error logging utility
export function logError(error: AppError, additionalContext?: Record<string, any>): void {
  const logData = {
    type: error.type,
    message: error.message,
    timestamp: new Date(error.timestamp).toISOString(),
    context: error.context,
    statusCode: error.statusCode,
    retryable: error.retryable,
    originalError: error.originalError?.stack,
    ...additionalContext,
  };
  
  console.error('[AppError]', logData);
}

// Error recovery suggestions
export function getRecoveryAction(error: AppError): string | null {
  switch (error.type) {
    case ErrorType.NETWORK_ERROR:
      return 'retry';
    case ErrorType.AUTHENTICATION_ERROR:
      return 'login';
    case ErrorType.STORAGE_ERROR:
      return 'restart';
    case ErrorType.API_ERROR:
      return error.retryable ? 'retry' : null;
    default:
      return error.retryable ? 'retry' : null;
  }
}

// Backward compatibility exports
export { ErrorType as AttendanceErrorType };
export type { AppError as AttendanceError };
export { createAppError as createAttendanceError };