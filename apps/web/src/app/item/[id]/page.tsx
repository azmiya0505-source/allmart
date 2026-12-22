import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ListingDetailClient } from '../../../components/listing';
import { getListingById, getSimilarListings } from '../../../lib/listings';

interface ItemPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ItemPageProps): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingById(id);

  if (!listing) {
    const tNotFound = await getTranslations('listing.notFound');
    return {
      title: tNotFound('title'),
      robots: { index: false, follow: false },
    };
  }

  const title = `${listing.title} | AllMart`;
  const description = listing.description.replace(/\s+/g, ' ').trim().slice(0, 150);
  const canonicalUrl = `/item/${listing.id}`;
  const isUnavailable = listing.status === 'sold' || listing.status === 'expired';
  const primaryImage = listing.images[0]?.url;
  const ogImages =
    primaryImage && !primaryImage.startsWith('data:')
      ? [{ url: primaryImage, alt: listing.imageAlt }]
      : undefined;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalUrl },
    robots: isUnavailable ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: 'website',
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(ogImages ? { images: ogImages.map((img) => img.url) } : {}),
    },
  };
}

/**
 * Server-rendered Listing Detail page for `/item/[id]`.
 * Validates `[id]`, fetches via `lib/listings/listing-store.ts`, and delegates interactive
 * controls to `ListingDetailClient`.
 */
export default async function ItemDetailPage({ params }: ItemPageProps) {
  const { id } = await params;
  const listing = await getListingById(id);

  if (!listing) {
    notFound();
  }

  const similarListings = await getSimilarListings(listing.category, listing.id, 4);

  const priceRupees = (listing.pricePaise / 100).toFixed(listing.pricePaise % 100 === 0 ? 0 : 2);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: listing.description.replace(/\s+/g, ' ').trim().slice(0, 300),
    category: listing.category,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: priceRupees,
      availability:
        listing.status === 'active'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
  };

  const serializedJsonLd = JSON.stringify(jsonLd).replace(/</g, '\\u003c');

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializedJsonLd }}
      />
      <ListingDetailClient listing={listing} similarListings={similarListings} />
    </>
  );
}
