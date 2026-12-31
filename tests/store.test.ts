import { describe, expect, it } from 'vitest';
import { sanitizeExternalUrl } from '../server/store.js';
import { DEFAULT_RESEARCH_SOURCES } from '../src/shared/types.ts';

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

describe('DEFAULT_RESEARCH_SOURCES', () => {
  it('contains expected sources including medical, robotics, privacy, and IT feeds', () => {
    expect(DEFAULT_RESEARCH_SOURCES.length).toBeGreaterThanOrEqual(67);
    expect(DEFAULT_RESEARCH_SOURCES.some((s) => s.name === 'Nature Medicine')).toBe(true);
    expect(DEFAULT_RESEARCH_SOURCES.some((s) => s.name.includes('Science Robotics'))).toBe(true);
    expect(DEFAULT_RESEARCH_SOURCES.some((s) => s.name.includes('EFF Deeplinks'))).toBe(true);
    expect(DEFAULT_RESEARCH_SOURCES.some((s) => s.name.includes('ACM Queue'))).toBe(true);
    expect(DEFAULT_RESEARCH_SOURCES.some((s) => s.name.includes('PRX Quantum'))).toBe(true);
  });
});
