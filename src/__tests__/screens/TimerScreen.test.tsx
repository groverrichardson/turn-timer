import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';
import TimerScreen from '../../screens/TimerScreen';

// Mock dependencies
jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (C: unknown) => C },
    useSharedValue: (v: number) => ({ value: v }),
    useAnimatedStyle: (fn: () => object) => fn(),
    useAnimatedProps: (fn: () => object) => fn(),
    useFrameCallback: () => {},
    cancelAnimation: () => {},
    withTiming: (v: number) => v,
    withDelay: (_ms: number, v: number) => v,
    interpolateColor: (_t: number, _i: number[], o: string[]) => o[0],
    Easing: { bezier: () => (x: number) => x, linear: (x: number) => x, out: () => (x: number) => x, quad: (x: number) => x },
  };
});
jest.mock('react-native-svg', () => {
  const { View } = require('react-native');
  const C = (props: object) => <View {...props} />;
  return { __esModule: true, default: C, Svg: C, Circle: C, Defs: C, Path: C, RadialGradient: C, Stop: C };
});
jest.mock('expo-keep-awake', () => ({
  useKeepAwake: jest.fn(),
}));
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({
    loop: false,
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
  })),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
let mockBufferSeconds = 0;
jest.mock('../../hooks/useStorage', () => ({
  useStorage: () => ({
    loadTurnSettings: jest.fn(() => Promise.resolve({ autoAdvance: false, bufferSeconds: mockBufferSeconds })),
  }),
}));

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

const mockNavigation = {
  navigate: mockNavigate,
  goBack: mockGoBack,
  addListener: jest.fn(),
  removeListener: jest.fn(),
  reset: jest.fn(),
  setOptions: jest.fn(),
  dispatch: jest.fn(),
  isFocused: jest.fn(() => true),
  canGoBack: jest.fn(() => true),
};

const mockRoute = {
  key: 'test-key',
  name: 'Timer',
  params: {
    playerCount: 2,
    turnDuration: 60,
    players: [
      { name: 'Player 1', color: '#FF6B6B' },
      { name: 'Player 2', color: '#4ECDC4' },
    ],
  },
};

describe('TimerScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useWindowDimensions as jest.Mock).mockReturnValue({
      width: 375,
      height: 812,
    });
  });

  it('should render control buttons in bottom 18% of screen with full width', () => {
    const { getByTestId } = render(
      <TimerScreen navigation={mockNavigation as any} route={mockRoute as any} />
    );

    const controlsContainer = getByTestId('controls-container');
    const styles = controlsContainer.props.style;

    // Calculate expected height (18% of screen)
    const expectedHeight = 812 * 0.18; // 146

    // Flatten styles if it's an array
    const flatStyles = Array.isArray(styles)
      ? styles.reduce((acc, style) => ({ ...acc, ...style }), {})
      : styles;

    // Assert bottom 18% positioning
    expect(flatStyles.height).toBe(expectedHeight);
    expect(flatStyles.bottom).toBe(0);
    expect(flatStyles.left).toBe(0);

    // Assert full width (using left: 0, right: 0 pattern)
    expect(flatStyles.left).toBe(0);
    expect(flatStyles.right).toBe(0);
  });

  it('keeps all existing testIDs and shows paused play button instead of pause', () => {
    const { getByTestId, queryByTestId } = render(
      <TimerScreen navigation={mockNavigation as any} route={mockRoute as any} />
    );
    ['timer-player-name', 'timer-countdown', 'controls-container', 'timer-exit-button', 'timer-reset-button', 'timer-pause-button', 'timer-next-button'].forEach((id) =>
      expect(getByTestId(id)).toBeTruthy()
    );
    expect(getByTestId('timer-countdown').props.children).toBe('1:00');
    fireEvent.press(getByTestId('timer-pause-button'));
    // still exactly one pause/play control (the big play button)
    expect(getByTestId('timer-pause-button')).toBeTruthy();
    expect(queryByTestId('timer-buffer-skip')).toBeNull();
  });

  it('has no "minutes left"/"seconds left" pill while running', () => {
    const { queryByText } = render(
      <TimerScreen navigation={mockNavigation as any} route={mockRoute as any} />
    );
    expect(queryByText('minutes left')).toBeNull();
    expect(queryByText('seconds left')).toBeNull();
  });

  it('toggles the same pause control between Pause and Resume and keeps name/time', () => {
    const { getByTestId, getByLabelText, queryByLabelText } = render(
      <TimerScreen navigation={mockNavigation as any} route={mockRoute as any} />
    );
    expect(getByLabelText('Pause')).toBeTruthy();
    fireEvent.press(getByTestId('timer-pause-button'));
    expect(getByLabelText('Resume')).toBeTruthy();
    expect(queryByLabelText('Pause')).toBeNull();
    expect(getByTestId('timer-player-name')).toBeTruthy();
    expect(getByTestId('timer-countdown')).toBeTruthy();
    fireEvent.press(getByTestId('timer-pause-button'));
    expect(getByLabelText('Pause')).toBeTruthy();
  });

  it('Buffer on: the very first turn starts with Get ready (no Swap seats badge)', async () => {
    mockBufferSeconds = 5;
    try {
      const { findByTestId, queryByText, queryByTestId } = render(
        <TimerScreen navigation={mockNavigation as any} route={mockRoute as any} />
      );
      const title = await findByTestId('timer-buffer-title');
      expect(title.props.children).toBe('Get ready, Player 1!');
      expect(queryByText('Start')).toBeTruthy(); // dashed Start marker replaces a previous kid
      expect(queryByText('Swap seats')).toBeNull();
      expect(queryByTestId('timer-player-name')).toBeNull();
    } finally {
      mockBufferSeconds = 0;
    }
  });

  it('Buffer on: countdown and word-only Skip are present, no turn length; Skip starts the turn', async () => {
    mockBufferSeconds = 5;
    try {
      const { findByTestId, getByTestId, getByText, queryByText } = render(
        <TimerScreen navigation={mockNavigation as any} route={mockRoute as any} />
      );
      const countdown = await findByTestId('timer-buffer-countdown');
      expect(countdown.props.children).toBe('0:05');
      expect(queryByText('1:00 turn')).toBeNull();
      expect(getByText('Skip')).toBeTruthy();
      fireEvent.press(getByTestId('timer-buffer-skip'));
      expect(await findByTestId('timer-player-name')).toBeTruthy();
      // the landing plays over the running screen, so the scene now reads 0:00
      expect(getByTestId('timer-buffer-countdown').props.children).toBe('0:00');
    } finally {
      mockBufferSeconds = 0;
    }
  });
});
