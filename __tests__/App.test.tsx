/**
 * @format
 */

import 'react-native';
import React from 'react';

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    NavigationContainer: ({children}: any) => <>{children}</>,
  };
});

jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => {
    const Navigator = ({children}: any) => <>{children}</>;
    const Screen = ({children}: any) => <>{children}</>;
    return {Navigator, Screen};
  },
}));

jest.mock('@react-navigation/bottom-tabs', () => ({
  createBottomTabNavigator: () => {
    const Navigator = ({children}: any) => <>{children}</>;
    const Screen = ({children}: any) => <>{children}</>;
    return {Navigator, Screen};
  },
}));

jest.mock('../src/screens/auth/LoginScreen', () => () => null);
jest.mock('../src/screens/dashboard/DashboardScreen', () => () => null);
jest.mock('../src/screens/attendance/AttendanceScreen', () => () => null);
jest.mock('../src/screens/timetable/TimetableScreen', () => () => null);
jest.mock('../src/screens/marks/MarksScreen', () => () => null);
jest.mock('../src/screens/profile/ProfileScreen', () => () => null);

import App from '../App';

// Note: import explicitly to use the types shipped with jest.
import {it} from '@jest/globals';

// Note: test renderer must be required after react-native.
import renderer from 'react-test-renderer';

it('renders without crashing', () => {
  renderer.create(<App />);
});
