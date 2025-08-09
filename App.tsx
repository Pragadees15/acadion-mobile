import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {Provider as PaperProvider, useTheme} from 'react-native-paper';
import {useColorScheme} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Screens
import LoginScreen from './src/screens/auth/LoginScreen';
import DashboardScreen from './src/screens/dashboard/DashboardScreen';
import AttendanceScreen from './src/screens/attendance/AttendanceScreen';
import TimetableScreen from './src/screens/timetable/TimetableScreen';
import MarksScreen from './src/screens/marks/MarksScreen';
import ProfileScreen from './src/screens/profile/ProfileScreen';

// Context
import {AuthProvider, useAuth} from './src/state/auth/AuthContext';
import {darkTheme, lightTheme, getNavigationTheme} from '@theme';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

function AppTabs(): React.JSX.Element {
  const theme = useTheme();
  return (
    <Tabs.Navigator
      screenOptions={({route}) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarLabelStyle: {fontSize: 12, marginBottom: 2},
        tabBarStyle: {height: 60},
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onSurfaceDisabled,
        tabBarIcon: ({color, size}) => {
          const nameMap: Record<string, string> = {
            Dashboard: 'view-dashboard-outline',
            Attendance: 'account-check-outline',
            Timetable: 'calendar-month-outline',
            Marks: 'chart-bar',
            Profile: 'account-circle-outline',
          };
          const iconName = nameMap[route.name] ?? 'circle-outline';
          return <Icon name={iconName} size={size} color={color} />;
        },
      })}>
      <Tabs.Screen name="Dashboard" component={DashboardScreen} />
      <Tabs.Screen name="Attendance" component={AttendanceScreen} />
      <Tabs.Screen name="Timetable" component={TimetableScreen} />
      <Tabs.Screen name="Marks" component={MarksScreen} />
      <Tabs.Screen name="Profile" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}

function RootNavigator(): React.JSX.Element {
  const {isAuthenticated} = useAuth();
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      {isAuthenticated ? (
        <Stack.Screen name="MainTabs" component={AppTabs} />
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
}

function App(): React.JSX.Element {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const paperTheme = isDark ? darkTheme : lightTheme;
  const navTheme = getNavigationTheme(paperTheme);

  return (
    <PaperProvider theme={paperTheme}>
      <NavigationContainer theme={navTheme}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </NavigationContainer>
    </PaperProvider>
  );
}

export default App;
