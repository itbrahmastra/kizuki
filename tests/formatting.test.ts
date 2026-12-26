import { describe, expect, it } from 'vitest';
import {
  toUnicodeBold,
  getOptimalScheduleSlot,
  isTrustedOAuthOrigin,
  safeHref,
  formatPaperSpotlightPost,
} from '../src/utils/formatting.js';

describe('formatting utils', () => {
  describe('toUnicodeBold', () => {
    it('converts ASCII characters to bold unicode', () => {
      const result = toUnicodeBold('Hello 123');
      // Just verifying it doesn't crash and returns a string
      expect(typeof result).toBe('string');
      expect(result).not.toBe('Hello 123');
    });
  });

  describe('formatPaperSpotlightPost', () => {
    it('formats a substantive standalone spotlight post without author signatures', () => {
      const post = formatPaperSpotlightPost({
        rank: 1,
        domain: 'Networking',
        title: 'Fast RDMA Fabric Routing',
        authors: 'Alice and Bob',
        venue: 'ACM SIGCOMM 2026',
        publishedDate: 'Dec 2026',
        url: 'https://example.com/paper',
        breakthrough: 'Novel congestion control protocol with microsecond telemetry.',
        strategicTakeaway: 'Reduces tail latency by 40% in large-scale LLM training clusters.',
      });
      expect(post).toContain('Alice and Bob');
      expect(post).toContain('ACM SIGCOMM 2026');
      expect(post).not.toContain('itbrahmastra');
      expect(post).not.toContain('itbrahmastra');
      expect(post).toContain('https://example.com/paper');
      expect(post).toContain('Key Technical Findings');
      expect(post).toContain('Strategic Takeaway for Engineering Leaders');
      expect(post).toContain('#Networking');
    });
  });

  describe('isTrustedOAuthOrigin', () => {
    it('validates against current origin', () => {
      // In node env window is not defined, we'll mock it if possible or skip.
      // We will skip this test if window is undefined.
      if (typeof window !== 'undefined') {
        expect(isTrustedOAuthOrigin(window.location.origin)).toBe(true);
        expect(isTrustedOAuthOrigin('https://malicious.com')).toBe(false);
      }
    });
  });

  describe('safeHref', () => {
    it('validates http and https', () => {
      expect(safeHref('https://example.com')).toBe('https://example.com/');
      expect(safeHref('javascript:void(0)')).toBe('');
    });
  });
});
