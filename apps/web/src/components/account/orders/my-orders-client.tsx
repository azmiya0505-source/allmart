'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { DealAction, DealRecord, DealStatusFilter, DealTab, DealTabCounts } from '../../../lib/orders';
import { OrderCard } from './order-card';
import {
  CounterOfferDialog,
  OrderConfirmDialog,
  OrderDetailDialog,
  type ConfirmableOrderAction,
} from './order-dialogs';
import { OrderStatusFilter } from './order-status-filter';
import { OrderTabs } from './order-tabs';
import { OrdersEmptyState, OrdersErrorState, OrdersSkeleton } from './orders-empty-state';

export interface MyOrdersClientProps {
  currentUserId: string;
  initialTab: DealTab;
  initialFilter: DealStatusFilter;
  initialDeals: readonly DealRecord[];
  initialCounts: DealTabCounts;
}

/**
 * Interactive My Orders view managing Buying/Selling tabs, status filters, URL sync,
 * and deal actions with accessible dialogs and live announcements.
 */
export function MyOrdersClient({
  currentUserId,
  initialTab,
  initialFilter,
  initialDeals,
  initialCounts,
}: MyOrdersClientProps) {
  const t = useTranslations('account.orders');
  const router = useRouter();

  const [tab, setTab] = useState<DealTab>(initialTab);
  const [filter, setFilter] = useState<DealStatusFilter>(initialFilter);
  const [deals, setDeals] = useState<readonly DealRecord[]>(initialDeals);
  const [counts, setCounts] = useState<DealTabCounts>(initialCounts);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const [busyState, setBusyState] = useState<{
    readonly dealId: string;
    readonly action: DealAction;
  } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    readonly deal: DealRecord;
    readonly action: ConfirmableOrderAction;
  } | null>(null);
  const [counterDeal, setCounterDeal] = useState<DealRecord | null>(null);
  const [detailDeal, setDetailDeal] = useState<DealRecord | null>(null);

  const syncUrl = useCallback(
    (nextTab: DealTab, nextFilter: DealStatusFilter) => {
      const params = new URLSearchParams();
      if (nextTab !== 'buying') params.set('tab', nextTab);
      if (nextFilter !== 'all') params.set('status', nextFilter);
      const query = params.toString();
      router.replace(query ? `/account/orders?${query}` : '/account/orders', { scroll: false });
    },
    [router],
  );

  const fetchDeals = useCallback(
    async (nextTab: DealTab, nextFilter: DealStatusFilter) => {
      setIsLoading(true);
      setLoadError(false);
      try {
        const params = new URLSearchParams({ tab: nextTab, status: nextFilter });
        const response = await fetch(`/api/account/orders?${params.toString()}`, {
          cache: 'no-store',
        });
        if (response.status === 401) {
          router.push('/login?callbackUrl=%2Faccount%2Forders');
          return;
        }
        const data = (await response.json()) as {
          ok: boolean;
          items?: readonly DealRecord[];
          counts?: DealTabCounts;
        };
        if (!response.ok || !data.ok || !data.items || !data.counts) {
          setLoadError(true);
          return;
        }
        setDeals(data.items);
        setCounts(data.counts);
        setLiveAnnouncement(
          t('resultsAnnouncement', {
            count: data.items.length,
            tab: t(`tabs.${nextTab}`),
          }),
        );
      } catch {
        setLoadError(true);
      } finally {
        setIsLoading(false);
      }
    },
    [router, t],
  );

  const handleSelectTab = (nextTab: DealTab) => {
    setTab(nextTab);
    setActionError(null);
    syncUrl(nextTab, filter);
    void fetchDeals(nextTab, filter);
  };

  const handleSelectFilter = (nextFilter: DealStatusFilter) => {
    setFilter(nextFilter);
    setActionError(null);
    syncUrl(tab, nextFilter);
    void fetchDeals(tab, nextFilter);
  };

  const executeAction = async (
    deal: DealRecord,
    action: DealAction,
    counterAmountRupees?: number,
  ) => {
    setBusyState({ dealId: deal.id, action });
    setActionError(null);
    try {
      const response = await fetch(`/api/account/orders/${encodeURIComponent(deal.id)}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          counterAmountRupees !== undefined ? { action, counterAmountRupees } : { action },
        ),
      });

      if (response.status === 401) {
        router.push('/login?callbackUrl=%2Faccount%2Forders');
        return;
      }

      const data = (await response.json()) as { ok: boolean; message?: string };
      if (!response.ok || !data.ok) {
        setActionError(data.message ?? t('error.actionFailed'));
        return;
      }

      setConfirmState(null);
      setCounterDeal(null);
      setLiveAnnouncement(t(`actionSuccess.${action}`));
      await fetchDeals(tab, filter);
      router.refresh();
    } catch {
      setActionError(t('error.actionFailed'));
    } finally {
      setBusyState(null);
    }
  };

  const handleCardAction = (deal: DealRecord, action: DealAction) => {
    if (action === 'counter') {
      setCounterDeal(deal);
      return;
    }
    if (action === 'complete') {
      void executeAction(deal, 'complete');
      return;
    }
    setConfirmState({ deal, action });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-h1 font-bold text-ink">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>
      </div>

      <div className="space-y-4">
        <OrderTabs activeTab={tab} counts={counts} onSelectTab={handleSelectTab} />
        <OrderStatusFilter activeFilter={filter} onSelectFilter={handleSelectFilter} />
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-error bg-error-subtle px-4 py-3 text-sm font-medium text-error"
        >
          {actionError}
        </div>
      )}

      {isLoading ? (
        <OrdersSkeleton />
      ) : loadError ? (
        <OrdersErrorState onRetry={() => void fetchDeals(tab, filter)} />
      ) : deals.length === 0 ? (
        <OrdersEmptyState
          tab={tab}
          filter={filter}
          onResetFilter={() => handleSelectFilter('all')}
        />
      ) : (
        <div className="space-y-4">
          {deals.map((deal) => (
            <OrderCard
              key={deal.id}
              deal={deal}
              currentUserId={currentUserId}
              busyAction={busyState?.dealId === deal.id ? busyState.action : null}
              onAction={handleCardAction}
              onOpenDetail={setDetailDeal}
            />
          ))}
        </div>
      )}

      <OrderConfirmDialog
        deal={confirmState?.deal ?? null}
        action={confirmState?.action ?? null}
        isSubmitting={busyState !== null}
        onConfirm={() => {
          if (confirmState) {
            void executeAction(confirmState.deal, confirmState.action);
          }
        }}
        onClose={() => setConfirmState(null)}
      />

      <CounterOfferDialog
        deal={counterDeal}
        isSubmitting={busyState !== null}
        onSubmit={(amountRupees) => {
          if (counterDeal) {
            void executeAction(counterDeal, 'counter', amountRupees);
          }
        }}
        onClose={() => setCounterDeal(null)}
      />

      <OrderDetailDialog deal={detailDeal} onClose={() => setDetailDeal(null)} />
    </div>
  );
}
