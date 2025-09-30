import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Platform, ScrollView, View, RefreshControl, Dimensions, Pressable, StatusBar} from 'react-native';
import {List, Text, Button, useTheme, Chip, Card, Surface, Badge} from 'react-native-paper';
import Animated, {FadeInDown, ReduceMotion, FadeIn, FadeInUp, SlideInRight, BounceIn, ZoomIn, SlideInDown, FadeOut} from 'react-native-reanimated';
import {
  AppHeader,
  DecorBackground,
  GlassCard,
  OfflineIndicator,
  CardSkeleton,
  EmptyState,
  StatusBanner,
  ErrorBoundary,
} from '@components';
import {useNavigation} from '@react-navigation/native';
import {useAuth} from '@state/auth/AuthContext';

import {useOptimizedUserInfoQuery, useOptimizedRefresh} from '@state/query/optimizedHooks';
import {toRelativeTime} from '@utils/time';
import {getInitials} from '@utils/initialsUtils';
import {useUnifiedAttendance} from '../../hooks/useUnifiedAttendance';
import {
  useNetworkState,
  categorizeError,
  getErrorMessage,
  logError,
} from '../../utils';
import {colors, spacing, borderRadius, typography} from '../../theme/designSystem';
import {
  TrendingUp,
  TrendingDown,
  BookOpen,
  Calendar,
  Award,
  Users,
  Clock,
  Target,
  BarChart3,
  ChevronRight,
  Bell,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Activity,
  Star,
  Home,
  GraduationCap,
  Trophy,
  Menu,
  RefreshCw,
  User,
  Calculator,
  Check,
  X,
  CheckCircle,
  AlertCircle,
  Info,
} from 'lucide-react-native';

function DashboardScreenInner(): React.JSX.Element {
  const navigation = useNavigation<any>();
  const {cookies} = useAuth();
  const theme = useTheme();
  const networkState = useNetworkState();
  const { refreshQuery } = useOptimizedRefresh();
  const [name, setName] = useState<string>('');
  const [section, setSection] = useState<string>('');
  const [semester, setSemester] = useState<string>('');
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [snackVisible, setSnackVisible] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const [snackType, setSnackType] = useState<'success' | 'error' | 'info' | 'warning'>('info');
  const userQ = useOptimizedUserInfoQuery();
  // Keep relative time info up to date without navigation
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setRelativeNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  // Apple color system for dark mode support
  const isDark = theme.dark || theme.colors.surface === '#000000' || theme.colors.background === '#000000';
  const appleColors = {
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
  };

  // Apple spacing system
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

  // Apple border radius system
  const APPLE_RADIUS = {
    xs: 4,    // 4pt - small elements
    sm: 8,    // 8pt - buttons, small cards
    md: 12,   // 12pt - medium cards
    lg: 16,   // 16pt - large cards
    xl: 20,   // 20pt - extra large cards
    xxl: 24,  // 24pt - modal cards
    full: 9999, // Fully rounded
  };

  // Apple typography system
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

  // Subtle Apple-style notification helper
  const showNotification = useCallback((message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    setSnackMsg(message);
    setSnackType(type);
    setSnackVisible(true);
    
    // Auto-dismiss after 2.5 seconds for subtle experience
    setTimeout(() => {
      setSnackVisible(false);
    }, 2500);
  }, []);

  // Removed custom LoadingState; rely on query isFetching instead

  // Unified attendance dashboard data
  const {
    recentChanges,
    getCourseTrend,
  } = useUnifiedAttendance();
  
  // Process changes for dashboard display
  const significantChanges = recentChanges.filter(change => 
    Math.abs(change.percentageChange) >= 0.5
  );
  const coursesImproving = recentChanges.filter(change => 
    change.percentageChange > 0.5
  );
  const coursesDeclining = recentChanges.filter(change => 
    change.percentageChange < -0.5
  );

  // Enhanced refresh handler with offline checks and error handling
  const onRefresh = useCallback(async () => {
    if (!networkState.isConnected) {
      console.log('[Dashboard] Skipping refresh - offline');
      showNotification('You\'re offline. Connect to the internet to refresh data.', 'warning');
      return;
    }

    try {
      await refreshQuery('optimized_userInfo', true);
      // Defer success banner slightly to ensure UI reflects new data
      try {
        const prev = userQ.lastUpdated as number | undefined;
        const start = Date.now();
        while (userQ.isFetching && (Date.now() - start < 1200)) { await new Promise(r => setTimeout(r, 100)); }
        if (prev === userQ.lastUpdated) { await new Promise(r => setTimeout(r, 150)); }
      } catch {}
      setBannerVisible(true);
      setShowSuccessBanner(true);
      setTimeout(() => {
        setBannerVisible(false);
        setTimeout(() => setShowSuccessBanner(false), 200);
      }, 3000);
    } catch (error) {
      const appError = categorizeError(error, 'DashboardRefresh');
      const errorMessage = getErrorMessage(appError);
      showNotification(errorMessage, 'error');
      logError(appError);
    }
  }, [networkState.isConnected, refreshQuery, showNotification]);

  useEffect(() => {
    const info = (userQ.data as any) || {};
    if (info?.name) setName(info.name);
    if (info?.section) setSection(info.section);
    if (info?.semester) setSemester(info.semester);
  }, [userQ.data]);

  // Standardized animation patterns
  const enteringPrimary = useMemo(
    () => (Platform.OS === 'android' ? undefined : FadeInDown.springify().reduceMotion(ReduceMotion.System)),
    [],
  );
  const enteringSecondary = useMemo(
    () => (Platform.OS === 'android' ? undefined : FadeInDown.springify().reduceMotion(ReduceMotion.System).delay(100)),
    [],
  );

  const {width} = Dimensions.get('window');
  const isTablet = width >= 768;

  // Quick action items with Apple-like colors
  const quickActions = [
    {
      title: 'Attendance',
      subtitle: 'Check your attendance',
      icon: Target,
      color: '#34C759',
      route: 'Attendance',
      badge: significantChanges.length > 0 ? significantChanges.length : null,
    },
    {
      title: 'Timetable',
      subtitle: 'View class schedule',
      icon: Calendar,
      color: '#FF9500',
      route: 'Timetable',
    },
    {
      title: 'Marks',
      subtitle: 'Academic results',
      icon: Award,
      color: '#AF52DE',
      route: 'Marks',
    },
    {
      title: 'Calendar',
      subtitle: 'Academic calendar',
      icon: Calendar,
      color: '#007AFF',
      route: 'Calendar',
    },
  ];

  const renderQuickActionCard = useCallback((action: any, index: number) => (
    <Animated.View
      key={action.route}
      entering={BounceIn.delay(index * 100).springify()}
      style={{
        flex: 1,
        marginHorizontal: isTablet ? 8 : 0,
      }}
    >
      <Pressable
        onPress={() => navigation.navigate(action.route)}
        style={({pressed}) => ({
          opacity: pressed ? 0.9 : 1,
          transform: [{scale: pressed ? 0.95 : 1}],
        })}
        accessibilityRole="button"
        accessibilityLabel={`Navigate to ${action.title}`}
        accessibilityHint={`Opens the ${action.title} screen`}
      >
        <View style={{
          backgroundColor: 'rgba(28, 28, 30, 0.8)',
          borderRadius: 20,
          borderWidth: 1,
          borderColor: 'rgba(58, 58, 60, 0.6)',
          padding: 20,
          alignItems: 'center',
          gap: 16,
          minHeight: 140,
        }}>
          <View style={{
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            borderRadius: 20,
            width: 56,
            height: 56,
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.2)',
          }}>
            <action.icon size={28} color={action.color} />
            {action.badge && (
              <View style={{
                position: 'absolute',
                top: -6,
                right: -6,
                backgroundColor: '#FF3B30',
                borderRadius: 12,
                minWidth: 24,
                height: 24,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: 'rgba(0, 0, 0, 0.8)',
              }}>
                <Text style={{
                  color: 'white',
                  fontWeight: '700',
                  fontSize: 11,
                }}>
                  {action.badge}
                </Text>
              </View>
            )}
          </View>
          
          <View style={{alignItems: 'center', gap: 6, flex: 1, justifyContent: 'center'}}>
            <Text style={{
              color: '#FFFFFF',
              fontWeight: '700',
              fontSize: 16,
              textAlign: 'center',
              letterSpacing: -0.2,
            }}>
              {action.title}
            </Text>
            <Text style={{
              color: 'rgba(255, 255, 255, 0.7)',
              fontSize: 13,
              textAlign: 'center',
              fontWeight: '500',
              lineHeight: 16,
            }}>
              {action.subtitle}
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  ), [isTablet, navigation]);

  // Loading state
  if (userQ.isLoading && !userQ.data) {
    return (
      <DecorBackground>
        <View style={{padding: 16, gap: 16}}>
          <View>
            <AppHeader title="Dashboard" edgeOffset={16} />
          </View>
          <CardSkeleton numItems={3} />
        </View>
      </DecorBackground>
    );
  }

  // Error state
  if (userQ.isError && !userQ.data) {
    return (
      <DecorBackground>
        <View style={{padding: 16, gap: 16}}>
          <View>
            <AppHeader title="Dashboard" edgeOffset={16} />
          </View>
          <EmptyState
            title="Unable to load dashboard"
            description="Please check your connection and try again"
            action={{
              label: 'Retry',
              onPress: onRefresh,
              loading: userQ.isFetching,
            }}
          />
        </View>
      </DecorBackground>
    );
  }

  return (
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      
      {/* Apple-Style Header Section */}
      <Animated.View
        entering={FadeInUp.delay(100)}
        style={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 20,
          backgroundColor: 'rgba(0, 0, 0, 0.3)',
        }}
      >
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}>
          <View style={{flex: 1}}>
            <Text style={{
              color: '#FFFFFF',
              fontSize: 34,
              fontWeight: '700',
              letterSpacing: -0.5,
            }}>
              Dashboard
            </Text>
            <Text style={{
              color: 'rgba(255, 255, 255, 0.7)',
              fontSize: 16,
              fontWeight: '400',
              marginTop: 2,
            }}>
              Your academic overview
            </Text>
          </View>
          
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
            <Pressable
              onPress={onRefresh}
              style={({pressed}) => ({
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 20,
                width: 40,
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
                opacity: pressed ? 0.7 : 1,
                transform: [{scale: pressed ? 0.95 : 1}],
              })}
            >
              <RefreshCw size={20} color="#FFFFFF" />
            </Pressable>
            
            <Pressable
              onPress={() => navigation.openDrawer()}
              style={({pressed}) => ({
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 20,
                width: 40,
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
                opacity: pressed ? 0.7 : 1,
                transform: [{scale: pressed ? 0.95 : 1}],
              })}
            >
              <Menu size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </Animated.View>

      <ScrollView
        contentContainerStyle={{paddingBottom: 32}}
        refreshControl={
          <RefreshControl
            refreshing={userQ.isFetching}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >

        {/* Apple-Style Success Banner */}
        {showSuccessBanner && (
          <Animated.View
            entering={bannerVisible ? FadeInUp.springify() : undefined}
            exiting={!bannerVisible ? FadeInUp.duration(200) : undefined}
            style={{paddingHorizontal: 20, marginBottom: 20}}
          >
            <View style={{
              backgroundColor: 'rgba(28, 28, 30, 0.95)',
              borderRadius: 16,
              paddingHorizontal: 20,
              paddingVertical: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderWidth: 1,
              borderColor: 'rgba(52, 199, 89, 0.4)',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 8,
            }}>
              <View style={{
                backgroundColor: 'rgba(52, 199, 89, 0.2)',
                borderRadius: 12,
                width: 32,
                height: 32,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: 'rgba(52, 199, 89, 0.3)',
              }}>
                <Check size={18} color="#34C759" strokeWidth={2.5} />
              </View>
              
              <View style={{flex: 1}}>
                <Text style={{
                  color: '#FFFFFF',
                  fontWeight: '700',
                  fontSize: 16,
                  letterSpacing: -0.2,
                }}>
                  Dashboard Updated
                </Text>
                <Text style={{
                  color: 'rgba(255, 255, 255, 0.7)',
                  fontWeight: '500',
                  fontSize: 14,
                  marginTop: 2,
                }}>
                  Your data has been refreshed
                </Text>
              </View>
              
              <Pressable
                onPress={() => {
                  setBannerVisible(false);
                  setTimeout(() => setShowSuccessBanner(false), 200);
                }}
                style={({pressed}) => ({
                  opacity: pressed ? 0.7 : 1,
                  padding: 8,
                  backgroundColor: pressed ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                  borderRadius: 8,
                })}
              >
                <X size={18} color="rgba(255, 255, 255, 0.7)" strokeWidth={2.5} />
              </Pressable>
            </View>
          </Animated.View>
        )}

        {/* Apple-Style Welcome Card */}
        <Animated.View entering={BounceIn.delay(200)} style={{paddingHorizontal: 20, marginBottom: 16}}>
          <Pressable
            onPress={() => navigation.navigate('Profile')}
            style={({pressed}) => ({
              opacity: pressed ? 0.95 : 1,
              transform: [{scale: pressed ? 0.98 : 1}],
            })}
          >
            <View style={{
              backgroundColor: 'rgba(28, 28, 30, 0.9)',
              borderRadius: 20,
              borderWidth: 1,
              borderColor: 'rgba(58, 58, 60, 0.6)',
              padding: 12,
            }}>
              <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
                {/* AppHeader-style Avatar */}
                <View style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.2)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}>
                  <Text style={{
                    color: 'rgba(255, 255, 255, 0.9)',
                    fontSize: 18,
                    fontWeight: '600',
                  }}>
                    {getInitials(name, 'S')}
                  </Text>
                  
                  {/* Status indicator */}
                  <View style={{
                    position: 'absolute',
                    bottom: 1,
                    right: 1,
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: networkState.isConnected ? '#34C759' : '#FF3B30',
                    borderWidth: 1.5,
                    borderColor: 'rgba(28, 28, 30, 0.9)',
                  }} />
                </View>
                
                <View style={{flex: 1, minWidth: 0}}>
                  <Text style={{
                    color: 'rgba(255, 255, 255, 0.6)',
                    fontWeight: '500',
                    fontSize: 11,
                    marginBottom: 1,
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
                  }}>
                    Welcome back
                  </Text>
                  
                  <Text 
                    style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 16,
                      marginBottom: 1,
                      letterSpacing: -0.2,
                    }}>
                    {name || 'Loading...'}
                  </Text>
                  
                  {section && (
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
                      <View style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        borderRadius: 6,
                        paddingHorizontal: 6,
                        paddingVertical: 3,
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.12)',
                      }}>
                        <Text style={{
                          color: 'rgba(255, 255, 255, 0.7)',
                          fontSize: 9,
                          fontWeight: '500',
                          marginBottom: 0,
                          textTransform: 'uppercase',
                          letterSpacing: 0.5,
                        }}>
                          Section
                        </Text>
                        <Text style={{
                          color: '#FFFFFF',
                          fontSize: 10,
                          fontWeight: '600',
                        }}>
                          {section}
                        </Text>
                      </View>
                      <View style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        borderRadius: 6,
                        paddingHorizontal: 6,
                        paddingVertical: 3,
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.12)',
                      }}>
                        <Text style={{
                          color: 'rgba(255, 255, 255, 0.7)',
                          fontSize: 9,
                          fontWeight: '500',
                          marginBottom: 0,
                          textTransform: 'uppercase',
                          letterSpacing: 0.5,
                        }}>
                          Semester
                        </Text>
                        <Text style={{
                          color: '#FFFFFF',
                          fontSize: 10,
                          fontWeight: '600',
                        }}>
                          {semester}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
                
                <View style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: 14,
                  width: 24,
                  height: 24,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.2)',
                }}>
                  <ChevronRight size={12} color="#FFFFFF" />
                </View>
              </View>
            </View>
          </Pressable>
        </Animated.View>

        {/* Apple-Style Quick Actions Section */}
        <Animated.View entering={ZoomIn.delay(300)} style={{paddingHorizontal: 20, marginBottom: 40}}>
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 28,
          }}>
            <Text style={{
              color: '#FFFFFF',
              fontWeight: '700',
              fontSize: 24,
              letterSpacing: -0.3,
            }}>
              Quick Actions
            </Text>
            
            {significantChanges.length > 0 && (
              <View style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 16,
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <Text style={{
                  color: '#FFFFFF',
                  fontWeight: '700',
                  fontSize: 13,
                }}>
                  {significantChanges.length} Updates
                </Text>
              </View>
            )}
          </View>

          <View style={{gap: 16}}>
            <View style={{flexDirection: 'row', gap: 12}}>
              {quickActions.slice(0, 2).map((action, index) => renderQuickActionCard(action, index))}
            </View>
            <View style={{flexDirection: 'row', gap: 12}}>
              {quickActions.slice(2, 4).map((action, index) => renderQuickActionCard(action, index + 2))}
            </View>
          </View>
        </Animated.View>

        {/* Apple-Style Performance Statistics */}
        {(coursesImproving.length > 0 || coursesDeclining.length > 0 || significantChanges.length > 0) && (
          <Animated.View entering={ZoomIn.delay(400)} style={{paddingHorizontal: 20, marginBottom: 40}}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 28,
            }}>
              <Text style={{
                color: '#FFFFFF',
                fontWeight: '700',
                fontSize: 24,
                letterSpacing: -0.3,
              }}>
                Performance Overview
              </Text>
              
              <View style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 16,
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <Text style={{
                  color: '#FFFFFF',
                  fontWeight: '700',
                  fontSize: 13,
                }}>
                  Live Data
                </Text>
              </View>
            </View>

            <View style={{gap: 20}}>
              <View style={{flexDirection: 'row', gap: 20}}>
                <View style={{
                  flex: 1,
                  backgroundColor: 'rgba(28, 28, 30, 0.8)',
                  borderRadius: 24,
                  borderWidth: 1,
                  borderColor: 'rgba(58, 58, 60, 0.6)',
                  padding: 24,
                  alignItems: 'center',
                  gap: 20,
                }}>
                  <View style={{
                    backgroundColor: 'rgba(44, 44, 46, 0.8)',
                    borderRadius: 20,
                    width: 64,
                    height: 64,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderColor: 'rgba(52, 199, 89, 0.4)',
                  }}>
                    <TrendingUp size={28} color="#34C759" />
                  </View>
                  <View style={{alignItems: 'center'}}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 32,
                      marginBottom: 8,
                      letterSpacing: -0.5,
                    }}>
                      {coursesImproving.length}
                    </Text>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 16,
                      marginBottom: 6,
                      letterSpacing: -0.2,
                    }}>
                      Improving
                    </Text>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontSize: 14,
                      textAlign: 'center',
                      fontWeight: '500',
                      lineHeight: 18,
                    }}>
                      courses trending up
                    </Text>
                  </View>
                </View>

                <View style={{
                  flex: 1,
                  backgroundColor: 'rgba(28, 28, 30, 0.8)',
                  borderRadius: 24,
                  borderWidth: 1,
                  borderColor: 'rgba(58, 58, 60, 0.6)',
                  padding: 24,
                  alignItems: 'center',
                  gap: 20,
                }}>
                  <View style={{
                    backgroundColor: 'rgba(44, 44, 46, 0.8)',
                    borderRadius: 20,
                    width: 64,
                    height: 64,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderColor: 'rgba(255, 149, 0, 0.4)',
                  }}>
                    <AlertTriangle size={28} color="#FF9500" />
                  </View>
                  <View style={{alignItems: 'center'}}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 32,
                      marginBottom: 8,
                      letterSpacing: -0.5,
                    }}>
                      {coursesDeclining.length}
                    </Text>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 16,
                      marginBottom: 6,
                      letterSpacing: -0.2,
                    }}>
                      Need Attention
                    </Text>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontSize: 14,
                      textAlign: 'center',
                      fontWeight: '500',
                      lineHeight: 18,
                    }}>
                      courses declining
                    </Text>
                  </View>
                </View>
              </View>

              <View style={{
                backgroundColor: 'rgba(28, 28, 30, 0.8)',
                borderRadius: 24,
                borderWidth: 1,
                borderColor: 'rgba(58, 58, 60, 0.6)',
                padding: 24,
              }}>
                <View style={{flexDirection: 'row', alignItems: 'center', gap: 20}}>
                  <View style={{
                    backgroundColor: 'rgba(44, 44, 46, 0.8)',
                    borderRadius: 20,
                    width: 64,
                    height: 64,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderColor: 'rgba(0, 122, 255, 0.4)',
                  }}>
                    <Bell size={28} color="#007AFF" />
                  </View>
                  <View style={{flex: 1}}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 32,
                      marginBottom: 8,
                      letterSpacing: -0.5,
                    }}>
                      {significantChanges.length}
                    </Text>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 16,
                      marginBottom: 6,
                      letterSpacing: -0.2,
                    }}>
                      Recent Changes
                    </Text>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontSize: 14,
                      fontWeight: '500',
                      lineHeight: 18,
                    }}>
                      attendance updates detected
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Apple-Style Recent Updates Section */}
        {significantChanges.length > 0 && (
          <Animated.View entering={ZoomIn.delay(500)} style={{paddingHorizontal: 20}}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 28,
            }}>
              <Text style={{
                color: '#FFFFFF',
                fontWeight: '700',
                fontSize: 24,
                letterSpacing: -0.3,
              }}>
                Recent Updates
              </Text>
              
              <View style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 16,
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <Text style={{
                  color: '#FFFFFF',
                  fontWeight: '700',
                  fontSize: 13,
                }}>
                  {significantChanges.length} Items
                </Text>
              </View>
            </View>

            <View style={{
              backgroundColor: 'rgba(28, 28, 30, 0.8)',
              borderRadius: 24,
              borderWidth: 1,
              borderColor: 'rgba(58, 58, 60, 0.6)',
              padding: 24,
            }}>
              <View style={{gap: 20}}>
                {significantChanges.slice(0, 4).map((change, idx) => (
                  <Animated.View
                    key={idx}
                    entering={SlideInRight.delay(idx * 100)}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 20,
                      paddingHorizontal: 24,
                      backgroundColor: 'rgba(44, 44, 46, 0.6)',
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: 'rgba(58, 58, 60, 0.4)',
                    }}
                  >
                    <View style={{flex: 1}}>
                      <View style={{flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 8}}>
                        <View style={{
                          backgroundColor: 'rgba(44, 44, 46, 0.8)',
                          borderRadius: 16,
                          width: 48,
                          height: 48,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: 2,
                          borderColor: 'rgba(0, 122, 255, 0.4)',
                        }}>
                          <GraduationCap size={20} color="#007AFF" />
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={{
                            color: '#FFFFFF',
                            fontWeight: '700',
                            fontSize: 17,
                            marginBottom: 6,
                            letterSpacing: -0.2,
                          }}>
                            {change.courseCode}
                            {change.courseSlot === 'LAB' && (
                              <Text style={{color: 'rgba(255, 255, 255, 0.7)', fontSize: 13, fontWeight: '600'}}> (Lab)</Text>
                            )}
                            {change.courseSlot === 'THEORY' && (
                              <Text style={{color: 'rgba(255, 255, 255, 0.7)', fontSize: 13, fontWeight: '600'}}> (Theory)</Text>
                            )}
                          </Text>
                          <Text style={{
                            color: 'rgba(255, 255, 255, 0.7)',
                            fontSize: 14,
                            fontWeight: '500',
                            lineHeight: 18,
                          }}>
                            {change.courseTitle}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <View style={{
                      backgroundColor: 'rgba(44, 44, 46, 0.8)',
                      borderRadius: 16,
                      paddingHorizontal: 20,
                      paddingVertical: 12,
                      borderWidth: 2,
                      borderColor: change.changeType === 'increased' ? 'rgba(52, 199, 89, 0.4)' : 'rgba(255, 149, 0, 0.4)',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                    }}>
                      {change.changeType === 'increased' ? (
                        <TrendingUp size={18} color="#34C759" />
                      ) : (
                        <TrendingDown size={18} color="#FF9500" />
                      )}
                      <Text style={{
                        color: '#FFFFFF',
                        fontWeight: '700',
                        fontSize: 15,
                        letterSpacing: -0.2,
                      }}>
                        {change.changeType === 'increased' ? '+' : ''}{change.percentageChange.toFixed(1)}%
                      </Text>
                    </View>
                  </Animated.View>
                ))}

                {significantChanges.length > 4 && (
                  <Pressable
                    onPress={() => navigation.navigate('Attendance')}
                    style={({pressed}) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingVertical: 20,
                      gap: 12,
                      backgroundColor: pressed
                        ? 'rgba(44, 44, 46, 0.8)'
                        : 'rgba(44, 44, 46, 0.6)',
                      borderRadius: 20,
                      borderWidth: 2,
                      borderColor: pressed
                        ? 'rgba(0, 122, 255, 0.6)'
                        : 'rgba(0, 122, 255, 0.4)',
                      opacity: pressed ? 0.9 : 1,
                    })}
                  >
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 16,
                      letterSpacing: -0.2,
                    }}>
                      View {significantChanges.length - 4} more changes
                    </Text>
                    <ChevronRight size={18} color="#FFFFFF" />
                  </Pressable>
                )}
              </View>
            </View>
          </Animated.View>
        )}
      </ScrollView>

      {/* Subtle Apple-style toast notification */}
      {snackVisible && (
        <Animated.View 
          entering={SlideInDown.duration(300).springify()}
          exiting={FadeOut.duration(200)}
          style={{
            position: 'absolute',
            top: 100,
            left: APPLE_SPACING.xl,
            right: APPLE_SPACING.xl,
            zIndex: 1000,
          }}
        >
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: APPLE_SPACING.lg,
            paddingVertical: APPLE_SPACING.md,
            backgroundColor: appleColors.cardBackground,
            borderRadius: APPLE_RADIUS.xl,
            borderWidth: 0.5,
            borderColor: appleColors.cardBorder,
          }}>
            <View style={{marginRight: APPLE_SPACING.sm}}>
              {snackType === 'success' ? (
                <CheckCircle size={16} color={appleColors.success} />
              ) : snackType === 'error' ? (
                <AlertCircle size={16} color={appleColors.error} />
              ) : snackType === 'warning' ? (
                <AlertTriangle size={16} color={appleColors.warning} />
              ) : (
                <Info size={16} color={appleColors.info} />
              )}
            </View>
            <Text style={{
              ...APPLE_TYPOGRAPHY.footnote,
              color: appleColors.label,
              flex: 1,
            }}>
              {snackMsg}
            </Text>
          </View>
        </Animated.View>
      )}
    </DecorBackground>
  );
}

// Wrap with error boundary
export default function DashboardScreen(): React.JSX.Element {
  return (
    <ErrorBoundary>
      <DashboardScreenInner />
    </ErrorBoundary>
  );
}


