// Jest setup file
import '@testing-library/react-native';

// Silence console.log in tests unless debugging
if (process.env.DEBUG !== 'true') {
  jest.spyOn(console, 'log').mockImplementation(() => {});
}
