import React, {useState, useCallback} from 'react';
import {View, ScrollView, Alert, StatusBar} from 'react-native';
import Animated, {FadeInUp} from 'react-native-reanimated';
import {
  List,
  Text,
  useTheme,
  Switch,
  Button,
  Divider,
  Chip,
  Card,
} from 'react-native-paper';
import {
  AppHeader,
  DecorBackground,
  GlassCard,
  ErrorBoundary,
  LoadingOverlay,
  StatusBanner,
} from '@components';
import {useAuth} from '@state/auth/AuthContext';
import {AcademiaApi} from '@api/client';
import {formatAge} from '@utils/time';
import {categorizeError, logError, getErrorMessage} from '@utils/errorHandling';
import {
  Settings,
  Bell,
  Trash2,
  Download,
  Info,
  Shield,
  Database,
  Wifi,
} from 'lucide-react-native';

function SettingsScreenInner(): React.JSX.Element {
  const theme = useTheme();
  const {logout, cookies} = useAuth();
  const [loading, setLoading] = useState(false);
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<Record<string, {age: number; size: number}>>({});
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Load cache information
  const loadCacheInfo = useCallback(async () => {
    if (!cookies) return;
    try {
      const info = await AcademiaApi.getCacheInfo(cookies);
      setCacheInfo(info);
    } catch (error) {
      console.warn('Failed to load cache info:', error);
    }
  }, [cookies]);

  React.useEffect(() => {
    loadCacheInfo();
  }, [loadCacheInfo]);

  // Clear cache handler
  const handleClearCache = useCallback(async () => {
    Alert.alert(
      'Clear Cache',
      'This will remove all cached data and may require re-downloading information. Continue?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await AcademiaApi.clearCache(cookies || undefined);
              setCacheInfo({});
              setShowSuccessBanner(true);
              setTimeout(() => setShowSuccessBanner(false), 3000);
            } catch (error) {
              const appError = categorizeError(error, 'SettingsScreen.clearCache');
              logError(appError);
              Alert.alert('Error', getErrorMessage(appError));
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  }, [cookies]);

  // Logout handler
  const handleLogout = useCallback(() => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: logout,
        },
      ]
    );
  }, [logout]);

  // Calculate total cache size
  const totalCacheSize = Object.values(cacheInfo).reduce(
    (total, info) => total + info.size,
    0
  );

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };



  return (
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* Apple-Style Header - Fixed at Top */}
      <Animated.View 
        entering={FadeInUp.delay(100)}
        style={{paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16}}
      >
        <View>
          <AppHeader title="Settings" edgeOffset={16} />
        </View>
      </Animated.View>

      <ScrollView contentContainerStyle={{padding: 16, gap: 16}}>

        {/* Success Banner */}
        <StatusBanner
          type="success"
          title="Cache cleared successfully"
          visible={showSuccessBanner}
          onDismiss={() => setShowSuccessBanner(false)}
        />

        {/* Notifications Section */}
        <GlassCard>
          <View style={{gap: 8}}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8}}>
              <View style={{
                backgroundColor: theme.colors.primaryContainer,
                borderRadius: 8,
                padding: 8,
              }}>
                <Bell size={20} color={theme.colors.onPrimaryContainer} />
              </View>
              <Text variant="titleMedium" style={{flex: 1, fontWeight: '600'}}>
                Notifications
              </Text>
            </View>

            <List.Item
              title="Push Notifications"
              description="Receive attendance and schedule updates"
              right={() => (
                <Switch
                  value={notificationsEnabled}
                  onValueChange={setNotificationsEnabled}
                />
              )}
            />

            <List.Item
              title="Auto Refresh"
              description="Automatically check for updates"
              right={() => (
                <Switch
                  value={autoRefresh}
                  onValueChange={setAutoRefresh}
                />
              )}
            />
          </View>
        </GlassCard>

        {/* Cache Management */}
        <GlassCard>
          <View style={{gap: 12}}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8}}>
              <View style={{
                backgroundColor: 'rgba(34, 197, 94, 0.2)',
                borderRadius: 8,
                padding: 8,
              }}>
                <Database size={20} color="#22C55E" />
              </View>
              <Text variant="titleMedium" style={{flex: 1, fontWeight: '600'}}>
                Storage & Cache
              </Text>
              <Chip mode="outlined" compact>
                {formatBytes(totalCacheSize)}
              </Chip>
            </View>

            {Object.entries(cacheInfo).map(([key, info]) => (
              <Card key={key} mode="outlined" style={{borderColor: 'rgba(255,255,255,0.1)'}}>
                <Card.Content style={{padding: 12}}>
                  <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                    <View>
                      <Text variant="bodyMedium" style={{fontWeight: '600', textTransform: 'capitalize'}}>
                        {key}
                      </Text>
                      <Text variant="bodySmall" style={{opacity: 0.7}}>
                        Updated {formatAge(info.age)} ago
                      </Text>
                    </View>
                    <Text variant="bodySmall" style={{color: theme.colors.primary}}>
                      {formatBytes(info.size)}
                    </Text>
                  </View>
                </Card.Content>
              </Card>
            ))}

            <Button
              mode="outlined"
              onPress={handleClearCache}
              icon={() => <Trash2 size={16} color={theme.colors.onSurface} />}
              style={{marginTop: 8}}
              disabled={loading || totalCacheSize === 0}>
              Clear All Cache
            </Button>
          </View>
        </GlassCard>

        {/* App Information */}
        <GlassCard>
          <View style={{gap: 8}}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8}}>
              <View style={{
                backgroundColor: 'rgba(59, 130, 246, 0.2)',
                borderRadius: 8,
                padding: 8,
              }}>
                <Info size={20} color="#3B82F6" />
              </View>
              <Text variant="titleMedium" style={{flex: 1, fontWeight: '600'}}>
                App Information
              </Text>
            </View>

            <List.Item
              title="Version"
              description="v1.0.0"
              left={() => <List.Icon icon="information-outline" />}
            />

            <List.Item
              title="Privacy Policy"
              description="Learn how we protect your data"
              left={() => <List.Icon icon="shield-check-outline" />}
              right={() => <List.Icon icon="chevron-right" />}
            />

            <List.Item
              title="About"
              description="Learn more about Acadion"
              left={() => <List.Icon icon="help-circle-outline" />}
              right={() => <List.Icon icon="chevron-right" />}
            />
          </View>
        </GlassCard>

        {/* Account Actions */}
        <GlassCard>
          <View style={{gap: 12}}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8}}>
              <View style={{
                backgroundColor: 'rgba(239, 68, 68, 0.2)',
                borderRadius: 8,
                padding: 8,
              }}>
                <Shield size={20} color="#EF4444" />
              </View>
              <Text variant="titleMedium" style={{flex: 1, fontWeight: '600'}}>
                Account
              </Text>
            </View>

            <Button
              mode="contained"
              onPress={handleLogout}
              icon="logout"
              buttonColor={theme.colors.error}
              textColor={theme.colors.onError}
              style={{borderRadius: 12}}>
              Sign Out
            </Button>
          </View>
        </GlassCard>
      </ScrollView>

      <LoadingOverlay visible={loading} message="Clearing cache..." />
    </DecorBackground>
  );
}

export default function SettingsScreen(): React.JSX.Element {
  return (
    <ErrorBoundary>
      <SettingsScreenInner />
    </ErrorBoundary>
  );
}
