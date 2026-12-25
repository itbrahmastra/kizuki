import { describe, expect, it } from 'vitest';
import { sanitizeExternalUrl } from '../server/store.js';

describe('sanitizeExternalUrl', () => {
  it('allows valid https urls', () => {
    expect(sanitizeExternalUrl('https://example.com')).toBe('https://example.com/');
  });

  it('allows valid http urls', () => {
    expect(sanitizeExternalUrl('http://example.com')).toBe('http://example.com/');
  });

  it('rejects ftp and javascript urls', () => {
    expect(sanitizeExternalUrl('ftp://example.com')).toBe('');
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBe('');
  });

  it('handles invalid inputs gracefully', () => {
    expect(sanitizeExternalUrl(undefined)).toBe('');
    expect(sanitizeExternalUrl('')).toBe('');
    expect(sanitizeExternalUrl('not-a-url')).toBe('');
  });
});
