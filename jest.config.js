module.exports = {
  preset: 'react-native',
  transformIgnorePatterns: ['node_modules/(?!(react-native|@react-native|@react-navigation|react-native-vector-icons)/)'],
  moduleNameMapper: {
    '\\.(gif|ttf|eot|svg|png|jpg|jpeg)$': '<rootDir>/__mocks__/fileMock.js',
    '^react-native-vector-icons/(.*)$': '<rootDir>/__mocks__/vectorIconsMock.js',
  },
  setupFiles: ['<rootDir>/jest.setup.js'],
};
