import { describe, expect, it } from 'vitest';
import {
  validateChangePasswordForm,
  validateDeleteConfirmation,
  validateProfileForm,
} from './account';

describe('account validators', () => {
  it('validates and sanitizes whitelisted profile fields (name, mobile, email, city, pin)', () => {
    const valid = validateProfileForm({
      fullName: '  Azmi Aayat  ',
      mobile: '+91 63648 47827',
      email: 'Azmi@Example.com ',
      city: 'Bengaluru',
      pinCode: '560001',
    });

    expect(valid.isValid).toBe(true);
    expect(valid.sanitized).toEqual({
      fullName: 'Azmi Aayat',
      mobile: '6364847827',
      email: 'azmi@example.com',
      city: 'Bengaluru',
      pinCode: '560001',
    });

    const invalid = validateProfileForm({
      fullName: 'A',
      mobile: '12345',
      email: 'not-an-email',
      city: 'X',
      pinCode: '056001',
    });

    expect(invalid.isValid).toBe(false);
    expect(invalid.fieldErrors.fullName).toBe('fullNameTooShort');
    expect(invalid.fieldErrors.mobile).toBe('mobileInvalid');
    expect(invalid.fieldErrors.email).toBe('emailInvalid');
    expect(invalid.fieldErrors.city).toBe('cityTooShort');
    expect(invalid.fieldErrors.pinCode).toBe('pinInvalid');
  });

  it('validates change-password and set-password rules', () => {
    const missingCurrent = validateChangePasswordForm({
      hasPassword: true,
      currentPassword: '',
      newPassword: 'NewPassword123',
      confirmPassword: 'NewPassword123',
      mobile: '6364847827',
    });
    expect(missingCurrent.isValid).toBe(false);
    expect(missingCurrent.fieldErrors.currentPassword).toBe('currentPasswordRequired');

    const googleSetPassword = validateChangePasswordForm({
      hasPassword: false,
      currentPassword: '',
      newPassword: 'NewPassword123',
      confirmPassword: 'NewPassword123',
      email: 'azmi@gmail.com',
    });
    expect(googleSetPassword.isValid).toBe(true);

    const mismatch = validateChangePasswordForm({
      hasPassword: true,
      currentPassword: 'OldPassword123',
      newPassword: 'NewPassword123',
      confirmPassword: 'DifferentPassword',
    });
    expect(mismatch.fieldErrors.confirmPassword).toBe('passwordsDoNotMatch');
  });

  it('requires typed DELETE word and current password (if set) for account deletion', () => {
    expect(validateDeleteConfirmation('delete', true, 'pass').fieldErrors.confirmWord).toBe(
      'deleteConfirmRequired',
    );
    expect(validateDeleteConfirmation('DELETE', true, '').fieldErrors.currentPassword).toBe(
      'currentPasswordRequired',
    );
    expect(validateDeleteConfirmation('DELETE', false, '').isValid).toBe(true);
  });
});
