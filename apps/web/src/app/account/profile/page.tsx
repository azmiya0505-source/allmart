import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { ProfileClient } from '../../../components/account';
import { getSessionContext } from '../../../lib/auth/session';
import { getAccountProfile } from '../../../lib/auth/user-store';

export async function generateMetadata(): Promise<Metadata> {
  const tProfile = await getTranslations('account.profile');
  return {
    title: tProfile('pageTitle'),
    robots: { index: false, follow: false },
  };
}

/**
 * Thin `/account/profile` route: verifies real server session, loads user via `user-store.ts`,
 * and renders the interactive Profile cards.
 */
export default async function AccountProfilePage() {
  const session = await getSessionContext();
  if (!session) {
    redirect('/login?callbackUrl=%2Faccount%2Fprofile');
  }

  const profile = await getAccountProfile(session);
  if (!profile) {
    redirect('/login?callbackUrl=%2Faccount%2Fprofile');
  }

  return <ProfileClient initialProfile={profile} />;
}
