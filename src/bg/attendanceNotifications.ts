import BackgroundFetch from 'react-native-background-fetch';
import ConsolidatedAttendanceService from '../services/ConsolidatedAttendanceService';

/**
 * Background task for attendance notifications
 * 
 * This module handles the background execution of attendance checks
 * and integrates with the consolidated attendance service to prevent
 * race conditions and duplicate notifications.
 */

let isBackgroundTaskRegistered = false;

/**
 * Register the background task for attendance notifications
 * @deprecated Use ConsolidatedAttendanceService.registerBackgroundTask() instead
 */
export async function registerAttendanceBackgroundTask(): Promise<void> {
  console.warn('[AttendanceBackground] registerAttendanceBackgroundTask is deprecated. Use ConsolidatedAttendanceService.registerBackgroundTask() instead.');
  
  try {
    const service = await ConsolidatedAttendanceService.getInstance();
    await service.registerBackgroundTask();
  } catch (error) {
    console.error('[AttendanceBackground] Failed to register background task:', error);
  }
}

/**
 * Configure background fetch for attendance notifications
 * @deprecated Use ConsolidatedAttendanceService.configureBackgroundFetch() instead
 */
export async function configureAttendanceBackgroundFetch(): Promise<void> {
  console.warn('[AttendanceBackground] configureAttendanceBackgroundFetch is deprecated. Use ConsolidatedAttendanceService.configureBackgroundFetch() instead.');
  
  try {
    const service = await ConsolidatedAttendanceService.getInstance();
    await service.configureBackgroundFetch();
  } catch (error) {
    console.error('[AttendanceBackground] Failed to configure background fetch:', error);
  }
}

/**
 * Stop background fetch for attendance notifications
 * @deprecated Use ConsolidatedAttendanceService.stopBackgroundFetch() instead
 */
export async function stopAttendanceBackgroundFetch(): Promise<void> {
  console.warn('[AttendanceBackground] stopAttendanceBackgroundFetch is deprecated. Use ConsolidatedAttendanceService.stopBackgroundFetch() instead.');
  
  try {
    const service = await ConsolidatedAttendanceService.getInstance();
    await service.stopBackgroundFetch();
  } catch (error) {
    console.error('[AttendanceBackground] Failed to stop background fetch:', error);
  }
}

/**
 * Get background fetch status
 */
export async function getBackgroundFetchStatus(): Promise<{
  status: string;
  isRegistered: boolean;
}> {
  try {
    const status = await BackgroundFetch.status();
    const statusMap: { [key: number]: string } = {
      0: 'restricted',
      1: 'denied',
      2: 'available',
    };
    
    return {
      status: statusMap[status] || `unknown(${status})`,
      isRegistered: isBackgroundTaskRegistered,
    };
  } catch (error) {
    console.error('[AttendanceBackground] Failed to get background fetch status:', error);
    return {
      status: 'error',
      isRegistered: isBackgroundTaskRegistered,
    };
  }
}
