module.exports = {
  preset: '@react-native/jest-preset',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  transform: {
    '^.+\\.(js|jsx|ts|tsx)$': 'babel-jest',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(expo-keep-awake|expo-audio|expo-mail-composer|expo-store-review|expo-linear-gradient|expo-font|@expo-google-fonts|expo-modules-core|@expo|expo|react-native|@react-native|@react-native-community)/)',
  ],
  moduleNameMapper: {
    '^expo-blur$': '<rootDir>/src/__mocks__/expo-blur.js',
    '\\.(mp3|wav|ogg)$': '<rootDir>/src/__mocks__/fileMock.js',
  },
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.ts'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/__mocks__/**',
    '!src/__tests__/**',
  ],
};
