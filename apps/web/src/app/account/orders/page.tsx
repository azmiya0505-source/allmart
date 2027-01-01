import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MyOrdersClient } from '../../../components/account/orders';
import { getSessionContext } from '../../../lib/auth/session';
import { getDealsForUser, type DealStatusFilter, type DealTab } from '../../../lib/orders';

export const metadata: Metadata = {
  title: 'My Orders | AllMart',
  robots: { index: false, follow: false },
};

const VALID_TABS = new Set<DealTab>(['buying', 'selling']);
const VALID_FILTERS = new Set<DealStatusFilter>([
  'all',
  'pending',
  'accepted',
  'completed',
  'closed',
]);

interface OrdersPageProps {
  readonly searchParams: Promise<{
    readonly tab?: string;
    readonly status?: string;
  }>;
}

/**
 * Server-rendered My Orders page.
 * Redirects unauthenticated visitors to login and passes only safe deal data to the client.
 */
export default async function MyOrdersPage({ searchParams }: OrdersPageProps) {
  const session = await getSessionContext();
  if (!session) {
    redirect('/login?callbackUrl=%2Faccount%2Forders');
  }

  const resolvedParams = await searchParams;
  const tab: DealTab =
    resolvedParams.tab && VALID_TABS.has(resolvedParams.tab as DealTab)
      ? (resolvedParams.tab as DealTab)
      : 'buying';
  const statusFilter: DealStatusFilter =
    resolvedParams.status && VALID_FILTERS.has(resolvedParams.status as DealStatusFilter)
      ? (resolvedParams.status as DealStatusFilter)
      : 'all';

  const firstName = session.displayName.trim().split(/\s+/)[0] || 'You';
  const result = await getDealsForUser(session.userId, firstName, tab, statusFilter);

  return (
    <MyOrdersClient
      currentUserId={session.userId}
      initialTab={tab}
      initialFilter={statusFilter}
      initialDeals={result.items}
      initialCounts={result.counts}
    />
  );
}
