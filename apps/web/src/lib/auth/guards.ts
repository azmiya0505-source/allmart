import { getSafeRelativePath } from '../safe-redirect';

export interface VerifiedMobileGuardInput {
  readonly isLoggedIn: boolean;
  readonly isMobileVerified: boolean;
  readonly callbackUrl: string;
}

export type VerifiedMobileGuardResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly redirectTo: string };

/**
 * Reusable access guard per AUTH-classifieds.md:
 * - Logged-out visitors redirect to `/login?callbackUrl=<safe internal path>`.
 * - Logged-in users without a verified mobile redirect to `/complete-profile?callbackUrl=<safe internal path>`.
 */
export function requireVerifiedMobile({
  isLoggedIn,
  isMobileVerified,
  callbackUrl,
}: VerifiedMobileGuardInput): VerifiedMobileGuardResult {
  const safeCallback = getSafeRelativePath(callbackUrl, '/sell');
  const encodedCallback = encodeURIComponent(safeCallback);

  if (!isLoggedIn) {
    return {
      allowed: false,
      redirectTo: `/login?callbackUrl=${encodedCallback}`,
    };
  }

  if (!isMobileVerified) {
    return {
      allowed: false,
      redirectTo: `/complete-profile?callbackUrl=${encodedCallback}`,
    };
  }

  return { allowed: true };
}

/**
 * Masks an Indian mobile number for safe display (e.g. "+91 98•••••210").
 */
export function maskIndianPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  const tenDigits = digits.length >= 10 ? digits.slice(-10) : digits;
  if (tenDigits.length < 10) {
    return '+91 ••••••••••';
  }
  return `+91 ${tenDigits.slice(0, 2)}•••••${tenDigits.slice(7)}`;
}
