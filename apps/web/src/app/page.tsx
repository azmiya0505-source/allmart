import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { HomePageContent } from '../components/home';

export async function generateMetadata(): Promise<Metadata> {
  const tHome = await getTranslations('home');
  return {
    title: { absolute: tHome('pageTitle') },
  };
}

export default function HomePage() {
  return <HomePageContent />;
}
