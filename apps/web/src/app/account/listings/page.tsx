import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { MyListingsClient } from '../../../components/account/listings';
import { getSessionContext } from '../../../lib/auth/session';
import { getAccountListings } from '../../../lib/listings/listing-store';
import { validateMyListingsQuery } from '../../../lib/validators/listing';

export async function generateMetadata(): Promise<Metadata> {
  const tListings = await getTranslations('account.listings');
  return {
    title: tListings('pageTitle'),
    robots: { index: false, follow: false },
  };
}

interface AccountListingsPageProps {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    sort?: string;
    page?: string;
  }>;
}

/**
 * Thin `/account/listings` route: enforces server-side authentication, validates query params,
 * loads only the current user's listings via `listing-store.ts`, and renders `MyListingsClient`.
 */
export default async function AccountListingsPage({ searchParams }: AccountListingsPageProps) {
  const session = await getSessionContext();
  if (!session) {
    redirect('/login?callbackUrl=%2Faccount%2Flistings');
  }

  const resolvedParams = await searchParams;
  const query = validateMyListingsQuery(resolvedParams);
  const initialData = await getAccountListings(session.userId, query);

  return <MyListingsClient initialData={initialData} initialQuery={query} />;
}
