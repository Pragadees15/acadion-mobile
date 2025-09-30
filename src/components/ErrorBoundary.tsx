import React, {ErrorInfo, ReactNode} from 'react';
import {View, ScrollView} from 'react-native';
import {Button, Text, useTheme, Surface} from 'react-native-paper';
import {AlertTriangle, RefreshCw} from 'lucide-react-native';
import DecorBackground from './DecorBackground';
import {categorizeError, logError, getErrorMessage} from '@utils/errorHandling';

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, retry: () => void) => ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, error};
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({errorInfo});
    this.props.onError?.(error, errorInfo);

    // Use centralized error handling
    const appError = categorizeError(error, 'ErrorBoundary');
    logError(appError, {
      componentStack: errorInfo.componentStack,
    });
  }

  retry = () => {
    this.setState({hasError: false, error: undefined, errorInfo: undefined});
  };

  render() {
    if (this.state.hasError && this.state.error) {
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.retry);
      }

      return <DefaultErrorFallback error={this.state.error} retry={this.retry} />;
    }

    return this.props.children;
  }
}

interface ErrorFallbackProps {
  error: Error;
  retry: () => void;
}

function DefaultErrorFallback({error, retry}: ErrorFallbackProps) {
  const theme = useTheme();

  const isNetworkError = error.message?.includes('Network') ||
                        error.message?.includes('fetch') ||
                        error.message?.includes('connection');

  const isAuthError = error.message?.includes('Unauthorized') ||
                     error.message?.includes('Authentication') ||
                     error.message?.includes('session');

  const getErrorTitle = () => {
    if (isNetworkError) return 'Connection Problem';
    if (isAuthError) return 'Authentication Error';
    return 'Something went wrong';
  };

  const getErrorMessage = () => {
    if (isNetworkError) {
      return 'Please check your internet connection and try again.';
    }
    if (isAuthError) {
      return 'Your session has expired. Please log in again.';
    }
    return 'An unexpected error occurred. Please try again.';
  };

  const getErrorIcon = () => {
    const iconColor = theme.colors.error;
    const size = 48;

    if (isNetworkError) {
      return <RefreshCw size={size} color={iconColor} />;
    }
    return <AlertTriangle size={size} color={iconColor} />;
  };

  return (
    <DecorBackground>
      <ScrollView contentContainerStyle={{flex: 1}}>
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}>
          <Surface
            style={{
              borderRadius: 16,
              padding: 24,
              width: '100%',
              maxWidth: 400,
              alignItems: 'center',
              gap: 16,
            }}
            elevation={2}>
            {getErrorIcon()}

            <View style={{alignItems: 'center', gap: 8}}>
              <Text variant="headlineSmall" style={{color: theme.colors.error}}>
                {getErrorTitle()}
              </Text>
              <Text
                variant="bodyMedium"
                style={{
                  textAlign: 'center',
                  opacity: 0.8,
                  lineHeight: 22,
                }}>
                {getErrorMessage()}
              </Text>
            </View>

            <View style={{width: '100%', gap: 12, marginTop: 8}}>
              <Button
                mode="contained"
                onPress={retry}
                icon={() => <RefreshCw size={18} color="white" />}
                style={{borderRadius: 12}}>
                Try Again
              </Button>

              {__DEV__ && (
                <Surface
                  style={{
                    borderRadius: 8,
                    padding: 12,
                    backgroundColor: theme.colors.errorContainer,
                  }}
                  elevation={0}>
                  <Text
                    variant="bodySmall"
                    style={{
                      fontFamily: 'monospace',
                      color: theme.colors.onErrorContainer,
                      fontSize: 10,
                    }}>
                    {error.message}
                  </Text>
                </Surface>
              )}
            </View>
          </Surface>
        </View>
      </ScrollView>
    </DecorBackground>
  );
}

// Hook version for functional components
export function useErrorHandler() {
  const [error, setError] = React.useState<Error | null>(null);

  const handleError = React.useCallback((err: Error) => {
    setError(err);
    const appError = categorizeError(err, 'ErrorHandler');
    logError(appError);
  }, []);

  const clearError = React.useCallback(() => {
    setError(null);
  }, []);

  return {
    error,
    handleError,
    clearError,
    hasError: error !== null,
  };
}

// Higher-order component for adding error boundaries
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  fallback?: (error: Error, retry: () => void) => ReactNode
) {
  return function WrappedComponent(props: P) {
    return (
      <ErrorBoundary fallback={fallback}>
        <Component {...props} />
      </ErrorBoundary>
    );
  };
}
