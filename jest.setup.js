import 'react-native-gesture-handler/jestSetup';

// Mock reanimated
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

// Silence reanimated error message
global.__reanimatedWorkletInit = () => {};

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

// Mock RN Navigation native deps
jest.mock('react-native/Libraries/Animated/NativeAnimatedHelper');


