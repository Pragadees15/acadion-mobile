import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from './storageKeys';

/**
 * Synchronization utilities to prevent duplicate notifications and race conditions
 */

const DEFAULT_DEDUPE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes (optimized for attendance changes)
const PROCESSING_LOCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes timeout for processing lock (increased for network operations)

export interface ProcessingLockInfo {
  timestamp: number;
  processId: string;
}

/**
 * Acquires a processing lock to prevent concurrent attendance checks
 * @param processId Unique identifier for this process
 * @param timeoutMs Maximum time to wait for lock acquisition (default: 60 seconds)
 * @returns true if lock acquired, false if another process is already running or timeout
 */
export async function acquireProcessingLock(processId: string, timeoutMs: number = PROCESSING_LOCK_TIMEOUT_MS): Promise<boolean> {
  try {
    const startTime = Date.now();
    const maxRetries = Math.max(1, Math.floor(timeoutMs / 1000)); // Retry every second
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const existingLockStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceProcessingLock);
      const now = Date.now();
      
      if (existingLockStr) {
        const existingLock: ProcessingLockInfo = JSON.parse(existingLockStr);
        
        // Check if lock is still valid (not expired)
        if (now - existingLock.timestamp < PROCESSING_LOCK_TIMEOUT_MS) {
          // Lock is held by another process
          if (existingLock.processId !== processId) {
            // Check if we've exceeded our timeout
            if (now - startTime >= timeoutMs) {
              console.log(`[NotificationSync] Lock acquisition timeout after ${timeoutMs}ms for ${processId}`);
              return false;
            }
            
            // Wait before retrying
            console.log(`[NotificationSync] Processing lock held by ${existingLock.processId}, waiting... (attempt ${attempt + 1}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, 1000));
            continue;
          }
          // Same process, allow re-entry
          console.log(`[NotificationSync] Re-acquiring lock for same process ${processId}`);
        }
      }
      
      // Try to acquire the lock
      const lockInfo: ProcessingLockInfo = {
        timestamp: now,
        processId
      };
      
      await AsyncStorage.setItem(STORAGE_KEYS.attendanceProcessingLock, JSON.stringify(lockInfo));
      
      // Verify we actually got the lock (race condition protection)
      await new Promise(resolve => setTimeout(resolve, 50));
      const verificationStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceProcessingLock);
      if (verificationStr) {
        const verification: ProcessingLockInfo = JSON.parse(verificationStr);
        if (verification.processId === processId) {
          console.log(`[NotificationSync] Processing lock acquired by ${processId}`);
          return true;
        }
      }
      
      // Failed to acquire, wait before retry
      if (attempt < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    
    console.log(`[NotificationSync] Failed to acquire lock after ${maxRetries} attempts for ${processId}`);
    return false;
  } catch (error) {
    console.error('[NotificationSync] Failed to acquire processing lock:', error);
    return false;
  }
}

/**
 * Releases the processing lock
 * @param processId Unique identifier for this process
 */
export async function releaseProcessingLock(processId: string): Promise<void> {
  try {
    const existingLockStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceProcessingLock);
    
    if (existingLockStr) {
      const existingLock: ProcessingLockInfo = JSON.parse(existingLockStr);
      
      // Only release if we own the lock
      if (existingLock.processId === processId) {
        await AsyncStorage.removeItem(STORAGE_KEYS.attendanceProcessingLock);
        console.log(`[NotificationSync] Processing lock released by ${processId}`);
      } else {
        console.warn(`[NotificationSync] Attempted to release lock owned by ${existingLock.processId} from ${processId}`);
      }
    }
  } catch (error) {
    console.error('[NotificationSync] Failed to release processing lock:', error);
  }
}

/**
 * Checks if enough time has passed since the last notification to avoid duplicates
 * @param changeKey Unique key identifying the specific change (e.g., courseCode::slot)
 * @param notificationDedupeWindow Optional override for dedupe window
 * @param contentHash Optional hash of notification content to detect identical notifications
 * @returns true if notification should be sent, false if within dedupe window or identical content
 */
export async function shouldSendNotification(
  changeKey: string,
  notificationDedupeWindow?: number,
  contentHash?: string
): Promise<boolean> {
  try {
    const dedupeWindowStr = await AsyncStorage.getItem(STORAGE_KEYS.notificationDedupeWindow);
    const dedupeWindowMs = notificationDedupeWindow || (dedupeWindowStr ? parseInt(dedupeWindowStr, 10) : DEFAULT_DEDUPE_WINDOW_MS);
    
    const timestampKey = `${STORAGE_KEYS.lastNotificationTimestamp}:${changeKey}`;
    const contentKey = `${STORAGE_KEYS.lastNotificationTimestamp}:${changeKey}:content`;
    
    const lastTimestampStr = await AsyncStorage.getItem(timestampKey);
    const lastContentHash = await AsyncStorage.getItem(contentKey);
    
    if (!lastTimestampStr) {
      console.log(`[NotificationSync] No previous notification for ${changeKey}, allowing`);
      return true;
    }
    
    const lastTimestamp = parseInt(lastTimestampStr, 10);
    const now = Date.now();
    const timeDiff = now - lastTimestamp;
    
    // Check for identical content within a shorter window (prevents immediate duplicates)
    if (contentHash && lastContentHash === contentHash) {
      if (timeDiff < 60000) { // 1 minute for identical content
        console.log(`[NotificationSync] Skipping identical notification content for ${changeKey} (${timeDiff}ms ago, content hash: ${contentHash})`);
        return false;
      } else if (timeDiff < dedupeWindowMs) {
        // Same content but within deduplication window - still skip
        console.log(`[NotificationSync] Skipping duplicate content for ${changeKey} within deduplication window (${timeDiff}ms ago, content hash: ${contentHash})`);
        return false;
      }
    }
    
    // Additional check: if no content hash but within a very short window, still skip
    // This prevents rapid-fire notifications from API polling issues
    if (timeDiff < 30000) { // 30 seconds minimum between any notifications for the same key
      console.log(`[NotificationSync] Skipping notification for ${changeKey} - too soon since last notification (${timeDiff}ms ago)`);
      return false;
    }
    
    if (timeDiff >= dedupeWindowMs) {
      console.log(`[NotificationSync] Sufficient time passed for ${changeKey} (${timeDiff}ms >= ${dedupeWindowMs}ms), allowing`);
      return true;
    }
    
    console.log(`[NotificationSync] Skipping duplicate notification for ${changeKey}, last sent ${timeDiff}ms ago (window: ${dedupeWindowMs}ms)`);
    return false;
  } catch (error) {
    console.error('[NotificationSync] Failed to check notification timing:', error);
    return true; // Default to allowing notification on error
  }
}

/**
 * Records that a notification was sent for a specific change
 * @param changeKey Unique key identifying the specific change
 * @param contentHash Optional hash of notification content for duplicate detection
 */
export async function recordNotificationSent(changeKey: string, contentHash?: string): Promise<void> {
  try {
    const now = Date.now();
    const timestampKey = `${STORAGE_KEYS.lastNotificationTimestamp}:${changeKey}`;
    const contentKey = `${STORAGE_KEYS.lastNotificationTimestamp}:${changeKey}:content`;
    
    await AsyncStorage.setItem(timestampKey, now.toString());
    
    if (contentHash) {
      await AsyncStorage.setItem(contentKey, contentHash);
    }
    
    console.log(`[NotificationSync] Recorded notification sent for ${changeKey} at ${now}${contentHash ? ' with content hash' : ''}`);
  } catch (error) {
    console.warn('[NotificationSync] Error recording notification timestamp:', error);
  }
}

/**
 * Cleans up old notification timestamps to prevent storage bloat
 * @param maxAge Maximum age in milliseconds (default: 24 hours)
 */
export async function cleanupOldNotificationTimestamps(maxAge: number = 24 * 60 * 60 * 1000): Promise<void> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const timestampKeys = allKeys.filter(key => key.startsWith(`${STORAGE_KEYS.lastNotificationTimestamp}:`));
    const now = Date.now();
    const keysToRemove: string[] = [];
    
    for (const key of timestampKeys) {
      try {
        const timestampStr = await AsyncStorage.getItem(key);
        if (timestampStr) {
          const timestamp = parseInt(timestampStr, 10);
          if (now - timestamp > maxAge) {
            keysToRemove.push(key);
          }
        }
      } catch (error) {
        // If we can't parse the timestamp, remove the key
        keysToRemove.push(key);
      }
    }
    
    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
      console.log(`[NotificationSync] Cleaned up ${keysToRemove.length} old notification timestamps`);
    }
  } catch (error) {
    console.error('[NotificationSync] Failed to cleanup old notification timestamps:', error);
  }
}

/**
 * Sets the deduplication window for notifications
 * @param windowMs Window in milliseconds
 */
export async function setNotificationDedupeWindow(windowMs: number): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.notificationDedupeWindow, windowMs.toString());
    console.log(`[NotificationSync] Set notification dedupe window to ${windowMs}ms`);
  } catch (error) {
    console.error('[NotificationSync] Failed to set notification dedupe window:', error);
  }
}

/**
 * Gets the current deduplication window
 * @returns Window in milliseconds
 */
export async function getNotificationDedupeWindow(): Promise<number> {
  try {
    const windowStr = await AsyncStorage.getItem(STORAGE_KEYS.notificationDedupeWindow);
    return windowStr ? parseInt(windowStr, 10) : DEFAULT_DEDUPE_WINDOW_MS;
  } catch (error) {
    console.error('[NotificationSync] Failed to get notification dedupe window:', error);
    return DEFAULT_DEDUPE_WINDOW_MS;
  }
}

/**
 * Generates a unique process ID for the current execution context
 * @param context Context identifier (e.g., 'background', 'startup', 'manual')
 * @returns Unique process ID
 */
export function generateProcessId(context: string): string {
  return `${context}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}