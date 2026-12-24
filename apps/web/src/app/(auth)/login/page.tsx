import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { LoginForm } from '../../../components/auth';
import { getCurrentUser } from '../../../lib/auth/session';

export async function generateMetadata(): Promise<Metadata> {
  const tLogin = await getTranslations('auth.login');
  return {
    title: tLogin('pageTitle'),
  };
}

/**
 * Thin route entry for /login: renders the centered Login flow inside RootLayout's Container.
 * Redirects to / only when the user has a valid active session.
 */
export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/');
  }

  return (
    <div className="py-2 tablet:py-6">
      <LoginForm />
    </div>
  );
}
