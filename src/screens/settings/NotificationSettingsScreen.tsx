import React, {useEffect, useMemo, useState} from 'react';
import {ScrollView, View, Pressable, StyleSheet, StatusBar} from 'react-native';
import {Button, HelperText, Switch, Text, TextInput, useTheme, Snackbar, Surface} from 'react-native-paper';
import DateTimePicker, {AndroidEvent} from '@react-native-community/datetimepicker';
import Animated, {FadeInUp, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withTiming, BounceIn, FadeIn} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppHeader, DecorBackground, GlassCard} from '@components';
import {forceRescheduleToday} from '../../bg/notifications';
import ConsolidatedAttendanceService from '../../services/ConsolidatedAttendanceService';
import {categorizeError, logError, getErrorMessage} from '@utils/errorHandling';
import {STORAGE_KEYS} from '../../utils/storageKeys';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Clock,
  Calendar,
  TrendingUp,
  Settings,
  Smartphone,
  Wifi,
  Shield,
  Save,
  Activity,
  Users,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  RefreshCw,
} from 'lucide-react-native';

// Using centralized storage keys for consistency
const {
  notifEnabled: KEY_NOTIF_ENABLED,
  notifOffsetMin: KEY_REMINDER_OFFSET_MIN,
  notifDayorderTime: KEY_DAYORDER_TIME,
  notifClassEnabled: KEY_CLASS_NOTIF_ENABLED,
  notifDayOrderEnabled: KEY_DAYORDER_NOTIF_ENABLED,
  notifAttendanceEnabled: KEY_ATT_NOTIF_ENABLED,
  notifAttendanceInterval: KEY_ATT_INTERVAL,
  attShowDeltas: KEY_ATT_SHOW_DELTAS,
  attPerCourse: KEY_ATT_PER_COURSE,
} = STORAGE_KEYS;

// Authentic Apple design system with proper dark mode support
const getAppleColors = (isDark: boolean) => ({
  // System colors - Apple's official color palette
  systemBlue: '#007AFF',
  systemGreen: '#34C759',
  systemIndigo: '#5856D6',
  systemOrange: '#FF9500',
  systemPink: '#FF2D92',
  systemPurple: '#AF52DE',
  systemRed: '#FF3B30',
  systemTeal: '#5AC8FA',
  systemYellow: '#FFCC00',
  
  // Gray scale - Apple's precise gray system
  systemGray: isDark ? '#8E8E93' : '#8E8E93',
  systemGray2: isDark ? '#636366' : '#AEAEB2',
  systemGray3: isDark ? '#48484A' : '#C7C7CC',
  systemGray4: isDark ? '#3A3A3C' : '#D1D1D6',
  systemGray5: isDark ? '#2C2C2E' : '#E5E5EA',
  systemGray6: isDark ? '#1C1C1E' : '#F2F2F7',
  
  // Background colors - Apple's layered background system
  systemBackground: isDark ? '#000000' : '#FFFFFF',
  systemBackgroundSecondary: isDark ? '#1C1C1E' : '#F2F2F7',
  systemBackgroundTertiary: isDark ? '#2C2C2E' : '#FFFFFF',
  systemBackgroundElevated: isDark ? '#1C1C1E' : '#FFFFFF',
  systemBackgroundElevatedSecondary: isDark ? '#2C2C2E' : '#F2F2F7',
  
  // Label colors - Apple's text hierarchy
  label: isDark ? '#FFFFFF' : '#000000',
  labelSecondary: isDark ? '#EBEBF5' : '#3C3C43',
  labelTertiary: isDark ? '#EBEBF599' : '#3C3C4399',
  labelQuaternary: isDark ? '#EBEBF566' : '#3C3C4366',
  
  // Separator and fill colors
  separator: isDark ? '#38383A' : '#3C3C434A',
  separatorOpaque: isDark ? '#38383A' : '#C6C6C8',
  fill: isDark ? '#78788033' : '#78788033',
  fillSecondary: isDark ? '#78788028' : '#78788028',
  fillTertiary: isDark ? '#7878801F' : '#7878801F',
  fillQuaternary: isDark ? '#78788014' : '#78788014',
  
  // Card and surface colors
  cardBackground: isDark ? '#1C1C1E' : '#FFFFFF',
  cardBackgroundSecondary: isDark ? '#2C2C2E' : '#F8F9FA',
  cardBorder: isDark ? '#38383A' : '#E5E5EA',
  
  // Status colors with proper contrast
  success: isDark ? '#30D158' : '#34C759',
  warning: isDark ? '#FF9F0A' : '#FF9500',
  error: isDark ? '#FF453A' : '#FF3B30',
  info: isDark ? '#64D2FF' : '#007AFF',
});

// Apple's precise spacing system
const APPLE_SPACING = {
  xs: 4,    // 4pt - minimal spacing
  sm: 8,    // 8pt - small spacing
  md: 12,   // 12pt - medium spacing
  lg: 16,   // 16pt - large spacing
  xl: 20,   // 20pt - extra large spacing
  xxl: 24,  // 24pt - section spacing
  xxxl: 32, // 32pt - major section spacing
  huge: 40, // 40pt - page-level spacing
};

// Apple's border radius system
const APPLE_RADIUS = {
  xs: 4,    // 4pt - small elements
  sm: 8,    // 8pt - buttons, small cards
  md: 12,   // 12pt - medium cards
  lg: 16,   // 16pt - large cards
  xl: 20,   // 20pt - extra large cards
  xxl: 24,  // 24pt - modal cards
  full: 9999, // Fully rounded
};

// Apple's typography scale with proper TypeScript types
const APPLE_TYPOGRAPHY = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const, lineHeight: 41 },
  title1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 },
  title2: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  title3: { fontSize: 20, fontWeight: '600' as const, lineHeight: 25 },
  headline: { fontSize: 17, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 17, fontWeight: '400' as const, lineHeight: 22 },
  callout: { fontSize: 16, fontWeight: '400' as const, lineHeight: 21 },
  subhead: { fontSize: 15, fontWeight: '400' as const, lineHeight: 20 },
  footnote: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  caption1: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  caption2: { fontSize: 11, fontWeight: '400' as const, lineHeight: 13 },
};

export default function NotificationSettingsScreen(): React.JSX.Element {
  const theme = useTheme();
  const [enabled, setEnabled] = useState<boolean>(true);
  const [offsetStr, setOffsetStr] = useState<string>('5');
  const [dayTime, setDayTime] = useState<string>('06:00');
  const [saving, setSaving] = useState<boolean>(false);
  const [showTimePicker, setShowTimePicker] = useState<boolean>(false);
  const [snackVisible, setSnackVisible] = useState<boolean>(false);
  const [snackMsg, setSnackMsg] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [classEnabled, setClassEnabled] = useState<boolean>(true);
  const [dayEnabled, setDayEnabled] = useState<boolean>(true);
  const [attEnabled, setAttEnabled] = useState<boolean>(true);
  const [attShowDeltas, setAttShowDeltas] = useState<boolean>(true);
  const [attPerCourse, setAttPerCourse] = useState<boolean>(false);
  const [attIntervalStr, setAttIntervalStr] = useState<string>('60'); // Default 1 hour
  // Advanced settings state
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const advancedHeight = useSharedValue(0);
  // Removed fallback-related state - no longer using FCM

  // Determine if we're in dark mode
  const isDark = theme.dark || theme.colors.surface === '#000000' || theme.colors.background === '#000000';
  const appleColors = getAppleColors(isDark);
  
  // Create dynamic styles
  const styles = createStyles(appleColors);

  useEffect(() => {
    (async () => {
      try {
        const rawEnabled = await AsyncStorage.getItem(KEY_NOTIF_ENABLED);
        const rawOffset = await AsyncStorage.getItem(KEY_REMINDER_OFFSET_MIN);
        if (rawEnabled != null) {
          const enabledValue = rawEnabled === 'true';
          setEnabled(enabledValue);
        }
        if (rawOffset != null) setOffsetStr(String(rawOffset));
        const rawDay = await AsyncStorage.getItem(KEY_DAYORDER_TIME);
        if (rawDay) setDayTime(String(rawDay));
        const rawClass = await AsyncStorage.getItem(KEY_CLASS_NOTIF_ENABLED);
        if (rawClass != null) setClassEnabled(rawClass === 'true');
        const rawDayEn = await AsyncStorage.getItem(KEY_DAYORDER_NOTIF_ENABLED);
        if (rawDayEn != null) setDayEnabled(rawDayEn === 'true');
        const rawAtt = await AsyncStorage.getItem(KEY_ATT_NOTIF_ENABLED);
        if (rawAtt != null) {
          const attEnabledValue = rawAtt === 'true';
          setAttEnabled(attEnabledValue);
        }
        const rawShowDeltas = await AsyncStorage.getItem(KEY_ATT_SHOW_DELTAS);
        if (rawShowDeltas != null) setAttShowDeltas(rawShowDeltas === 'true');
        const rawPerCourse = await AsyncStorage.getItem(KEY_ATT_PER_COURSE);
        if (rawPerCourse != null) setAttPerCourse(rawPerCourse === 'true');
        const rawAttInterval = await AsyncStorage.getItem(KEY_ATT_INTERVAL);
        if (rawAttInterval != null) setAttIntervalStr(String(rawAttInterval));

        // Removed fallback status loading - no longer using FCM
      } catch {}
    })();
  }, []);

  const offsetNum = useMemo(() => {
    const n = Number(offsetStr);
    return Number.isFinite(n) ? Math.floor(n) : NaN;
  }, [offsetStr]);

  const attIntervalNum = useMemo(() => {
    const n = Number(attIntervalStr);
    return Number.isFinite(n) ? Math.floor(n) : NaN;
  }, [attIntervalStr]);

  // Animated style for advanced settings
  const advancedAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: advancedHeight.value,
      transform: [{ scale: 0.95 + (advancedHeight.value * 0.05) }],
    };
  });

  const onSave = async () => {
    setSaving(true);
    setError('');
    try {
      if (!Number.isFinite(offsetNum) || offsetNum < 0 || offsetNum > 180) {
        setError('Please enter a value between 0 and 180 minutes.');
        return;
      }
      // Validate attendance interval (15-minute minimum for battery efficiency)
      if (!Number.isFinite(attIntervalNum) || attIntervalNum < 15 || attIntervalNum > 480) {
        setError('Please enter an attendance check interval between 15 and 480 minutes (15 min minimum for battery efficiency).');
        return;
      }
      // Validate HH:MM
      const m = String(dayTime).match(/^(\d{1,2}):(\d{2})$/);
      if (!m) {
        setError('Please enter time in HH:MM (24h) format, e.g., 06:00');
        return;
      }
      const H = Number(m[1]);
      const M = Number(m[2]);
      if (!Number.isFinite(H) || !Number.isFinite(M) || H < 0 || H > 23 || M < 0 || M > 59) {
        setError('Please enter a valid time between 00:00 and 23:59');
        return;
      }
      await AsyncStorage.setItem(KEY_NOTIF_ENABLED, String(enabled));
      await AsyncStorage.setItem(KEY_REMINDER_OFFSET_MIN, String(offsetNum));
      await AsyncStorage.setItem(KEY_DAYORDER_TIME, `${String(H).padStart(2,'0')}:${String(M).padStart(2,'0')}`);
      await AsyncStorage.setItem(KEY_CLASS_NOTIF_ENABLED, String(classEnabled));
      await AsyncStorage.setItem(KEY_DAYORDER_NOTIF_ENABLED, String(dayEnabled));
      await AsyncStorage.setItem(KEY_ATT_NOTIF_ENABLED, String(attEnabled));
      await AsyncStorage.setItem(KEY_ATT_INTERVAL, String(attIntervalNum));
      await AsyncStorage.setItem(KEY_ATT_SHOW_DELTAS, String(attShowDeltas));
      await AsyncStorage.setItem(KEY_ATT_PER_COURSE, String(attPerCourse));

      // Removed fallback setting - no longer using FCM

      // Immediately reconfigure background notifications to prevent race conditions
      try {
        console.log('[NotificationSettingsScreen] Starting background notification reconfiguration...');
        await forceRescheduleToday();
        console.log('[NotificationSettingsScreen] Background notifications reconfigured successfully');
      } catch (error) {
        console.error('[NotificationSettingsScreen] Error in forceRescheduleToday:', error);
        // Don't fail the save operation, but log the error
        const errorMsg = 'Settings saved, but background reconfiguration may have failed. Please restart the app if notifications don\'t work properly.';
        setError(errorMsg);
        console.warn('[NotificationSettingsScreen]', errorMsg);
      }

      setSnackMsg('✅ Settings saved successfully');
      setSnackVisible(true);
      
      // Auto-dismiss after 3 seconds for better visibility
      setTimeout(() => {
        setSnackVisible(false);
      }, 3000);
    } catch (e) {
      const appError = categorizeError(e, 'NotificationSettingsScreen.onSave');
      logError(appError);
      const errorMessage = getErrorMessage(appError);
      setError(errorMessage);
      setSnackMsg(errorMessage);
      setSnackVisible(true);
    } finally {
      setSaving(false);
    }
  };



  return (
    <>
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* Apple-Style Header */}
      <Animated.View
        entering={FadeInUp.delay(100)}
        style={styles.headerContainer}
      >
        <View>
          <AppHeader title="Notifications" edgeOffset={16} />
        </View>
        <View style={styles.headerSubtitleContainer}>
          <Text style={styles.headerSubtitle}>
            Manage your notification preferences
          </Text>
        </View>
      </Animated.View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentContainer}>

          {/* Apple-Style Main Notification Toggle */}
          <Animated.View entering={FadeInDown.delay(200)}>
            <View style={styles.masterToggleCard}>
              <View style={styles.masterToggleContent}>
                <View style={styles.masterToggleHeader}>
                  <View style={styles.masterToggleIcon}>
                    {enabled ? (
                      <Bell size={20} color={appleColors.label} />
                    ) : (
                      <BellOff size={20} color={appleColors.labelTertiary} />
                    )}
                  </View>
                  <Text style={styles.masterToggleTitle}>
                    Master Notifications
                  </Text>
                  <Switch
                    value={enabled}
                    onValueChange={setEnabled}
                    thumbColor={enabled ? appleColors.label : appleColors.systemGray3}
                    trackColor={{
                      false: appleColors.systemGray4,
                      true: appleColors.systemGray3,
                    }}
                  />
                </View>
                <Text style={styles.masterToggleDescription}>
                  Controls the unified background notification system. Turn off to disable all notifications including attendance monitoring, daily reminders, and class alerts.
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Apple-Style Notification Types Section */}
          <Animated.View entering={FadeInUp.delay(300)}>
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionHeaderIcon}>
                  <Settings size={18} color={appleColors.label} />
                </View>
                <Text style={styles.sectionHeaderTitle}>
                  Notification Types
                </Text>
              </View>

              {/* Class Reminders */}
              <View style={styles.notificationCard}>
                <View style={styles.notificationCardContent}>
                  <View style={styles.notificationIcon}>
                    <Clock size={18} color={appleColors.label} />
                  </View>
                  <View style={styles.notificationTextContainer}>
                    <Text style={styles.notificationTitle}>
                      Class Reminders
                    </Text>
                    <Text style={styles.notificationSubtitle}>
                      {`${Number.isFinite(offsetNum) ? offsetNum : 5} ${Number.isFinite(offsetNum) && offsetNum === 1 ? 'minute' : 'minutes'} before class`}
                    </Text>
                  </View>
                  <Switch
                    value={classEnabled}
                    onValueChange={setClassEnabled}
                    thumbColor={classEnabled ? appleColors.label : appleColors.systemGray3}
                    trackColor={{
                      false: appleColors.systemGray4,
                      true: appleColors.systemGray3,
                    }}
                  />
                </View>
              </View>

              {/* Day Order Alerts */}
              <View style={styles.notificationCard}>
                <View style={styles.notificationCardContent}>
                  <View style={styles.notificationIcon}>
                    <Calendar size={18} color={appleColors.label} />
                  </View>
                  <View style={styles.notificationTextContainer}>
                    <Text style={styles.notificationTitle}>
                      Day Order & Holidays
                    </Text>
                    <Text style={styles.notificationSubtitle}>
                      Daily at {dayTime}
                    </Text>
                  </View>
                  <Switch
                    value={dayEnabled}
                    onValueChange={setDayEnabled}
                    thumbColor={dayEnabled ? appleColors.label : appleColors.systemGray3}
                    trackColor={{
                      false: appleColors.systemGray4,
                      true: appleColors.systemGray3,
                    }}
                  />
                </View>
              </View>

              {/* Attendance Alerts */}
              <View style={styles.notificationCard}>
                <View style={styles.notificationCardContent}>
                  <View style={styles.notificationIcon}>
                    <TrendingUp size={18} color={appleColors.label} />
                  </View>
                  <View style={styles.notificationTextContainer}>
                    <Text style={styles.notificationTitle}>
                      Attendance Changes
                    </Text>
                    <Text style={styles.notificationSubtitle}>
                      Background monitoring • Works when app is closed
                    </Text>
                  </View>
                  <Switch
                    value={attEnabled}
                    onValueChange={setAttEnabled}
                    thumbColor={attEnabled ? appleColors.label : appleColors.systemGray3}
                    trackColor={{
                      false: appleColors.systemGray4,
                      true: appleColors.systemGray3,
                    }}
                  />
                </View>
                {/* Per-course toggle */}
                <View style={[styles.notificationCardContent, {marginTop: APPLE_SPACING.md}]}>
                  <View style={styles.notificationIcon}>
                    <Users size={18} color={appleColors.label} />
                  </View>
                  <View style={styles.notificationTextContainer}>
                    <Text style={styles.notificationTitle}>
                      Per-course notifications
                    </Text>
                    <Text style={styles.notificationSubtitle}>
                      Send a separate notification for each updated course
                    </Text>
                  </View>
                  <Switch
                    value={attPerCourse}
                    onValueChange={setAttPerCourse}
                    thumbColor={attPerCourse ? appleColors.label : appleColors.systemGray3}
                    trackColor={{
                      false: appleColors.systemGray4,
                      true: appleColors.systemGray3,
                    }}
                  />
                </View>
              </View>

              {/* Show Changes Toggle */}
              <View style={styles.notificationCard}>
                <View style={styles.notificationCardContent}>
                  <View style={styles.notificationIcon}>
                    <Activity size={18} color={appleColors.label} />
                  </View>
                  <View style={styles.notificationTextContainer}>
                    <Text style={styles.notificationTitle}>
                      Show Change Indicators
                    </Text>
                    <Text style={styles.notificationSubtitle}>
                      Display +/− indicators in attendance page
                    </Text>
                  </View>
                  <Switch
                    value={attShowDeltas}
                    onValueChange={setAttShowDeltas}
                    thumbColor={attShowDeltas ? appleColors.label : appleColors.systemGray3}
                    trackColor={{
                      false: appleColors.systemGray4,
                      true: appleColors.systemGray3,
                    }}
                  />
                </View>
              </View>

              {/* Attendance Check Interval */}
              <View style={styles.notificationCard}>
                <View style={{gap: APPLE_SPACING.lg}}>
                  <View style={styles.notificationCardContent}>
                    <View style={styles.notificationIcon}>
                      <Clock size={18} color={appleColors.label} />
                    </View>
                    <View style={styles.notificationTextContainer}>
                      <Text style={styles.notificationTitle}>
                        Background Check Interval (Minutes)
                      </Text>
                      <Text style={styles.notificationSubtitle}>
                        How often to check for changes in the background
                      </Text>
                    </View>
                  </View>
                  <TextInput
                    mode="outlined"
                    value={attIntervalStr}
                    onChangeText={setAttIntervalStr}
                    keyboardType="number-pad"
                    style={{
                      backgroundColor: !attEnabled
                        ? appleColors.fillQuaternary
                        : appleColors.fillTertiary,
                    }}
                    outlineColor={!attEnabled
                      ? appleColors.separator
                      : (!Number.isFinite(attIntervalNum) || attIntervalNum < 15 || attIntervalNum > 480)
                        ? appleColors.error
                        : appleColors.separator
                    }
                    activeOutlineColor={(!Number.isFinite(attIntervalNum) || attIntervalNum < 15 || attIntervalNum > 480)
                      ? appleColors.error
                      : appleColors.label
                    }
                    disabled={!attEnabled}
                    placeholder="60"
                    error={attEnabled && (!Number.isFinite(attIntervalNum) || attIntervalNum < 15 || attIntervalNum > 480)}
                  />
                  {/* Validation and Info Messages */}
                  {attEnabled && (!Number.isFinite(attIntervalNum) || attIntervalNum < 15 || attIntervalNum > 480) ? (
                    <View style={[styles.infoMessage, {backgroundColor: appleColors.error + '10', borderColor: appleColors.error + '20'}]}>
                      <AlertTriangle size={16} color={appleColors.error} />
                      <Text style={[styles.infoMessageText, {color: appleColors.error}]}>
                        Please enter a value between 15-480 minutes (15 min minimum for battery efficiency)
                      </Text>
                    </View>
                  ) : (
                    <View style={[styles.infoMessage, {backgroundColor: appleColors.fillSecondary, borderColor: appleColors.separator}]}>
                      <CheckCircle2 size={16} color={appleColors.labelSecondary} />
                      <Text style={[styles.infoMessageText, {color: appleColors.labelSecondary}]}>
                        {attEnabled
                          ? `Current: ${Number.isFinite(attIntervalNum) ? `${attIntervalNum} minutes` : '60 minutes (default)'} • Background monitoring • Higher values save battery`
                          : 'Background attendance monitoring is disabled'
                        }
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Background System Info */}
          <Animated.View entering={FadeInUp.delay(350)}>
            <View style={styles.notificationCard}>
              <View style={{gap: APPLE_SPACING.md}}>
                <View style={styles.notificationCardContent}>
                  <View style={styles.notificationIcon}>
                    <Settings size={18} color={appleColors.label} />
                  </View>
                  <Text style={styles.notificationTitle}>
                    Unified Background System
                  </Text>
                </View>
                <Text style={styles.notificationSubtitle}>
                  All notifications now use a single, efficient background system that monitors changes even when the app is completely closed. This ensures you never miss important updates while optimizing battery usage.
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Configuration Section */}
          <Animated.View entering={FadeInUp.delay(400)}>
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionHeaderIcon}>
                  <Smartphone size={18} color={appleColors.label} />
                </View>
                <Text style={styles.sectionHeaderTitle}>
                  Configuration
                </Text>
              </View>

              {/* Reminder Offset */}
              <View style={styles.notificationCard}>
                <View style={{gap: APPLE_SPACING.lg}}>
                  <View style={styles.notificationCardContent}>
                    <View style={styles.notificationIcon}>
                      <Clock size={18} color={appleColors.label} />
                    </View>
                    <Text style={styles.notificationTitle}>
                      Reminder Timing (Minutes)
                    </Text>
                  </View>
                  <TextInput
                    mode="outlined"
                    value={offsetStr}
                    onChangeText={setOffsetStr}
                    keyboardType="number-pad"
                    style={{backgroundColor: appleColors.fillTertiary}}
                    outlineColor={appleColors.separator}
                    activeOutlineColor={appleColors.label}
                  />
                  <View style={[styles.infoMessage, {
                    backgroundColor: error ? appleColors.error + '10' : appleColors.fillSecondary,
                    borderColor: error ? appleColors.error + '20' : appleColors.separator
                  }]}>
                    {error ? (
                      <AlertTriangle size={16} color={appleColors.error} />
                    ) : (
                      <CheckCircle2 size={16} color={appleColors.labelSecondary} />
                    )}
                    <Text style={[styles.infoMessageText, {
                      color: error ? appleColors.error : appleColors.labelSecondary
                    }]}>
                      {error || 'Set how many minutes before class to receive notification (0-180 minutes)'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Daily Alert Time */}
              <View style={styles.notificationCard}>
                <View style={{gap: APPLE_SPACING.lg}}>
                  <View style={styles.notificationCardContent}>
                    <View style={styles.notificationIcon}>
                      <Calendar size={18} color={appleColors.label} />
                    </View>
                    <Text style={styles.notificationTitle}>
                      Daily Alert Time
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setShowTimePicker(true)}
                    style={({pressed}) => ({
                      backgroundColor: pressed
                        ? appleColors.fillSecondary
                        : appleColors.fillTertiary,
                      borderRadius: APPLE_RADIUS.md,
                      paddingVertical: APPLE_SPACING.lg,
                      paddingHorizontal: APPLE_SPACING.xl,
                      borderWidth: 0.5,
                      borderColor: appleColors.separator,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: APPLE_SPACING.md,
                    })}
                  >
                    <Clock size={20} color={appleColors.label} />
                    <Text style={{
                      color: appleColors.label,
                      fontWeight: '600',
                      fontSize: 16,
                    }}>
                      {dayTime || 'Set time'}
                    </Text>
                  </Pressable>
                  {showTimePicker && (
                    <DateTimePicker
                      value={(() => {
                        const d = new Date();
                        const m = String(dayTime).match(/^(\d{1,2}):(\d{2})$/);
                        if (m) {
                          d.setHours(Number(m[1]) || 0, Number(m[2]) || 0, 0, 0);
                        } else {
                          d.setHours(6,0,0,0);
                        }
                        return d;
                      })()}
                      mode="time"
                      is24Hour
                      display="spinner"
                      onChange={(event: AndroidEvent | any, date?: Date) => {
                        setShowTimePicker(false);
                        if (!date) return;
                        const h = String(date.getHours()).padStart(2, '0');
                        const m = String(date.getMinutes()).padStart(2, '0');
                        setDayTime(`${h}:${m}`);
                      }}
                    />
                  )}
                  <View style={[styles.infoMessage, {backgroundColor: appleColors.fillSecondary, borderColor: appleColors.separator}]}>
                    <CheckCircle2 size={16} color={appleColors.labelSecondary} />
                    <Text style={[styles.infoMessageText, {color: appleColors.labelSecondary}]}>
                      Time when daily day-order and holiday notifications are sent
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Advanced Settings */}
          <Animated.View entering={FadeInUp.delay(500)}>
            <View style={styles.sectionContainer}>
              {/* Advanced Settings Header - Collapsible */}
              <Pressable
                onPress={() => {
                  setShowAdvanced(!showAdvanced);
                  advancedHeight.value = withTiming(showAdvanced ? 0 : 1, { duration: 300 });
                }}
                style={({pressed}) => ({
                  backgroundColor: pressed
                    ? appleColors.fillSecondary
                    : appleColors.fillTertiary,
                  borderRadius: APPLE_RADIUS.lg,
                  padding: APPLE_SPACING.lg,
                  borderWidth: 0.5,
                  borderColor: appleColors.separator,
                })}
              >
                <View style={{flexDirection: 'row', alignItems: 'center', gap: APPLE_SPACING.md}}>
                  <View style={styles.notificationIcon}>
                    <Shield size={18} color={appleColors.label} />
                  </View>
                  <View style={{flex: 1}}>
                    <Text style={styles.notificationTitle}>
                      Advanced Settings
                    </Text>
                    <Text style={styles.notificationSubtitle}>
                      System monitoring & performance options
                    </Text>
                  </View>
                  {showAdvanced ? (
                    <ChevronUp size={20} color={appleColors.label} />
                  ) : (
                    <ChevronDown size={20} color={appleColors.label} />
                  )}
                </View>
              </Pressable>

              {/* Collapsible Advanced Content */}
              {showAdvanced && (
                <Animated.View
                  entering={FadeInDown.delay(100)}
                  style={{gap: 12}}
                >
                  {/* System Status Overview */}
                  <View style={styles.notificationCard}>
                    <View style={{gap: APPLE_SPACING.lg}}>
                      <View style={styles.notificationCardContent}>
                        <View style={styles.notificationIcon}>
                          <Activity size={18} color={appleColors.label} />
                        </View>
                        <Text style={styles.notificationTitle}>
                          System Status
                        </Text>
                      </View>

                      {/* Background Notification Status */}
                       <View style={{flexDirection: 'row', alignItems: 'center', gap: APPLE_SPACING.md}}>
                         <View style={{flex: 1}}>
                           <Text style={styles.notificationTitle}>
                             Background Notification System
                           </Text>
                           <Text style={styles.notificationSubtitle}>
                             Background fetch checks every {Number.isFinite(attIntervalNum) ? `${attIntervalNum} minutes` : '60 minutes'}
                             {Number.isFinite(attIntervalNum) && attIntervalNum !== 60 && (
                               <Text style={{color: appleColors.labelTertiary}}> (modified)</Text>
                             )}
                           </Text>
                         </View>
                        <View style={{
                           backgroundColor: (enabled && attEnabled)
                             ? appleColors.fillSecondary
                             : appleColors.fillSecondary,
                           borderRadius: APPLE_RADIUS.sm,
                           paddingHorizontal: APPLE_SPACING.sm,
                           paddingVertical: APPLE_SPACING.xs,
                           borderWidth: 0.5,
                           borderColor: appleColors.separator,
                         }}>
                           <Text style={{
                             color: appleColors.labelSecondary,
                             fontSize: 11,
                             fontWeight: '700',
                           }}>
                             {(enabled && attEnabled) ? 'ACTIVE' : 'INACTIVE'}
                           </Text>
                         </View>
                      </View>

                      {/* Battery Optimization Info */}
                      <View style={[styles.infoMessage, {backgroundColor: appleColors.fillSecondary, borderColor: appleColors.separator}]}>
                        <Settings size={16} color={appleColors.labelSecondary} />
                        <Text style={[styles.infoMessageText, {color: appleColors.labelSecondary}]}>
                          Battery optimized: Uses minimal resources when app is backgrounded
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Performance Metrics */}
                  <View style={styles.notificationCard}>
                    <View style={{gap: APPLE_SPACING.lg}}>
                      <View style={styles.notificationCardContent}>
                        <View style={styles.notificationIcon}>
                          <Database size={18} color={appleColors.label} />
                        </View>
                        <Text style={styles.notificationTitle}>
                          Performance & Storage
                        </Text>
                      </View>

                      <View style={{gap: APPLE_SPACING.md}}>
                        {/* Notification Queue Status */}
                        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                          <Text style={styles.notificationSubtitle}>
                            Notification Queue
                          </Text>
                          <Text style={[styles.notificationSubtitle, {fontWeight: '600'}]}>
                            Auto-managed
                          </Text>
                        </View>

                        {/* Cache Management */}
                        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                          <Text style={styles.notificationSubtitle}>
                            Cache Cleanup
                          </Text>
                          <Text style={[styles.notificationSubtitle, {fontWeight: '600'}]}>
                            Automatic
                          </Text>
                        </View>

                        {/* Duplicate Prevention */}
                        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                          <Text style={styles.notificationSubtitle}>
                            Duplicate Prevention
                          </Text>
                          <Text style={[styles.notificationSubtitle, {fontWeight: '600'}]}>
                            Enabled
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.infoMessage, {backgroundColor: appleColors.fillSecondary, borderColor: appleColors.separator}]}>
                        <RefreshCw size={16} color={appleColors.labelSecondary} />
                        <Text style={[styles.infoMessageText, {color: appleColors.labelSecondary}]}>
                          System automatically manages storage and prevents notification duplicates
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Network & Connectivity */}
                  <View style={styles.notificationCard}>
                    <View style={{gap: APPLE_SPACING.lg}}>
                      <View style={styles.notificationCardContent}>
                        <View style={styles.notificationIcon}>
                          <Wifi size={18} color={appleColors.label} />
                        </View>
                        <Text style={styles.notificationTitle}>
                          Network & Reliability
                        </Text>
                      </View>

                      <View style={{gap: APPLE_SPACING.md}}>
                        {/* Offline Handling */}
                        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                          <Text style={styles.notificationSubtitle}>
                            Offline Handling
                          </Text>
                          <Text style={[styles.notificationSubtitle, {fontWeight: '600'}]}>
                            Smart Skip
                          </Text>
                        </View>

                        {/* Reconnection Logic */}
                        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                          <Text style={styles.notificationSubtitle}>
                            Auto-reconnect
                          </Text>
                          <Text style={[styles.notificationSubtitle, {fontWeight: '600'}]}>
                            Enabled
                          </Text>
                        </View>

                        {/* Error Recovery */}
                        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                          <Text style={styles.notificationSubtitle}>
                            Error Recovery
                          </Text>
                          <Text style={[styles.notificationSubtitle, {fontWeight: '600'}]}>
                            Automatic
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.infoMessage, {backgroundColor: appleColors.fillSecondary, borderColor: appleColors.separator}]}>
                        <CheckCircle2 size={16} color={appleColors.labelSecondary} />
                        <Text style={[styles.infoMessageText, {color: appleColors.labelSecondary}]}>
                          System gracefully handles network interruptions and automatically resumes when connected
                        </Text>
                      </View>
                    </View>
                  </View>
                </Animated.View>
              )}
            </View>
          </Animated.View>



          {/* Save Button */}
          <Animated.View entering={FadeInUp.delay(550)}>
            <Pressable
              onPress={onSave}
              disabled={saving}
              style={({pressed}) => ({
                backgroundColor: pressed
                  ? appleColors.fillSecondary
                  : appleColors.fillTertiary,
                borderRadius: APPLE_RADIUS.lg,
                paddingVertical: APPLE_SPACING.lg,
                paddingHorizontal: APPLE_SPACING.xxl,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: APPLE_SPACING.md,
                borderWidth: 0.5,
                borderColor: appleColors.separator,
                opacity: saving ? 0.6 : (pressed ? 0.8 : 1),
                marginTop: APPLE_SPACING.sm,
              })}
            >
              <Save size={20} color={appleColors.label} />
              <Text style={{
                color: appleColors.label,
                fontWeight: '700',
                fontSize: 16,
              }}>
                {saving ? 'Saving...' : 'Save Settings'}
              </Text>
            </Pressable>
          </Animated.View>
        </View>
      </ScrollView>
    </DecorBackground>
    {/* Enhanced Apple-style toast notification */}
    {snackVisible && (
      <Animated.View 
        entering={FadeInDown.duration(300).springify()}
        exiting={FadeOut.duration(200)}
        style={styles.appleToast}
      >
        <View style={styles.appleToastContent}>
          <View style={styles.appleToastIcon}>
            {snackMsg.includes('saved') || snackMsg.includes('success') ? (
              <CheckCircle2 size={16} color={appleColors.success} />
            ) : snackMsg.includes('error') || snackMsg.includes('failed') ? (
              <AlertTriangle size={16} color={appleColors.error} />
            ) : (
              <Activity size={16} color={appleColors.info} />
            )}
          </View>
          <Text style={styles.appleToastText}>
            {snackMsg}
          </Text>
        </View>
      </Animated.View>
    )}
    </>
  );
}

// Authentic Apple-style StyleSheet with comprehensive dark mode support
const createStyles = (colors: any) => StyleSheet.create({
  // Header styles with Apple's precise spacing
  headerContainer: {
    paddingHorizontal: APPLE_SPACING.xl,
    paddingTop: APPLE_SPACING.sm,
    paddingBottom: APPLE_SPACING.lg,
  },
  
  headerSubtitleContainer: {
    marginTop: APPLE_SPACING.sm,
  },
  
  headerSubtitle: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
  },
  
  // Scroll and content styles
  scrollContent: {
    paddingBottom: APPLE_SPACING.xxxl,
  },
  
  contentContainer: {
    paddingHorizontal: APPLE_SPACING.xl,
    gap: APPLE_SPACING.lg,
  },
  
  // Master toggle styles
  masterToggleCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.lg,
    borderWidth: 0.5,
    borderColor: colors.cardBorder,
  },
  
  masterToggleContent: {
    padding: APPLE_SPACING.lg,
    gap: APPLE_SPACING.lg,
  },
  
  masterToggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.md,
  },
  
  masterToggleIcon: {
    width: 32,
    height: 32,
    borderRadius: APPLE_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fillSecondary,
    borderWidth: 0.5,
    borderColor: colors.separator,
  },
  
  masterToggleTitle: {
    ...APPLE_TYPOGRAPHY.headline,
    color: colors.label,
    flex: 1,
  },
  
  masterToggleDescription: {
    ...APPLE_TYPOGRAPHY.subhead,
    color: colors.labelSecondary,
    lineHeight: 20,
  },
  
  // Section styles
  sectionContainer: {
    gap: APPLE_SPACING.md,
  },
  
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.md,
    paddingVertical: APPLE_SPACING.sm,
  },
  
  sectionHeaderIcon: {
    width: 32,
    height: 32,
    borderRadius: APPLE_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fillSecondary,
    borderWidth: 0.5,
    borderColor: colors.separator,
  },
  
  sectionHeaderTitle: {
    ...APPLE_TYPOGRAPHY.headline,
    color: colors.label,
  },
  
  // Notification card styles
  notificationCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.lg,
    borderWidth: 0.5,
    borderColor: colors.cardBorder,
    padding: APPLE_SPACING.lg,
  },
  
  notificationCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.md,
  },
  
  notificationIcon: {
    width: 32,
    height: 32,
    borderRadius: APPLE_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fillSecondary,
    borderWidth: 0.5,
    borderColor: colors.separator,
  },
  
  notificationTextContainer: {
    flex: 1,
  },
  
  notificationTitle: {
    ...APPLE_TYPOGRAPHY.subhead,
    color: colors.label,
    fontWeight: '600',
    marginBottom: 2,
  },
  
  notificationSubtitle: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelSecondary,
  },
  
  // Info message styles
  infoMessage: {
    padding: APPLE_SPACING.md,
    borderRadius: APPLE_RADIUS.sm,
    borderWidth: 0.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.sm,
  },
  
  infoMessageText: {
    ...APPLE_TYPOGRAPHY.caption1,
    flex: 1,
  },
  
  // Enhanced Apple-style toast notification
  appleToast: {
    position: 'absolute',
    top: 100,
    left: APPLE_SPACING.xl,
    right: APPLE_SPACING.xl,
    zIndex: 1000,
  },
  
  appleToastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: APPLE_SPACING.lg,
    paddingVertical: APPLE_SPACING.md,
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.xl,
    borderWidth: 0.5,
    borderColor: colors.cardBorder,
  },
  
  appleToastIcon: {
    marginRight: APPLE_SPACING.sm,
  },
  
  appleToastText: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.label,
    flex: 1,
    fontWeight: '500',
  },
});


