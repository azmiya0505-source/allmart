export const MAX_MESSAGE_LENGTH = 1000;

const SAFETY_RISK_PATTERN = /\b(otp|upi|advance\s+payment)\b/i;

/**
 * Checks whether a draft message contains keywords commonly associated with advance-fee or OTP scams.
 * Used for a soft non-blocking user warning in the composer.
 */
export function hasSafetyRiskKeyword(text: string): boolean {
  if (!text) return false;
  return SAFETY_RISK_PATTERN.test(text);
}

/**
 * Sanitizes untrusted message input: strips NUL/control characters (except newlines and tabs)
 * and trims surrounding whitespace. Never interprets HTML.
 */
export function normalizeMessageText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}
