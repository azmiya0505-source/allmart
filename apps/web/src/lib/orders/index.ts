export type {
  DealAction,
  DealListingAvailability,
  DealRecord,
  DealRole,
  DealStatus,
  DealStatusFilter,
  DealTab,
  DealTabCounts,
  DealTimelineEntry,
} from './types';
export {
  applyDealTransition,
  getAllowedDealActions,
  matchesStatusFilter,
  MAX_COUNTER_RUPEES,
  resolveDealRole,
  type TransitionResult,
} from './transitions';
export {
  getDealsForUser,
  performDealAction,
  resetDealsForTests,
  seedDealForTests,
  type GetDealsResult,
  type PerformDealActionResult,
} from './order-store';
