import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { ForgotPasswordForm } from '../../../components/auth';

export async function generateMetadata(): Promise<Metadata> {
  const tForgot = await getTranslations('auth.forgotPassword');
  return {
    title: tForgot('pageTitle'),
  };
}

/**
 * Thin route entry for /forgot-password: renders the centered Forgot Password flow inside RootLayout's Container.
 */
export default async function ForgotPasswordPage() {
  const cookieStore = await cookies();
  const session = cookieStore.get('allmart_session');
  if (session) {
    redirect('/');
  }

  return (
    <div className="py-2 tablet:py-6">
      <ForgotPasswordForm />
    </div>
  );
}
