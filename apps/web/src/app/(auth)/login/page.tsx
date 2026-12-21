import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { LoginForm } from '../../../components/auth';

export async function generateMetadata(): Promise<Metadata> {
  const tLogin = await getTranslations('auth.login');
  return {
    title: tLogin('pageTitle'),
  };
}

/**
 * Thin route entry for /login: renders the centered Login flow inside RootLayout's Container.
 * Redirects to / if the user already has a session cookie.
 */
export default async function LoginPage() {
  const cookieStore = await cookies();
  const session = cookieStore.get('allmart_session');
  if (session) {
    redirect('/');
  }

  return (
    <div className="py-2 tablet:py-6">
      <LoginForm />
    </div>
  );
}
