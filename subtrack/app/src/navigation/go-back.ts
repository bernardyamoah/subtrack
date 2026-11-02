import { router, type Href } from 'expo-router';

/**
 * Back, or somewhere sensible when there's nothing behind this screen
 * (opened from a link or notification, or after a reload on web).
 */
export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
