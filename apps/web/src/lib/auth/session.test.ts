import { describe, expect, it, vi } from 'vitest';
import {
  formatContactDisplay,
  getInitials,
  maskEmail,
  toHeaderUser,
} from './session';

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}));

describe('header session helpers', () => {
  it('computes initials from single and multi-word names', () => {
    expect(getInitials('Azmi Aayat')).toBe('AA');
    expect(getInitials('Azmi')).toBe('AZ');
    expect(getInitials('  Rohan   Kulkarni  ')).toBe('RK');
  });

  it('masks Indian phone numbers and emails without exposing raw values', () => {
    expect(formatContactDisplay('+916364847827', 'azmi@gmail.com')).toBe('+91 63•••••827');
    expect(formatContactDisplay(undefined, 'azmi@gmail.com')).toBe('az•••@gmail.com');
    expect(maskEmail('a@example.com')).toBe('a•••@example.com');
    expect(formatContactDisplay(undefined, undefined)).toBeNull();
  });

  it('builds a safe HeaderUser with only id, name, initials, avatarUrl, and masked contact', () => {
    const headerUser = toHeaderUser({
      id: 'usr-1',
      displayName: 'Azmi Aayat',
      phone: '+916364847827',
      avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
    });

    expect(headerUser).toEqual({
      id: 'usr-1',
      name: 'Azmi Aayat',
      initials: 'AA',
      avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
      contactDisplay: '+91 63•••••827',
    });
    expect(Object.keys(headerUser)).toEqual([
      'id',
      'name',
      'initials',
      'avatarUrl',
      'contactDisplay',
    ]);
  });
});
