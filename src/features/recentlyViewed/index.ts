export {
  initRecentlyViewedSync,
  recentlyViewedKey,
  resetViewTracking,
  useRecentlyViewed,
  useTrackProductView,
  type RecentlyViewedView,
} from './api/recentlyViewedQueries';
export { RecentlyViewedRail } from './components/RecentlyViewedRail';
export { guestViews, MAX_RECENTLY_VIEWED, RECENTLY_VIEWED_KEY, type GuestView } from './guestViews';
export type { RecentlyViewedProduct } from './types';
