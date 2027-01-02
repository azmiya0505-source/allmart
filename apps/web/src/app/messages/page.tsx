import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { MessagesClient } from '../../components/messages';
import { getSessionContext } from '../../lib/auth/session';
import {
  getConversationMessages,
  getOrCreateConversation,
  listConversations,
} from '../../lib/messages';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('messages');
  return {
    title: t('heading'),
    robots: { index: false, follow: false },
  };
}

interface MessagesPageProps {
  searchParams: Promise<{
    c?: string;
    listingId?: string;
  }>;
}

/**
 * Thin `/messages` Server Component: enforces authentication, opens an existing or new
 * conversation when `?listingId=` is provided, selects `?c=` if valid, and renders `MessagesClient`.
 */
export default async function MessagesPage({ searchParams }: MessagesPageProps) {
  const resolvedParams = await searchParams;
  const session = await getSessionContext();

  if (!session) {
    const query = new URLSearchParams();
    if (resolvedParams.c) query.set('c', resolvedParams.c);
    if (resolvedParams.listingId) query.set('listingId', resolvedParams.listingId);
    const currentPath = query.toString() ? `/messages?${query.toString()}` : '/messages';
    redirect(`/login?callbackUrl=${encodeURIComponent(currentPath)}`);
  }

  const firstName = session.displayName.trim().split(/\s+/)[0] || 'You';
  let initialSelectedId: string | null = null;
  let initialError: string | null = null;

  if (resolvedParams.listingId) {
    const opened = await getOrCreateConversation(
      session.userId,
      firstName,
      resolvedParams.listingId,
    );
    if (opened.ok) {
      initialSelectedId = opened.conversation.id;
    } else if (opened.code === 'CANNOT_CHAT_SELF') {
      initialError = opened.message;
    }
  } else if (resolvedParams.c) {
    initialSelectedId = resolvedParams.c;
  }

  const convResult = await listConversations(session.userId, firstName);

  if (
    initialSelectedId &&
    !convResult.items.some((conv) => conv.id === initialSelectedId)
  ) {
    initialSelectedId = null;
  }

  const initialThread = initialSelectedId
    ? await getConversationMessages(session.userId, initialSelectedId, null, 30)
    : null;

  return (
    <MessagesClient
      currentUserId={session.userId}
      initialConversations={convResult.items}
      initialSelectedId={initialSelectedId}
      initialMessages={initialThread?.items ?? []}
      initialHasMore={initialThread?.hasMore ?? false}
      initialNextCursor={initialThread?.nextCursor ?? null}
      initialError={initialError}
    />
  );
}
