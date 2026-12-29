import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import SetupScreen from '../../screens/SetupScreen';

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (props: any) => <View {...props} /> };
});
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    seekTo: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  })),
}));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: { Medium: 'medium' } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-draggable-flatlist', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ data, renderItem }: any) => (
      <View>{data.map((item: any) => <View key={item.id}>{renderItem({ item, drag: jest.fn(), isActive: false })}</View>)}</View>
    ),
    ScaleDecorator: ({ children }: any) => children,
  };
});
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: ({ children }: any) => <View>{children}</View> };
});
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View } };
});

const mockSavePlayers = jest.fn();
const mockPlayers = [{ id: '1', name: 'Maya', order: 0, color: '#FF5252' }];
jest.mock('../../hooks/useStorage', () => ({
  useStorage: () => ({
    loadPlayers: jest.fn().mockResolvedValue(mockPlayers),
    savePlayers: mockSavePlayers,
    loadLastDuration: jest.fn().mockResolvedValue(null),
    saveLastDuration: jest.fn(),
    loadSoundPreference: jest.fn().mockResolvedValue(null),
    saveSoundPreference: jest.fn(),
  }),
}));

jest.mock('../../hooks/useReviewPrompt', () => ({
  useReviewPrompt: () => ({ checkAndPromptReview: jest.fn(), isLoaded: false }),
}));

const navigation: any = { navigate: jest.fn() };

describe('SetupScreen', () => {
  beforeEach(() => {
    navigation.navigate.mockClear();
  });

  it('renders all controls with their testIDs', async () => {
    const { getByTestId, getByText } = render(<SetupScreen navigation={navigation} route={{} as any} />);
    for (const id of [
      'settings-button', 'setup-add-button', 'setup-name-input', 'setup-preset-10m', 'setup-preset-1m',
      'setup-preset-30s', 'setup-preset-5m', 'setup-sound-link', 'setup-start-button',
      'setup-timer-display', 'setup-timer-input',
    ]) {
      expect(getByTestId(id)).toBeTruthy();
    }
    expect(getByText('Turn length (tap the numbers)')).toBeTruthy();
    await waitFor(() => expect(getByText('Maya')).toBeTruthy());
  });

  it('sets a preset and starts the timer with the loaded names', async () => {
    const { getByTestId, getByText } = render(<SetupScreen navigation={navigation} route={{} as any} />);
    await waitFor(() => getByText('Maya'));
    fireEvent.press(getByTestId('setup-preset-5m'));
    fireEvent.press(getByTestId('setup-start-button'));
    await waitFor(() =>
      expect(navigation.navigate).toHaveBeenCalledWith('Timer', expect.objectContaining({ turnDuration: 300 }))
    );
  });

  it('opens the jingle picker', () => {
    const { getByTestId, getByText } = render(<SetupScreen navigation={navigation} route={{} as any} />);
    fireEvent.press(getByTestId('setup-sound-link'));
    expect(getByText('Select Jingle')).toBeTruthy();
  });

  it('start and sound buttons are icon-only with accessibility labels', () => {
    const { getByTestId, getByLabelText, queryByText } = render(<SetupScreen navigation={navigation} route={{} as any} />);
    expect(getByLabelText('Start Timer')).toBe(getByTestId('setup-start-button'));
    expect(getByLabelText('Alert Sound')).toBe(getByTestId('setup-sound-link'));
    expect(queryByText('Start Timer')).toBeNull();
    expect(queryByText('Alert Sound')).toBeNull();
  });

  describe('renaming a kid', () => {
    const open = async () => {
      const utils = render(<SetupScreen navigation={navigation} route={{} as any} />);
      await waitFor(() => utils.getByText('Maya'));
      fireEvent.press(utils.getByLabelText('Maya, edit name and color'));
      return utils;
    };

    beforeEach(() => mockSavePlayers.mockClear());

    it('prefills the current name', async () => {
      const { getByTestId } = await open();
      expect(getByTestId('setup-edit-name-input').props.value).toBe('Maya');
    });

    it('saves a trimmed new name and persists it', async () => {
      const { getByTestId, getByText, queryByText } = await open();
      fireEvent.changeText(getByTestId('setup-edit-name-input'), '  Mia  ');
      fireEvent.press(getByTestId('setup-edit-name-save'));
      await waitFor(() => expect(getByText('Mia')).toBeTruthy());
      expect(queryByText('Maya')).toBeNull();
      expect(mockSavePlayers).toHaveBeenCalledWith([expect.objectContaining({ id: '1', name: 'Mia', color: '#FF5252' })]);
    });

    it('keeps the old name when the new one is empty', async () => {
      const { getByTestId, getByText } = await open();
      fireEvent.changeText(getByTestId('setup-edit-name-input'), '   ');
      fireEvent.press(getByTestId('setup-edit-name-save'));
      await waitFor(() => expect(getByText('Maya')).toBeTruthy());
      expect(mockSavePlayers).toHaveBeenCalledWith([expect.objectContaining({ name: 'Maya' })]);
    });

    it('still changes color with one tap', async () => {
      const { getAllByLabelText } = await open();
      const target = getAllByLabelText(/^Color /).find((el) => el.props.accessibilityLabel !== 'Color #FF5252')!;
      const color = target.props.accessibilityLabel.replace('Color ', '');
      fireEvent.press(target);
      expect(mockSavePlayers).toHaveBeenCalledWith([expect.objectContaining({ name: 'Maya', color })]);
    });
  });
});
