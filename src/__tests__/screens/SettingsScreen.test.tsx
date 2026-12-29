import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { SettingsScreen } from '../../screens/SettingsScreen';

// expo-linear-gradient ships untranspiled ESM; stub it for Jest
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (props: any) => <View {...props} /> };
});

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '9.8.7' } } }));

// Mock navigation
const mockGoBack = jest.fn();
const mockNavigation = {
  navigate: jest.fn(),
  goBack: mockGoBack,
  addListener: jest.fn(),
  removeListener: jest.fn(),
  reset: jest.fn(),
  setOptions: jest.fn(),
  dispatch: jest.fn(),
  isFocused: jest.fn(),
  canGoBack: jest.fn(),
  getId: jest.fn(),
  getParent: jest.fn(),
  getState: jest.fn(),
  setParams: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  pop: jest.fn(),
  popToTop: jest.fn(),
} as any;

const mockRoute = {
  key: 'Settings',
  name: 'Settings' as const,
  params: undefined,
};

jest.mock('../../hooks/useReviewPrompt', () => ({
  useReviewPrompt: jest.fn(() => ({
    checkAndPromptReview: jest.fn(),
    storeUrl: 'itms-apps://apps.apple.com/app/id1234567890?action=write-review',
    isLoaded: true,
    sessionCount: 5,
  })),
}));

// Mock safe area context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 47, bottom: 34, left: 0, right: 0 })),
  SafeAreaView: ({ children }: any) => children,
  SafeAreaProvider: ({ children }: any) => children,
}));

// Mock expo modules
jest.mock('expo-mail-composer', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  composeAsync: jest.fn().mockResolvedValue({ status: 'sent' }),
}));

// Mock Linking from react-native
const mockOpenURL = jest.fn();
jest.mock('react-native/Libraries/Linking/Linking', () => ({
  openURL: mockOpenURL,
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  canOpenURL: jest.fn().mockResolvedValue(true),
}));

const mockLinks: Record<string, string> = {};
jest.mock('../../constants/links', () => ({
  get FAQ_URL() { return mockLinks.faq ?? ''; },
  get SUPPORT_EMAIL() { return mockLinks.email ?? ''; },
  get FEATURE_REQUEST_URL() { return mockLinks.feature ?? ''; },
  get PRIVACY_POLICY_URL() { return mockLinks.privacy ?? ''; },
  get TERMS_OF_SERVICE_URL() { return mockLinks.terms ?? ''; },
}));

const mockSaveTurnSettings = jest.fn().mockResolvedValue(undefined);
const mockLoadTurnSettings = jest.fn().mockResolvedValue({ autoAdvance: false, bufferSeconds: 60 });
jest.mock('../../hooks/useStorage', () => ({
  useStorage: () => ({
    saveTurnSettings: (...a: any[]) => mockSaveTurnSettings(...a),
    loadTurnSettings: (...a: any[]) => mockLoadTurnSettings(...a),
  }),
}));

describe('SettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(mockLinks, { faq: 'https://example.com/faq', email: 'help@example.com', feature: 'https://example.com/idea', privacy: 'https://example.com/privacy', terms: 'https://example.com/terms' });
  });

  it('renders all section rows', () => {
    const { getByText } = render(
      <SettingsScreen navigation={mockNavigation} route={mockRoute} />
    );

    expect(getByText('FAQ & Help')).toBeTruthy();
    expect(getByText('Contact Support')).toBeTruthy();
    expect(getByText('Request a Feature')).toBeTruthy();
    expect(getByText('Rate Turn Timer')).toBeTruthy();
    expect(getByText('Version')).toBeTruthy();
    expect(getByText('Privacy Policy')).toBeTruthy();
    expect(getByText('Terms of Service')).toBeTruthy();
  });

  it('hides the rows that have no link', () => {
    for (const key of Object.keys(mockLinks)) delete mockLinks[key];
    const { queryByText, getByText } = render(
      <SettingsScreen navigation={mockNavigation} route={mockRoute} />
    );

    for (const label of ['FAQ & Help', 'Contact Support', 'Request a Feature', 'Privacy Policy', 'Terms of Service']) {
      expect(queryByText(label)).toBeNull();
    }
    expect(getByText('Version')).toBeTruthy();
  });

  it('shows the real app version', () => {
    const { getByTestId } = render(
      <SettingsScreen navigation={mockNavigation} route={mockRoute} />
    );

    expect(getByTestId('tt-settings-version').props.children).toBe('9.8.7');
  });

  it('credits the Creative Commons music, with the license link behind the gate', () => {
    const { getByText, getByTestId } = render(
      <SettingsScreen navigation={mockNavigation} route={mockRoute} />
    );

    for (const title of ['Monkeys Spinning Monkeys', 'Merry Go', 'Silly Fun']) {
      expect(getByText(`"${title}" Kevin MacLeod (incompetech.com)`)).toBeTruthy();
    }
    expect(getByText('Licensed under Creative Commons: By Attribution 4.0')).toBeTruthy();
    expect(getByText('https://creativecommons.org/licenses/by/4.0/')).toBeTruthy();

    expect(getByText('"Fanfare" Ted Kerr 2015 (opengameart.org/content/fanfare-0)')).toBeTruthy();
    expect(getByText('Licensed under Creative Commons: By Attribution 3.0')).toBeTruthy();
    expect(getByText('https://creativecommons.org/licenses/by/3.0/')).toBeTruthy();

    fireEvent.press(getByTestId('tt-settings-credit-macleod'));
    expect(getByTestId('parental-gate-modal')).toBeTruthy();
    expect(mockOpenURL).not.toHaveBeenCalled();
  });

  it('shows parental gate when external link row tapped', () => {
    const { getByText, getByTestId } = render(
      <SettingsScreen navigation={mockNavigation} route={mockRoute} />
    );

    fireEvent.press(getByText('FAQ & Help'));

    expect(getByTestId('parental-gate-modal')).toBeTruthy();
    expect(getByTestId('parental-gate-question')).toBeTruthy();
  });

  it('shows the saved Buffer value formatted', async () => {
    const { getByTestId, findByText } = render(
      <SettingsScreen navigation={mockNavigation} route={mockRoute} />
    );
    expect(await findByText('1:00')).toBeTruthy();
    expect(getByTestId('tt-settings-buffer')).toBeTruthy();
  });

  it('saves immediately when Auto-advance is toggled', async () => {
    const { getByTestId, findByText } = render(
      <SettingsScreen navigation={mockNavigation} route={mockRoute} />
    );
    await findByText('1:00');
    fireEvent(getByTestId('tt-settings-auto-advance'), 'valueChange', true);
    expect(mockSaveTurnSettings).toHaveBeenCalledWith({ autoAdvance: true, bufferSeconds: 60 });
  });

  it('saves the chosen Buffer value from the picker', async () => {
    const { getByTestId, findByText, queryByTestId } = render(
      <SettingsScreen navigation={mockNavigation} route={mockRoute} />
    );
    await findByText('1:00');
    expect(queryByTestId('tt-settings-buffer-modal')).toBeNull();
    fireEvent.press(getByTestId('tt-settings-buffer'));
    expect(getByTestId('tt-settings-buffer-modal')).toBeTruthy();
    fireEvent.press(getByTestId('tt-settings-buffer-option-90'));
    expect(mockSaveTurnSettings).toHaveBeenCalledWith({ autoAdvance: false, bufferSeconds: 90 });
    expect(await findByText('1:30')).toBeTruthy();
  });
});
