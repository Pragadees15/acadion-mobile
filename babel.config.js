module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        root: ['./'],
        alias: {
          '@api': './src/api',
          '@screens': './src/screens',
          '@state': './src/state',
          '@components': './src/components',
          '@theme': './src/theme',
          '@utils': './src/utils',
        },
      },
    ],
    // Reanimated plugin has to be listed last
    'react-native-reanimated/plugin',
  ].filter(Boolean),
};
