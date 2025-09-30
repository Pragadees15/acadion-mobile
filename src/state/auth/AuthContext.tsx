import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CookieManager from '@react-native-cookies/cookies';
import {verifyUser, verifyPassword, logoutUser} from 'srm-academia-api';
import {AcademiaApi} from '@api/client';
import {configureBackgroundNotifications, teardownBackgroundNotifications, forceRescheduleToday} from '../../bg/notifications';
import {queryClient} from '../query/QueryProvider';
import {STORAGE_KEYS, LEGACY_STORAGE_KEYS} from '../../utils/storageKeys';
import {
  useNetworkState,
  createAppError,
  ErrorType,
  logError,
  categorizeError,
  getErrorMessage,
} from '../../utils';

type AuthContextValue = {
  isAuthenticated: boolean;
  cookies: string | null;
  login: (username: string, password: string) => Promise<{ok: boolean; message?: string}>;
  logout: () => Promise<void>;
  isLoading: boolean;
  isRestoring: boolean;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Using centralized storage keys from storageKeys.ts

// Helper function to safely clear storage only when online
const safeClearAuthStorage = async (networkState: any): Promise<boolean> => {
  try {
    console.log('[Auth] safeClearAuthStorage called - checking network state...');
    console.log(`[Auth] Network state: connected=${networkState.isConnected}, reachable=${networkState.isInternetReachable}`);
    
    // Only clear storage if we have a reliable network connection
    if (networkState.isConnected && networkState.isInternetReachable !== false) {
      console.log('[Auth] ⚠️  CLEARING AUTH STORAGE due to authentication error');
      console.log('[Auth] ⚠️  This should ONLY happen when online and session is truly invalid');
      await AsyncStorage.removeItem(STORAGE_KEYS.cookies);
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter(k => k.startsWith('cache:'));
      if (cacheKeys.length) await AsyncStorage.multiRemove(cacheKeys);
      return true;
    } else {
      console.log('[Auth] ✅ Skipping storage clear - offline or poor connection (GOOD!)');
      return false;
    }
  } catch (error) {
    const appError = categorizeError(error, 'safeClearAuthStorage');
    logError(appError);
    console.log('[Auth] Error checking network state, defaulting to NOT clear storage (SAFE):', error);
    return false;
  }
};

export function AuthProvider({children}: {children: React.ReactNode}): React.JSX.Element {
  const [cookies, setCookies] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(true);
  const networkState = useNetworkState();

  // Enhanced setCookies with debug logging
  const setCookiesWithLogging = useCallback((newCookies: string | null) => {
    setCookies(prevCookies => {
      console.log('[Auth] Authentication state change:', {
        from: prevCookies ? 'authenticated' : 'unauthenticated',
        to: newCookies ? 'authenticated' : 'unauthenticated',
        timestamp: new Date().toISOString(),
      });
      return newCookies;
    });
  }, []);

  useEffect(() => {
    (async () => {
      const startTime = Date.now();
      const MIN_SPLASH_DURATION = 2000; // Minimum 2 seconds splash screen
      
      try {
        console.log('[Auth] Starting authentication restoration process...');
        
        // Add a small delay to ensure all other components are loaded
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const stored = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
        console.log(`[Auth] AsyncStorage check complete. Found stored cookie: ${stored ? 'YES' : 'NO'}`);
        
        if (stored) {
          console.log('[Auth] Restoring authentication from storage');
          console.log(`[Auth] Cookie preview: ${stored.substring(0, 50)}...`);
          
          // Immediately trust stored cookies so UI can render without blocking
          setCookiesWithLogging(stored);
          
          // Verify in background but do NOT clear cookies here.
          // If the session is invalid, foreground screens will surface errors and user can re-login.
          (async () => {
            try {
              console.log('[Auth] Starting background verification...');
              await AcademiaApi.getUserInfo(stored);
              console.log('[Auth] Background verification successful');
            } catch (error) {
              console.log('[Auth] Background verification failed:', error);
              console.log('[Auth] Error details:', {
                message: error instanceof Error ? error.message : String(error),
                isNetworkError: error instanceof Error && error.message.includes('Network'),
                isApiError: error instanceof Error && error.message.includes('API'),
              });
              // Do not clear cookies on background verification failure
              // This prevents logout when offline or during network issues
            }
          })();
        } else {
          console.log('[Auth] No stored authentication found');
          
          // Double check with getAllKeys to see what's in storage
          const allKeys = await AsyncStorage.getAllKeys();
          console.log('[Auth] All AsyncStorage keys:', allKeys.filter(k => k.includes('cookie') || k.includes('auth')));
        }

        // FCM initialization removed - using background notifications only

      } catch (error) {
        console.log('[Auth] Error during authentication restoration:', error);
      }
      finally {
        // Ensure minimum splash screen duration
        const elapsedTime = Date.now() - startTime;
        const remainingTime = Math.max(0, MIN_SPLASH_DURATION - elapsedTime);
        
        if (remainingTime > 0) {
          console.log(`[Auth] Waiting ${remainingTime}ms to ensure minimum splash screen duration...`);
          await new Promise(resolve => setTimeout(resolve, remainingTime));
        }
        
        console.log('[Auth] Authentication restoration process complete. Setting isRestoring to false.');
        setIsRestoring(false);
      }
    })();
  }, [setCookiesWithLogging]);

  // Start/stop background notifications based on authentication state
  useEffect(() => {
    (async () => {
      try {
        if (cookies) {
          // Authenticated: configure background notifications then reschedule
          await configureBackgroundNotifications();
          await forceRescheduleToday();
        } else {
          // Unauthenticated: ensure everything is torn down
          await teardownBackgroundNotifications();
        }
      } catch (error) {
        console.warn('[Auth] Notification configure/teardown failed:', error);
      }
    })();
  }, [cookies]);

  // Prefetch commonly used queries once authenticated so screens open from cache
  useEffect(() => {
    if (!cookies) return;
    (async () => {
      try {
        await Promise.all([
          // Calendar prefetch (so Calendar screen can scroll to today immediately)
          queryClient.prefetchQuery({
            queryKey: ['calendar', cookies, false],
            queryFn: async () => {
              const data = await AcademiaApi.getCalendar(cookies);
              return (data as any).calendar;
            },
            staleTime: 1000 * 60 * 60 * 24,
          }),
        ]);
      } catch {}
    })();
  }, [cookies]);

  const login = useCallback(async (username: string, password: string) => {
    setIsLoading(true);
    console.log('[Auth] Starting login process');

    // Check network connectivity first
    if (networkState.isOffline) {
      console.log('[Auth] Login failed - no network connection');
      const error = createAppError(
        ErrorType.NETWORK_ERROR,
        'No internet connection available',
        undefined,
        'AuthContext.login'
      );
      logError(error);
      return {ok: false, message: getErrorMessage(error)};
    }

    const toFriendlyMessage = (error: unknown): string => {
      const appError = categorizeError(error, 'AuthContext.login');
      logError(appError);
      return getErrorMessage(appError);
    };

    const didReceiveUnexpected = (errorOrReason: unknown): boolean => {
      const raw = errorOrReason instanceof Error ? errorOrReason.message : String(errorOrReason ?? '');
      return /JSON Parse error|Unexpected token|Unexpected character|<\/?html|DOCTYPE/i.test(raw);
    };

    const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

    try {
      // Ensure no stale native cookies affect the handshake flow
      try { await CookieManager.clearAll(true); } catch {}
      // Step 1: verify user (retry once on unexpected response)
      let userRes;
      try {
        userRes = await verifyUser(username.trim());
      } catch (err) {
        // Retry once if server returned HTML/garbage
        if (didReceiveUnexpected(err)) {
          console.log('[Auth] Unexpected response during user verification, attempting retry');
          // Clear cache only if we're online
          const cleared = await safeClearAuthStorage(networkState);
          if (cleared) {
            await pause(600);
            try { userRes = await verifyUser(username.trim()); } catch (err2) {
              return {ok: false, message: toFriendlyMessage(err2)};
            }
          } else {
            // If we can't clear due to network issues, don't retry
            return {ok: false, message: 'Network connection issues detected. Please check your connection and try again.'};
          }
        } else {
          return {ok: false, message: toFriendlyMessage(err)};
        }
      }
      if (userRes?.error || !userRes?.data?.identifier || !userRes?.data?.digest) {
        // If the error looks like an unexpected response, retry once
        if (didReceiveUnexpected(userRes?.errorReason)) {
          console.log('[Auth] Unexpected response in user verification result, attempting retry');
          const cleared = await safeClearAuthStorage(networkState);
          if (cleared) {
            await pause(600);
            try { userRes = await verifyUser(username.trim()); } catch (err3) {
              return {ok: false, message: toFriendlyMessage(err3)};
            }
          } else {
            return {ok: false, message: 'Network connection issues detected. Please check your connection and try again.'};
          }
        }
      }
      if (userRes?.error || !userRes?.data?.identifier || !userRes?.data?.digest) {
        return {ok: false, message: userRes?.errorReason ? toFriendlyMessage(userRes.errorReason) : userRes?.data?.message ?? 'Verification failed'};
      }

      const {identifier, digest} = userRes.data;

      // Step 2: verify password (retry once on unexpected response)
      let passRes;
      const escapedPassword = JSON.stringify(password).slice(1, -1);
      try {
        passRes = await verifyPassword({identifier, digest, password: escapedPassword});
      } catch (err) {
        if (didReceiveUnexpected(err)) {
          console.log('[Auth] Unexpected response during password verification, attempting retry');
          const cleared = await safeClearAuthStorage(networkState);
          if (cleared) {
            await pause(600);
            try { passRes = await verifyPassword({identifier, digest, password: escapedPassword}); } catch (err2) {
              return {ok: false, message: toFriendlyMessage(err2)};
            }
          } else {
            return {ok: false, message: 'Network connection issues detected. Please check your connection and try again.'};
          }
        } else {
          return {ok: false, message: toFriendlyMessage(err)};
        }
      }
      // If captcha is required, surface a clear message
      if (!passRes?.isAuthenticated && passRes?.data?.captcha?.required) {
        return {ok: false, message: 'Captcha required by server. Please sign in once via the Academia website/app to clear the captcha, then return here and try again.'};
      }
      if (passRes?.error || !passRes?.isAuthenticated || !passRes?.data?.cookies) {
        if (didReceiveUnexpected(passRes?.errorReason)) {
          console.log('[Auth] Unexpected response in password verification result, attempting retry');
          const cleared = await safeClearAuthStorage(networkState);
          if (cleared) {
            await pause(600);
            try { passRes = await verifyPassword({identifier, digest, password: escapedPassword}); } catch (err3) {
              return {ok: false, message: toFriendlyMessage(err3)};
            }
          } else {
            return {ok: false, message: 'Network connection issues detected. Please check your connection and try again.'};
          }
        }
      }
      if (passRes?.error || !passRes?.isAuthenticated || !passRes?.data?.cookies) {
        return {ok: false, message: passRes?.errorReason ? toFriendlyMessage(passRes.errorReason) : passRes?.data?.message ?? 'Authentication failed'};
      }

      const cookie = passRes.data.cookies;
      console.log('[Auth] Login successful, saving authentication');
      setCookiesWithLogging(cookie);
      await AsyncStorage.setItem(STORAGE_KEYS.cookies, cookie);
      try { queryClient.clear(); } catch {}
      // Reset notification/snapshot state for a clean baseline on new login
      try {
        await AsyncStorage.multiRemove([
          LEGACY_STORAGE_KEYS.attendanceSnapshotLegacy,
          LEGACY_STORAGE_KEYS.attendanceSnapshotV2Legacy,
          LEGACY_STORAGE_KEYS.attendanceScreenV1,
        ]);
        await AsyncStorage.setItem(STORAGE_KEYS.lastLoginAt, String(Date.now()));
      } catch {}
      return {ok: true};
    } catch (e) {
      return {ok: false, message: toFriendlyMessage(e)};
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    const prevCookies = cookies;
    console.log('[Auth] Manual logout initiated');
    // Clear local auth state immediately to avoid races with in-flight requests
    setCookiesWithLogging(null);
    try {
      try { queryClient.clear(); } catch {}
      // Clear all persisted data for a true sign-out
      try { await AsyncStorage.clear(); } catch {}
      try {
        // Also clear react-query cache persisted storage to avoid showing previous user's data
        // Note: our QueryProvider uses key 'rq-cache'
        await AsyncStorage.removeItem(STORAGE_KEYS.queryCache);
      } catch {}
      try { await CookieManager.clearAll(true); } catch {}
      // Fire-and-forget server-side logout with previous cookies
      if (prevCookies) {
        try {
          console.log('[Auth] Attempting server-side logout');
          await logoutUser(prevCookies);
          console.log('[Auth] Server-side logout completed');
        } catch (error) {
          console.log('[Auth] Server-side logout failed:', error);
        }
      }
    } catch (error) {
      console.log('[Auth] Error during logout cleanup:', error);
    }
    // After logout, make sure background notifications are torn down
    try { await teardownBackgroundNotifications(); } catch {}
  }, [cookies, setCookiesWithLogging]);

  const value = useMemo<AuthContextValue>(() => ({
    isAuthenticated: Boolean(cookies),
    cookies,
    login,
    logout,
    isLoading,
    isRestoring,
  }), [cookies, login, logout, isLoading, isRestoring]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}


