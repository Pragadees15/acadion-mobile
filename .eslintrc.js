module.exports = {
  root: true,
  extends: ['@react-native'],
  ignorePatterns: ['node_modules/', 'android/', 'ios/'],
  rules: {
    'react-native/no-inline-styles': 'off',
    curly: 'off',
    'prettier/prettier': 'off',
    '@typescript-eslint/no-unused-vars': 'off',
    'react/no-unstable-nested-components': 'off',
    'react-hooks/exhaustive-deps': 'off',
  },
  overrides: [
    {
      files: ['*.ts', '*.tsx', '*.js', '*.jsx'],
      rules: {
        'react-native/no-inline-styles': 'off',
        curly: 'off',
        'prettier/prettier': 'off',
        '@typescript-eslint/no-unused-vars': 'off',
        'react/no-unstable-nested-components': 'off',
        'react-hooks/exhaustive-deps': 'off',
      },
    },
    {
      files: ['jest.setup.js', '__tests__/**/*.*'],
      env: {jest: true, 'jest/globals': true},
      rules: {
        'no-undef': 'off',
      },
    },
  ],
};
