import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_COUNT_KEY = '@turn_timer_session_count';
const LAST_REVIEW_DATE_KEY = '@turn_timer_last_review_date';
const REVIEW_SESSION_THRESHOLD = 10;
const REVIEW_COOLDOWN_DAYS = 120;

export function useSessionTracking() {
  const [sessionCount, setSessionCount] = useState(0);
  const [lastReviewDate, setLastReviewDateState] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    loadSessionData();
  }, []);

  const loadSessionData = async () => {
    try {
      const count = await AsyncStorage.getItem(SESSION_COUNT_KEY);
      const reviewDate = await AsyncStorage.getItem(LAST_REVIEW_DATE_KEY);

      setSessionCount(parseInt(count || '0', 10));
      setLastReviewDateState(reviewDate);
      setIsLoaded(true);
    } catch (error) {
      if (__DEV__) {
        console.log('Error loading session data:', error);
      }
      setIsLoaded(true);
    }
  };

  const incrementSessionCount = useCallback(async () => {
    const newCount = sessionCount + 1;
    await AsyncStorage.setItem(SESSION_COUNT_KEY, newCount.toString());
    setSessionCount(newCount);
    return newCount;
  }, [sessionCount]);

  const setLastReviewDate = useCallback(async (date: string) => {
    await AsyncStorage.setItem(LAST_REVIEW_DATE_KEY, date);
    setLastReviewDateState(date);
  }, []);

  const shouldPromptReview = useCallback((): boolean => {
    if (sessionCount < REVIEW_SESSION_THRESHOLD) return false;

    if (!lastReviewDate) return true;

    const lastReview = new Date(lastReviewDate);
    const now = new Date();
    const daysSinceReview = Math.floor(
      (now.getTime() - lastReview.getTime()) / (1000 * 60 * 60 * 24)
    );

    return daysSinceReview >= REVIEW_COOLDOWN_DAYS;
  }, [sessionCount, lastReviewDate]);

  return {
    sessionCount,
    isLoaded,
    incrementSessionCount,
    lastReviewDate,
    setLastReviewDate,
    shouldPromptReview,
  };
}
