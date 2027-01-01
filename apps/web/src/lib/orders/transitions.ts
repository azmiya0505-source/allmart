import type { DealAction, DealRecord, DealRole, DealStatus, DealStatusFilter } from './types';

export const MAX_COUNTER_RUPEES = 100_000_000;

export type TransitionResult =
  | { readonly ok: true; readonly deal: DealRecord }
  | {
      readonly ok: false;
      readonly code:
        | 'FORBIDDEN_ROLE'
        | 'INVALID_TRANSITION'
        | 'INVALID_COUNTER_AMOUNT'
        | 'LISTING_UNAVAILABLE';
      readonly message: string;
    };

export function resolveDealRole(deal: DealRecord, userId: string): DealRole | null {
  if (deal.buyerId === userId) return 'buyer';
  if (deal.sellerId === userId) return 'seller';
  return null;
}

export function matchesStatusFilter(status: DealStatus, filter: DealStatusFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'pending':
      return status === 'pending' || status === 'countered';
    case 'accepted':
      return status === 'accepted';
    case 'completed':
      return status === 'completed';
    case 'closed':
      return (
        status === 'declined' ||
        status === 'withdrawn' ||
        status === 'cancelled' ||
        status === 'expired'
      );
  }
}

/**
 * Single source of truth for allowed actions on a deal given the user's role and current state.
 */
export function getAllowedDealActions(deal: DealRecord, role: DealRole | null): readonly DealAction[] {
  if (!role) return [];

  if (deal.listingStatus === 'sold' || deal.listingStatus === 'removed') {
    if (deal.status !== 'accepted') {
      return [];
    }
  }

  switch (deal.status) {
    case 'pending':
      return role === 'buyer' ? ['withdraw'] : ['accept', 'decline', 'counter'];
    case 'countered':
      return role === 'buyer' ? ['accept', 'decline'] : [];
    case 'accepted': {
      const alreadyConfirmed =
        role === 'buyer' ? deal.buyerConfirmedComplete : deal.sellerConfirmedComplete;
      return alreadyConfirmed ? ['cancel'] : ['complete', 'cancel'];
    }
    case 'declined':
    case 'withdrawn':
    case 'cancelled':
    case 'expired':
    case 'completed':
      return [];
  }
}

/**
 * Applies a state transition on `deal` after verifying role, listing availability,
 * allowed transitions, and counter amount. Used by both UI previews and server route handlers.
 */
export function applyDealTransition(
  deal: DealRecord,
  userId: string,
  actorFirstName: string,
  action: DealAction,
  counterAmountRupees?: number,
): TransitionResult {
  const role = resolveDealRole(deal, userId);
  if (!role) {
    return {
      ok: false,
      code: 'FORBIDDEN_ROLE',
      message: 'You are not a participant in this deal.',
    };
  }

  if (
    (deal.listingStatus === 'sold' || deal.listingStatus === 'removed') &&
    deal.status !== 'accepted'
  ) {
    return {
      ok: false,
      code: 'LISTING_UNAVAILABLE',
      message: 'This listing is no longer available.',
    };
  }

  const allowed = getAllowedDealActions(deal, role);
  if (!allowed.includes(action)) {
    const isRoleMismatch =
      (deal.status === 'pending' && role === 'buyer' && (action === 'accept' || action === 'decline' || action === 'counter')) ||
      (deal.status === 'pending' && role === 'seller' && action === 'withdraw') ||
      (deal.status === 'countered' && role === 'seller');

    return {
      ok: false,
      code: isRoleMismatch ? 'FORBIDDEN_ROLE' : 'INVALID_TRANSITION',
      message: isRoleMismatch
        ? 'You do not have permission for this action.'
        : 'This action is not allowed in the current deal status.',
    };
  }

  const now = new Date().toISOString();

  if (action === 'counter') {
    if (
      counterAmountRupees === undefined ||
      !Number.isFinite(counterAmountRupees) ||
      counterAmountRupees <= 0 ||
      counterAmountRupees > MAX_COUNTER_RUPEES
    ) {
      return {
        ok: false,
        code: 'INVALID_COUNTER_AMOUNT',
        message: 'Enter a valid counter offer amount in rupees.',
      };
    }

    const counterPaise = Math.round(counterAmountRupees * 100);
    return {
      ok: true,
      deal: {
        ...deal,
        status: 'countered',
        counterPricePaise: counterPaise,
        updatedAt: now,
        timeline: [
          ...deal.timeline,
          {
            id: `tl-${Date.now()}`,
            status: 'countered',
            actorFirstName,
            amountPaise: counterPaise,
            createdAt: now,
          },
        ],
      },
    };
  }

  if (action === 'complete') {
    const nextBuyerConfirmed = deal.buyerConfirmedComplete || role === 'buyer';
    const nextSellerConfirmed = deal.sellerConfirmedComplete || role === 'seller';
    const bothConfirmed = nextBuyerConfirmed && nextSellerConfirmed;
    const nextStatus: DealStatus = bothConfirmed ? 'completed' : 'accepted';

    return {
      ok: true,
      deal: {
        ...deal,
        status: nextStatus,
        buyerConfirmedComplete: nextBuyerConfirmed,
        sellerConfirmedComplete: nextSellerConfirmed,
        updatedAt: now,
        timeline: bothConfirmed
          ? [
              ...deal.timeline,
              {
                id: `tl-${Date.now()}`,
                status: 'completed',
                actorFirstName,
                createdAt: now,
              },
            ]
          : deal.timeline,
      },
    };
  }

  const statusMap: Record<Exclude<DealAction, 'counter' | 'complete'>, DealStatus> = {
    withdraw: 'withdrawn',
    accept: 'accepted',
    decline: 'declined',
    cancel: 'cancelled',
  };

  const nextStatus = statusMap[action];
  const effectivePricePaise =
    action === 'accept' && deal.status === 'countered' && deal.counterPricePaise
      ? deal.counterPricePaise
      : deal.offeredPricePaise;

  return {
    ok: true,
    deal: {
      ...deal,
      status: nextStatus,
      offeredPricePaise: effectivePricePaise,
      updatedAt: now,
      timeline: [
        ...deal.timeline,
        {
          id: `tl-${Date.now()}`,
          status: nextStatus,
          actorFirstName,
          createdAt: now,
        },
      ],
    },
  };
}
