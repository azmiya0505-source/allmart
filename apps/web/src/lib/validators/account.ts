import { LOCALE_CONFIG, type AppLocale } from '../../i18n/config';
import {
  DISPLAY_NAME_MAX,
  normalizeIndianMobile,
  validateEmail,
  validateMobile,
  validatePassword,
  type RegisterErrorCode,
} from './auth';
import { INDIAN_PIN_REGEX, sanitizePlainText } from './listing';

export const PROFILE_NAME_MIN = 2;
export const PROFILE_NAME_MAX = DISPLAY_NAME_MAX;
export const PROFILE_CITY_MAX = 60;
export const PROFILE_NAME_REGEX = /^[\p{L}\s.'-]+$/u;

export type AccountErrorCode =
  | 'fullNameRequired'
  | 'fullNameTooShort'
  | 'fullNameTooLong'
  | 'fullNameInvalid'
  | 'mobileRequired'
  | 'mobileInvalid'
  | 'emailInvalid'
  | 'cityTooShort'
  | 'cityTooLong'
  | 'pinInvalid'
  | 'currentPasswordRequired'
  | 'passwordRequired'
  | 'passwordTooShort'
  | 'passwordTooLong'
  | 'passwordMatchesContact'
  | 'confirmPasswordRequired'
  | 'passwordsDoNotMatch'
  | 'localeInvalid'
  | 'deleteConfirmRequired';

export interface ProfileFormInput {
  readonly fullName: string;
  readonly mobile: string;
  readonly email: string;
  readonly city: string;
  readonly pinCode: string;
}

export interface SanitizedProfileUpdate {
  readonly fullName: string;
  readonly mobile: string;
  readonly email: string | null;
  readonly city: string;
  readonly pinCode: string;
}

export interface ChangePasswordInput {
  readonly hasPassword: boolean;
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
  readonly email?: string;
  readonly mobile?: string;
}

export interface AccountPreferencesInput {
  readonly locale: AppLocale;
  readonly showPhoneToBuyers: boolean;
  readonly notifyMessages: boolean;
  readonly notifyOffers: boolean;
  readonly notifyTips: boolean;
}

export function validateProfileFullName(raw: string): AccountErrorCode | null {
  const cleaned = sanitizePlainText(raw, false);
  if (cleaned.length === 0) {
    return 'fullNameRequired';
  }
  if (cleaned.length < PROFILE_NAME_MIN) {
    return 'fullNameTooShort';
  }
  if (cleaned.length > PROFILE_NAME_MAX) {
    return 'fullNameTooLong';
  }
  if (!PROFILE_NAME_REGEX.test(cleaned)) {
    return 'fullNameInvalid';
  }
  return null;
}

export function validateProfileCity(raw: string): AccountErrorCode | null {
  const cleaned = sanitizePlainText(raw, false);
  if (cleaned.length === 0) {
    return null;
  }
  if (cleaned.length < 2) {
    return 'cityTooShort';
  }
  if (cleaned.length > PROFILE_CITY_MAX) {
    return 'cityTooLong';
  }
  return null;
}

export function validateProfilePinCode(raw: string): AccountErrorCode | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!INDIAN_PIN_REGEX.test(trimmed)) {
    return 'pinInvalid';
  }
  return null;
}

function mapAuthPasswordError(code: RegisterErrorCode | null): AccountErrorCode | null {
  if (code === null) return null;
  switch (code) {
    case 'passwordRequired':
    case 'passwordTooShort':
    case 'passwordTooLong':
    case 'passwordMatchesContact':
      return code;
    default:
      return 'passwordRequired';
  }
}

/**
 * Validates and whitelists Personal Details fields for both client form and PATCH /api/account/profile.
 */
export function validateProfileForm(input: ProfileFormInput): {
  readonly isValid: boolean;
  readonly fieldErrors: Readonly<Record<string, AccountErrorCode>>;
  readonly sanitized: SanitizedProfileUpdate;
} {
  const fieldErrors: Record<string, AccountErrorCode> = {};

  const fullName = sanitizePlainText(input.fullName, false);
  const mobileDigits = normalizeIndianMobile(input.mobile);
  const emailTrimmed = input.email.trim().toLowerCase();
  const city = sanitizePlainText(input.city, false);
  const pinCode = input.pinCode.trim();

  const nameError = validateProfileFullName(fullName);
  if (nameError !== null) {
    fieldErrors.fullName = nameError;
  }

  const mobileError = validateMobile(mobileDigits);
  if (mobileError === 'mobileRequired' || mobileError === 'mobileInvalid') {
    fieldErrors.mobile = mobileError;
  }

  const emailError = validateEmail(emailTrimmed);
  if (emailError === 'emailInvalid') {
    fieldErrors.email = emailError;
  }

  const cityError = validateProfileCity(city);
  if (cityError !== null) {
    fieldErrors.city = cityError;
  }

  const pinError = validateProfilePinCode(pinCode);
  if (pinError !== null) {
    fieldErrors.pinCode = pinError;
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    sanitized: {
      fullName,
      mobile: mobileDigits,
      email: emailTrimmed === '' ? null : emailTrimmed,
      city,
      pinCode,
    },
  };
}

/**
 * Validates Change Password / Set Password input for both client form and POST /api/account/password.
 */
export function validateChangePasswordForm(input: ChangePasswordInput): {
  readonly isValid: boolean;
  readonly fieldErrors: Readonly<Record<string, AccountErrorCode>>;
} {
  const fieldErrors: Record<string, AccountErrorCode> = {};

  if (input.hasPassword && input.currentPassword.length === 0) {
    fieldErrors.currentPassword = 'currentPasswordRequired';
  }

  const newPassErr = mapAuthPasswordError(
    validatePassword(input.newPassword, {
      ...(input.email ? { email: input.email } : {}),
      ...(input.mobile ? { mobile: input.mobile } : {}),
    }),
  );
  if (newPassErr !== null) {
    fieldErrors.newPassword = newPassErr;
  }

  if (input.confirmPassword.length === 0) {
    fieldErrors.confirmPassword = 'confirmPasswordRequired';
  } else if (input.confirmPassword !== input.newPassword) {
    fieldErrors.confirmPassword = 'passwordsDoNotMatch';
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

export function validatePreferencesInput(raw: Partial<AccountPreferencesInput>): {
  readonly isValid: boolean;
  readonly error?: AccountErrorCode;
  readonly sanitized?: AccountPreferencesInput;
} {
  const localeCandidate = raw.locale;
  if (
    typeof localeCandidate !== 'string' ||
    !Object.hasOwn(LOCALE_CONFIG, localeCandidate)
  ) {
    return { isValid: false, error: 'localeInvalid' };
  }

  return {
    isValid: true,
    sanitized: {
      locale: localeCandidate as AppLocale,
      showPhoneToBuyers: Boolean(raw.showPhoneToBuyers),
      notifyMessages: Boolean(raw.notifyMessages),
      notifyOffers: Boolean(raw.notifyOffers),
      notifyTips: Boolean(raw.notifyTips),
    },
  };
}

export function validateDeleteConfirmation(
  typedWord: string,
  hasPassword: boolean,
  currentPassword: string,
): {
  readonly isValid: boolean;
  readonly fieldErrors: Readonly<Record<string, AccountErrorCode>>;
} {
  const fieldErrors: Record<string, AccountErrorCode> = {};
  if (typedWord.trim() !== 'DELETE') {
    fieldErrors.confirmWord = 'deleteConfirmRequired';
  }
  if (hasPassword && currentPassword.length === 0) {
    fieldErrors.currentPassword = 'currentPasswordRequired';
  }
  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
