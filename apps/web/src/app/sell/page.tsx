import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SellForm } from '../../components/sell';

export async function generateMetadata(): Promise<Metadata> {
  const tSell = await getTranslations('sell');
  return {
    title: tSell('pageTitle'),
    robots: { index: false, follow: false },
  };
}

/**
 * Thin `/sell` route entry: renders the Post an Item form inside RootLayout's Container.
 */
export default function SellPage() {
  return (
    <div className="py-2 tablet:py-4">
      <SellForm />
    </div>
  );
}
