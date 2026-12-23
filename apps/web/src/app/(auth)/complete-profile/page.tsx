import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CompleteProfileForm } from '../../../components/auth';

export async function generateMetadata(): Promise<Metadata> {
  const tProfile = await getTranslations('auth.completeProfile');
  return {
    title: tProfile('pageTitle'),
  };
}

/**
 * Optional profile completion route for Google sign-in users (no OTP verification).
 */
export default function CompleteProfilePage() {
  return (
    <div className="py-2 tablet:py-6">
      <CompleteProfileForm />
    </div>
  );
}
