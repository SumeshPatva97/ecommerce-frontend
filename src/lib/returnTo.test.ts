import { describe, expect, it } from 'vitest';

import { loginUrl, safeReturnTo } from './returnTo';

describe('safeReturnTo', () => {
  it('follows a path on this site, with its query and fragment', () => {
    expect(safeReturnTo('/checkout')).toBe('/checkout');
    expect(safeReturnTo('/c/earrings?brand=a&page=2#grid')).toBe('/c/earrings?brand=a&page=2#grid');
  });

  it('falls back when nothing was given', () => {
    expect(safeReturnTo(null)).toBe('/account');
    expect(safeReturnTo(undefined, '/')).toBe('/');
    expect(safeReturnTo('')).toBe('/account');
  });

  it('refuses every way of leaving the site (open redirect)', () => {
    for (const hostile of [
      'https://evil.example/login',
      '//evil.example',
      '/\\evil.example',
      '\\\\evil.example',
      'javascript:alert(1)',
      'evil.example',
      '/ok\n//evil.example',
      '/\t/evil.example',
    ]) {
      expect(safeReturnTo(hostile)).toBe('/account');
    }
  });

  it('never sends a signed-in visitor back to a sign-in page', () => {
    for (const page of [
      '/login',
      '/register?x=1',
      '/forgot-password',
      '/reset-password?token=abc',
    ]) {
      expect(safeReturnTo(page)).toBe('/account');
    }
  });
});

describe('loginUrl', () => {
  it('carries the current page, encoded', () => {
    expect(loginUrl('/c/earrings?brand=a&page=2')).toBe(
      '/login?returnTo=%2Fc%2Fearrings%3Fbrand%3Da%26page%3D2',
    );
  });
});
