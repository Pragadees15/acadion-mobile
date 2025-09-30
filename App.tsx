import React, {useMemo} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createDrawerNavigator} from '@react-navigation/drawer';
import {Provider as PaperProvider, useTheme} from 'react-native-paper';
import {useWindowDimensions, View} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Screens
import LoginScreen from './src/screens/auth/LoginScreen';
import DashboardScreen from './src/screens/dashboard/DashboardScreen';
import AttendanceScreen from './src/screens/attendance/AttendanceScreen';
import TimetableScreen from './src/screens/timetable/TimetableScreen';
import OptimizedCalendarScreen from './src/screens/calendar/OptimizedCalendarScreen';
import MarksScreen from './src/screens/marks/MarksScreen';
import ProfileScreen from './src/screens/profile/ProfileScreen';
import NotificationSettingsScreen from './src/screens/settings/NotificationSettingsScreen';
// import NotificationTestScreen from './src/screens/settings/NotificationTestScreen'; // Removed - testing complete
import CoursesScreen from './src/screens/courses/CoursesScreen';
import MarginCalculatorScreen from './src/screens/attendance/MarginCalculatorScreen';
import CustomDrawerContent from './src/navigation/CustomDrawerContent';
import {AnimatedSplash} from '@components';
import QueryProvider from './src/state/query/QueryProvider';

// Context
import {AuthProvider, useAuth} from './src/state/auth/AuthContext';
import {darkTheme, getNavigationTheme} from '@theme';

const Stack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();

function SplashIntro(): React.JSX.Element { return <AnimatedSplash title="Acadion" subtitle="Loading your experience" />; }

function AppDrawer(): React.JSX.Element {
  const theme = useTheme();
  const {width} = useWindowDimensions();
  const isPermanent = width >= 900;
  return (
    <Drawer.Navigator
      screenOptions={{
        headerShown: false,
        drawerType: isPermanent ? 'permanent' : 'front',
        swipeEnabled: !isPermanent,
        swipeEdgeWidth: Math.min(80, Math.max(20, Math.floor(width * 0.15))),
        drawerActiveTintColor: '#007AFF',
        drawerInactiveTintColor: 'rgba(255, 255, 255, 0.6)',
        unmountOnBlur: false,
        drawerStyle: {
          width: Math.min(280, Math.max(260, Math.floor(width * 0.65))),
          backgroundColor: '#000000',
          borderRightWidth: 1,
          borderRightColor: 'rgba(255, 255, 255, 0.1)',
        },
        sceneContainerStyle: {backgroundColor: theme.colors.background},
        drawerItemStyle: {
          marginHorizontal: 16,
          marginVertical: 2,
          borderRadius: 12,
          paddingVertical: 4,
          paddingHorizontal: 8,
        },
        drawerLabelStyle: {
          fontSize: 14,
          fontWeight: '600',
          marginLeft: -8,
        },
        drawerActiveBackgroundColor: 'rgba(96, 165, 250, 0.15)',
        drawerInactiveBackgroundColor: 'transparent',
      }}
      drawerContent={props => <CustomDrawerContent {...props} />}
    >
      <Drawer.Screen 
        name="Dashboard" 
        component={DashboardScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="view-dashboard-outline" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
      <Drawer.Screen 
        name="Attendance" 
        component={AttendanceScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="account-check-outline" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
      <Drawer.Screen 
        name="75% Calculator" 
        component={MarginCalculatorScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="calculator-variant" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
      <Drawer.Screen 
        name="Courses" 
        component={CoursesScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="book-outline" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
      <Drawer.Screen 
        name="Timetable" 
        component={TimetableScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="calendar-month-outline" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
      <Drawer.Screen 
        name="Calendar" 
        component={OptimizedCalendarScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="calendar-month" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
      <Drawer.Screen 
        name="Marks" 
        component={MarksScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="chart-bar" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
      <Drawer.Screen 
        name="Profile" 
        component={ProfileScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="account-circle-outline" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
      <Drawer.Screen 
        name="Notifications" 
        component={NotificationSettingsScreen} 
        options={{
          drawerIcon: p => (
            <View style={{
              backgroundColor: p.focused ? 'rgba(96, 165, 250, 0.2)' : 'transparent',
              borderRadius: 6,
              padding: 3,
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon name="bell-outline" size={20} color={p.color as string} />
            </View>
          )
        }} 
      />
    </Drawer.Navigator>
  );
}

function RootNavigator(): React.JSX.Element | null {
  const {isAuthenticated, isRestoring} = useAuth();
  if (isRestoring) return <SplashIntro />;
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      {isAuthenticated ? (
        <Stack.Screen name="MainDrawer" component={AppDrawer} />
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
}

function App(): React.JSX.Element {
  const paperTheme = useMemo(() => darkTheme, []);
  const navTheme = useMemo(() => getNavigationTheme(paperTheme), [paperTheme]);

  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <NavigationContainer theme={navTheme}>
          <AuthProvider>
            <QueryProvider>
              <RootNavigator />
            </QueryProvider>
          </AuthProvider>
        </NavigationContainer>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

export default App;
