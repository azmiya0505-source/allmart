import { describe, expect, it } from 'vitest';
import { buildLoginRedirectUrl, getSafeRelativePath } from './safe-redirect';

describe('getSafeRelativePath', () => {
  it('allows same-site relative paths', () => {
    expect(getSafeRelativePath('/')).toBe('/');
    expect(getSafeRelativePath('/search?category=mobiles')).toBe('/search?category=mobiles');
    expect(getSafeRelativePath('/item/lst-1001')).toBe('/item/lst-1001');
  });

  it('rejects absolute, protocol-relative, backslash, and empty targets', () => {
    expect(getSafeRelativePath('https://evil.example/phish')).toBe('/');
    expect(getSafeRelativePath('//evil.example/phish')).toBe('/');
    expect(getSafeRelativePath('/\\evil.example')).toBe('/');
    expect(getSafeRelativePath('javascript:alert(1)')).toBe('/');
    expect(getSafeRelativePath('')).toBe('/');
    expect(getSafeRelativePath(null)).toBe('/');
  });
});

describe('buildLoginRedirectUrl', () => {
  it('encodes safe paths and sanitizes unsafe ones', () => {
    expect(buildLoginRedirectUrl('/search?q=iphone')).toBe('/login?next=%2Fsearch%3Fq%3Diphone');
    expect(buildLoginRedirectUrl('https://evil.example')).toBe('/login?next=%2F');
  });
});
