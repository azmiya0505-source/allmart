import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { FavouritesClient } from '../../components/favourites';
import { getSessionContext } from '../../lib/auth/session';
import { listFavourites } from '../../lib/favourites';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('favourites');
  return {
    title: t('heading'),
    robots: { index: false, follow: false },
  };
}

/**
 * Thin `/favourites` Server Component: enforces authentication and loads saved listings
 * from `lib/favourites/favourite-store.ts`.
 */
export default async function FavouritesPage() {
  const session = await getSessionContext();
  if (!session) {
    redirect('/login?callbackUrl=%2Ffavourites');
  }

  const result = await listFavourites(session.userId);
  return <FavouritesClient initialItems={result.items} />;
}
