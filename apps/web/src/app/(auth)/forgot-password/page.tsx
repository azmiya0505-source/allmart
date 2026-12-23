import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PlaceholderPage } from '../../../components/layout/placeholder-page';

export async function generateMetadata(): Promise<Metadata> {
  const tForgot = await getTranslations('auth.forgotPassword');
  return {
    title: tForgot('comingSoonTitle'),
  };
}

/**
 * Temporary placeholder for /forgot-password while SMS OTP is disabled.
 * TODO: re-enable with email-based reset.
 */
export default async function ForgotPasswordPage() {
  const tForgot = await getTranslations('auth.forgotPassword');

  return (
    <PlaceholderPage
      title={tForgot('comingSoonTitle')}
      detail={tForgot('comingSoonDetail')}
    />
  );
}
