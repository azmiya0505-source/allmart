import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PlaceholderPage } from '../../../components/layout/placeholder-page';
import { MOCK_FEATURED_LISTINGS } from '../../../lib/listings';

interface ItemPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ItemPageProps): Promise<Metadata> {
  const { id } = await params;
  const matched = MOCK_FEATURED_LISTINGS.find((item) => item.id === id);
  return {
    title: matched?.title ?? `Listing ${id}`,
  };
}

/**
 * Minimal placeholder route for /item/[id] until the full listing detail screen is built.
 */
export default async function ItemDetailPlaceholderPage({ params }: ItemPageProps) {
  const { id } = await params;
  const tItem = await getTranslations('itemDetail');
  const matched = MOCK_FEATURED_LISTINGS.find((item) => item.id === id);

  return (
    <PlaceholderPage
      title={matched?.title ?? `${tItem('listingIdLabel')}: ${id}`}
      detail={tItem('placeholderDetail')}
    />
  );
}
