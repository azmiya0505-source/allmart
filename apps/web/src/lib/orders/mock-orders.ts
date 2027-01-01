import { MOCK_LISTINGS } from '../listings/mock-listings';
import type { DealListingAvailability, DealRecord, DealStatus } from './types';

function listingInfo(id: string, overrideStatus?: DealListingAvailability) {
  const found = MOCK_LISTINGS.find((l) => l.id === id) ?? MOCK_LISTINGS[0]!;
  return {
    listingId: found.id,
    listingTitle: found.title,
    listingImageUrl: found.imageUrl,
    listingImageAlt: found.imageAlt,
    listingStatus: overrideStatus ?? (found.status === 'sold' ? 'sold' : 'active'),
    askingPricePaise: found.pricePaise,
    city: found.city,
  };
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
const daysAgo = (d: number) => hoursAgo(d * 24);

/**
 * Generates mock deals for a user covering every DealStatus in both Buying and Selling tabs,
 * all referencing existing `lst-xxxx` mock listings.
 */
export function buildMockDealsForUser(userId: string, userFirstName: string): DealRecord[] {
  const build = (
    id: string,
    listingId: string,
    role: 'buying' | 'selling',
    otherName: string,
    status: DealStatus,
    offeredPaise: number,
    opts: {
      counterPaise?: number;
      note?: string;
      buyerConfirmed?: boolean;
      sellerConfirmed?: boolean;
      listingStatus?: DealListingAvailability;
      hoursBack?: number;
    } = {},
  ): DealRecord => {
    const info = listingInfo(listingId, opts.listingStatus);
    const createdAt = opts.hoursBack ? hoursAgo(opts.hoursBack) : daysAgo(2);
    const buyerId = role === 'buying' ? userId : `usr_other_${id}`;
    const sellerId = role === 'selling' ? userId : `usr_other_${id}`;
    const buyerFirstName = role === 'buying' ? userFirstName : otherName;
    const sellerFirstName = role === 'selling' ? userFirstName : otherName;

    return {
      id,
      ...info,
      offeredPricePaise: offeredPaise,
      ...(opts.counterPaise ? { counterPricePaise: opts.counterPaise } : {}),
      buyerId,
      buyerFirstName,
      sellerId,
      sellerFirstName,
      status,
      buyerConfirmedComplete: Boolean(opts.buyerConfirmed),
      sellerConfirmedComplete: Boolean(opts.sellerConfirmed),
      ...(opts.note ? { note: opts.note } : {}),
      createdAt,
      updatedAt: createdAt,
      timeline: [
        {
          id: `${id}-tl-1`,
          status: 'pending',
          actorFirstName: buyerFirstName,
          amountPaise: offeredPaise,
          ...(opts.note ? { note: opts.note } : {}),
          createdAt,
        },
        ...(status !== 'pending'
          ? [
              {
                id: `${id}-tl-2`,
                status,
                actorFirstName: status === 'withdrawn' ? buyerFirstName : sellerFirstName,
                ...(opts.counterPaise ? { amountPaise: opts.counterPaise } : {}),
                createdAt: hoursAgo(Math.max(1, (opts.hoursBack ?? 48) - 2)),
              },
            ]
          : []),
      ],
    };
  };

  return [
    // --- BUYING TAB (all 8 statuses) ---
    build('ord-b-1', 'lst-1001', 'buying', 'Rohan', 'pending', 3950000, {
      note: 'Can pick up this evening near Indiranagar metro.',
      hoursBack: 3,
    }),
    build('ord-b-2', 'lst-1002', 'buying', 'Priya', 'countered', 6300000, {
      counterPaise: 6600000,
      note: 'Interested in the Activa 6G, is RC transfer included?',
      hoursBack: 6,
    }),
    build('ord-b-3', 'lst-1004', 'buying', 'Ananya', 'accepted', 6200000, {
      note: 'Would like to inspect the MacBook Air battery health first.',
      buyerConfirmed: true,
      sellerConfirmed: false,
      hoursBack: 14,
    }),
    build('ord-b-4', 'lst-1007', 'buying', 'Vikram', 'completed', 3700000, {
      buyerConfirmed: true,
      sellerConfirmed: true,
      hoursBack: 72,
    }),
    build('ord-b-5', 'lst-1008', 'buying', 'Priya', 'declined', 1100000, {
      hoursBack: 96,
    }),
    build('ord-b-6', 'lst-1013', 'buying', 'Rohan', 'withdrawn', 3300000, {
      hoursBack: 120,
    }),
    build('ord-b-7', 'lst-1016', 'buying', 'Rohan', 'cancelled', 16000000, {
      hoursBack: 140,
    }),
    build('ord-b-8', 'lst-1009', 'buying', 'Rohan', 'expired', 2300000, {
      listingStatus: 'sold',
      hoursBack: 180,
    }),

    // --- SELLING TAB (all 8 statuses) ---
    build('ord-s-1', 'lst-1003', 'selling', 'Karthik', 'pending', 560000, {
      note: 'Will arrange Porter pickup tomorrow morning.',
      hoursBack: 2,
    }),
    build('ord-s-2', 'lst-1006', 'selling', 'Meera', 'countered', 51500000, {
      counterPaise: 53000000,
      hoursBack: 8,
    }),
    build('ord-s-3', 'lst-1005', 'selling', 'Siddharth', 'accepted', 2500000, {
      buyerConfirmed: false,
      sellerConfirmed: false,
      hoursBack: 18,
    }),
    build('ord-s-4', 'lst-1014', 'selling', 'Neha', 'completed', 210000, {
      buyerConfirmed: true,
      sellerConfirmed: true,
      hoursBack: 84,
    }),
    build('ord-s-5', 'lst-1015', 'selling', 'Arjun', 'declined', 420000, {
      hoursBack: 110,
    }),
    build('ord-s-6', 'lst-1017', 'selling', 'Divya', 'withdrawn', 124000000, {
      hoursBack: 130,
    }),
    build('ord-s-7', 'lst-1018', 'selling', 'Rahul', 'cancelled', 950000000, {
      hoursBack: 160,
    }),
    build('ord-s-8', 'lst-1012', 'selling', 'Sneha', 'expired', 1600000, {
      listingStatus: 'removed',
      hoursBack: 200,
    }),
  ];
}
