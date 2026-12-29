import * as StoreReview from 'expo-store-review';
import { APP_STORE_ID } from '../constants/links';
import { useSessionTracking } from './useSessionTracking';

const STORE_URL = APP_STORE_ID && `itms-apps://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`;

export function useReviewPrompt() {
  const { shouldPromptReview, setLastReviewDate, isLoaded, sessionCount } = useSessionTracking();

  const checkAndPromptReview = async () => {
    if (!STORE_URL || !shouldPromptReview()) return;

    const isAvailable = await StoreReview.isAvailableAsync();
    if (isAvailable) {
      await StoreReview.requestReview();
    }
    await setLastReviewDate(new Date().toISOString());
  };

  return { checkAndPromptReview, storeUrl: STORE_URL, isLoaded, sessionCount };
}
