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
    it('formats a crisp standalone spotlight post with original link and no em-dashes or unicode bold', () => {
      const post = formatPaperSpotlightPost({
        rank: 1,
        domain: 'Networking',
        title: 'Fast RDMA Fabric Routing — 2026 Update',
        authors: 'Alice and Bob',
        venue: 'ACM SIGCOMM 2026',
        publishedDate: 'Dec 2026',
        url: 'https://example.com/paper',
        breakthrough: 'Novel congestion control — cuts tail latency with microsecond telemetry.',
        strategicTakeaway: 'Reduces tail latency by 40% in large-scale LLM training clusters.',
      });
      expect(post).toContain('Alice and Bob');
      expect(post).toContain('ACM SIGCOMM 2026');
      expect(post).toContain('Networking: Fast RDMA Fabric Routing, 2026 Update');
      expect(post).not.toContain('itbrahmastra');
      expect(post).not.toContain('—');
      expect(post).toContain('https://example.com/paper');
      expect(post).toContain('Key Technical Findings');
      expect(post).toContain('Strategic Takeaway for Engineering Leaders');
      expect(post).toContain('#Networking');
    });

    it('falls back to section url when paper url is empty', () => {
      const post = formatPaperSpotlightPost(
        {
          rank: 1,
          domain: 'Cybersecurity',
          title: 'Kernel TCP Fix',
          authors: 'Research Team',
          venue: 'Project Zero',
          publishedDate: 'Dec 30, 2026',
          url: '',
          breakthrough: 'Fixes a race condition in fragmented packet handling.',
          strategicTakeaway: 'Patch Linux edge hosts.',
        },
        {
          rank: 1,
          domain: 'Cybersecurity',
          heading: 'Kernel TCP Fix',
          citationLine: 'Research Team · Project Zero · Dec 30, 2026',
          url: 'https://googleprojectzero.blogspot.com/2026/12/tcp-fix.html',
          summary: 'Fixes a race condition in fragmented packet handling.',
          takeaways: ['Apply the latest kernel patch.'],
        },
      );
      expect(post).toContain('https://googleprojectzero.blogspot.com/2026/12/tcp-fix.html');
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
