import { describe, it, expect } from 'vitest';

describe('Module groups — validation slug', () => {
  const slugRegex = /^[a-z0-9-]+$/;

  it('accepte un slug valide', () => {
    expect(slugRegex.test('support-it')).toBe(true);
    expect(slugRegex.test('rh-2026')).toBe(true);
  });

  it('rejette un slug avec majuscules', () => {
    expect(slugRegex.test('Support-IT')).toBe(false);
  });

  it('rejette un slug avec espaces', () => {
    expect(slugRegex.test('support it')).toBe(false);
  });

  it('rejette un slug vide', () => {
    expect(slugRegex.test('')).toBe(false);
  });
});

describe('Module groups — validation email inbound', () => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  it('accepte un email valide', () => {
    expect(emailRegex.test('support@lgt.local')).toBe(true);
  });

  it('rejette un email invalide', () => {
    expect(emailRegex.test('pas-un-email')).toBe(false);
  });
});
