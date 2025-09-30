/**
 * @format
 */

import './src/polyfills';
import 'react-native-gesture-handler';
import 'react-native-reanimated';
import {AppRegistry} from 'react-native';
import App from './App';
import {name as appName} from './app.json';
import {configureBackgroundNotifications, registerHeadlessTask, teardownBackgroundNotifications} from './src/bg/notifications';

// Register headless task immediately to avoid race with BackgroundFetch receiver
try {
  registerHeadlessTask();
  console.log('[App] Headless task registered (early)');
} catch (e) {
  console.warn('[App] Early headless registration failed:', e);
}

// Initialize background notifications with proper sequencing (non-headless bits)
async function initializeBackgroundServices() {
  try {
    // Background notifications will be configured after authentication.
    // Ensure any residual background work is stopped on cold start before auth.
    await teardownBackgroundNotifications();
    console.log('[App] Background notifications are disabled until login');

  } catch (error) {
    console.error('[App] Failed to initialize background services:', error);
  }
}

// Start initialization without delay (headless already registered above)
initializeBackgroundServices();
AppRegistry.registerComponent(appName, () => App);
