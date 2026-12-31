import { maskIndianPhone } from './guards';

/**
 * Masks an Indian mobile number for safe display (e.g. "+91 63•••••827").
 */
export function maskMobile(rawPhone: string): string {
  return maskIndianPhone(rawPhone);
}

/**
 * Masks an email address for safe display (e.g. "az•••@gmail.com").
 */
export function maskEmail(rawEmail: string): string | null {
  const trimmed = rawEmail.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return null;
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}•••@${domain}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'U';
  }
  if (parts.length === 1) {
    return (parts[0] ?? 'U').slice(0, 2).toUpperCase();
  }
  const first = parts[0]?.[0] ?? '';
  const last = parts[parts.length - 1]?.[0] ?? '';
  return `${first}${last}`.toUpperCase() || 'U';
}

export function formatContactDisplay(phone?: string, email?: string): string | null {
  if (phone && phone.trim() !== '') {
    return maskMobile(phone);
  }
  if (email && email.trim() !== '') {
    return maskEmail(email);
  }
  return null;
}
