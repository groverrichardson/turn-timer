import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSessionTracking } from '../../hooks/useSessionTracking';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

const mockedAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

describe('useSessionTracking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAsyncStorage.getItem.mockResolvedValue(null);
    mockedAsyncStorage.setItem.mockResolvedValue(undefined as any);
  });

  it('initializes with sessionCount 0 when storage is empty', async () => {
    const { result } = renderHook(() => useSessionTracking());

    await act(async () => {});

    expect(result.current.sessionCount).toBe(0);
    expect(result.current.isLoaded).toBe(true);
  });

  it('loads existing count from AsyncStorage', async () => {
    mockedAsyncStorage.getItem.mockImplementation(async (key) => {
      if (key === '@turn_timer_session_count') return '7';
      if (key === '@turn_timer_last_review_date') return '2025-01-15T00:00:00.000Z';
      return null;
    });

    const { result } = renderHook(() => useSessionTracking());

    await act(async () => {});

    expect(result.current.sessionCount).toBe(7);
    expect(result.current.isLoaded).toBe(true);
  });

  it('increments count correctly', async () => {
    mockedAsyncStorage.getItem.mockResolvedValue(null);

    const { result } = renderHook(() => useSessionTracking());

    await act(async () => {});

    await act(async () => {
      await result.current.incrementSessionCount();
    });

    expect(result.current.sessionCount).toBe(1);
    expect(mockedAsyncStorage.setItem).toHaveBeenCalledWith(
      '@turn_timer_session_count',
      '1'
    );
  });

  it('shouldPromptReview returns false when count < 10', async () => {
    mockedAsyncStorage.getItem.mockImplementation(async (key) => {
      if (key === '@turn_timer_session_count') return '5';
      return null;
    });

    const { result } = renderHook(() => useSessionTracking());
    await act(async () => {});

    expect(result.current.shouldPromptReview()).toBe(false);
  });

  it('shouldPromptReview returns true when count >= 10 and no prior review', async () => {
    mockedAsyncStorage.getItem.mockImplementation(async (key) => {
      if (key === '@turn_timer_session_count') return '10';
      if (key === '@turn_timer_last_review_date') return null;
      return null;
    });

    const { result } = renderHook(() => useSessionTracking());
    await act(async () => {});

    expect(result.current.shouldPromptReview()).toBe(true);
  });

  it('shouldPromptReview returns false when reviewed within 120 days', async () => {
    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 30);

    mockedAsyncStorage.getItem.mockImplementation(async (key) => {
      if (key === '@turn_timer_session_count') return '15';
      if (key === '@turn_timer_last_review_date') return recentDate.toISOString();
      return null;
    });

    const { result } = renderHook(() => useSessionTracking());
    await act(async () => {});

    expect(result.current.shouldPromptReview()).toBe(false);
  });

  it('shouldPromptReview returns true when reviewed 120+ days ago', async () => {
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 121);

    mockedAsyncStorage.getItem.mockImplementation(async (key) => {
      if (key === '@turn_timer_session_count') return '15';
      if (key === '@turn_timer_last_review_date') return oldDate.toISOString();
      return null;
    });

    const { result } = renderHook(() => useSessionTracking());
    await act(async () => {});

    expect(result.current.shouldPromptReview()).toBe(true);
  });
});
