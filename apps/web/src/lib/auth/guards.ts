import { getSafeRelativePath } from '../safe-redirect';

export interface VerifiedMobileGuardInput {
  readonly isLoggedIn: boolean;
  readonly isMobileVerified?: boolean;
  readonly callbackUrl: string;
}

export type VerifiedMobileGuardResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly redirectTo: string };

/**
 * Access guard for protected actions (such as `/sell` and chat).
 * Keeps only the "must be logged in" check.
 * TODO: Re-add email or mobile verification check here if verification is enabled later.
 */
export function requireVerifiedMobile({
  isLoggedIn,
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
