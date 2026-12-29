import React from 'react';
import { Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { ErrorBoundary } from '../../components/ErrorBoundary';

// expo-linear-gradient needs native modules; stub it for Jest
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (props: any) => <View {...props} /> };
});

let shouldThrow = true;
function Bomb() {
  if (shouldThrow) throw new Error('boom');
  return <Text>fine</Text>;
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    shouldThrow = true;
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('shows the friendly crash screen and recovers on Try Again', () => {
    const { getByText, getByTestId, queryByText } = render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    );
    expect(getByText('Something went wrong')).toBeTruthy();
    expect(getByText('The app ran into an issue. Please try again.')).toBeTruthy();
    shouldThrow = false;
    fireEvent.press(getByTestId('error-boundary-retry'));
    expect(queryByText('Something went wrong')).toBeNull();
    expect(getByText('fine')).toBeTruthy();
  });
});
