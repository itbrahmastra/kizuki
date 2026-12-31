import { describe, expect, it } from 'vitest';
import {
  extractDateFromUrl,
  getTimeframeWindow,
  isHomepageOnlyUrl,
  isPaperWithinTimeframe,
  stripEmDashes,
} from '../src/shared/dateWindow.ts';
import { formatFeedPostText } from '../src/utils/formatting.ts';

describe('dateWindow & strict timeframe filtering', () => {
  const fixedNow = new Date('2026-12-31T20:00:00.000Z');

  it('computes strict 1-day and 7-day UTC windows', () => {
    const oneDay = getTimeframeWindow('past 24 hours (1 day)', fixedNow);
    expect(oneDay.days).toBe(1);
    expect(oneDay.startIso).toBe('2026-12-30');
    expect(oneDay.endIso).toBe('2026-12-31');

    const sevenDays = getTimeframeWindow('past 7 days', fixedNow);
    expect(sevenDays.days).toBe(7);
    expect(sevenDays.startIso).toBe('2026-12-24');
    expect(sevenDays.endIso).toBe('2026-12-31');
  });

  it('rejects 2024 and 2025 articles when timeframe is 1 day or 7 days', () => {
    const oneDay = getTimeframeWindow('past 24 hours (1 day)', fixedNow);
    const sevenDays = getTimeframeWindow('past 7 days', fixedNow);

    // Exact example reported by the user (Dec 30, 2024 Krebs article)
    const krebs2024 = {
      publishedDate: 'December 30, 2024',
      url: 'https://krebsonsecurity.com/2024/12/u-s-army-soldier-arrested-in-att-verizon-extortions/',
    };
    expect(isPaperWithinTimeframe(krebs2024, oneDay)).toBe(false);
    expect(isPaperWithinTimeframe(krebs2024, sevenDays)).toBe(false);

    // arXiv paper from Dec 2025
    const arxiv2025 = {
      publishedDate: 'December 2025',
      url: 'https://arxiv.org/abs/2512.02008',
    };
    expect(isPaperWithinTimeframe(arxiv2025, oneDay)).toBe(false);
    expect(isPaperWithinTimeframe(arxiv2025, sevenDays)).toBe(false);

    // Mislabelled date string, but URL clearly shows /2024/12/
    const spoofedDate = {
      publishedDate: 'December 31, 2026',
      url: 'https://krebsonsecurity.com/2024/12/old-post/',
    };
    expect(isPaperWithinTimeframe(spoofedDate, oneDay)).toBe(false);

    // Mislabelled date string, but arXiv ID clearly shows 2412 (Dec 2024)
    const spoofedArxiv = {
      publishedDate: 'December 31, 2026',
      url: 'https://arxiv.org/abs/2412.16339',
    };
    expect(isPaperWithinTimeframe(spoofedArxiv, sevenDays)).toBe(false);

    // Genuine recent article inside 1-day window
    const fresh = {
      publishedDate: 'December 30, 2026',
      url: 'https://therecord.media/2026/12/30/recent-breach-update',
    };
    expect(isPaperWithinTimeframe(fresh, oneDay)).toBe(true);
    expect(isPaperWithinTimeframe(fresh, sevenDays)).toBe(true);
  });

  it('extracts dates from blog paths and arXiv IDs', () => {
    expect(extractDateFromUrl('https://arxiv.org/abs/2412.16339')?.date.getUTCFullYear()).toBe(2024);
    expect(extractDateFromUrl('https://arxiv.org/abs/2512.02008')?.date.getUTCFullYear()).toBe(2025);
    expect(extractDateFromUrl('https://krebsonsecurity.com/2024/12/test/')?.date.getUTCFullYear()).toBe(2024);
  });

  it('detects homepage-only URLs', () => {
    expect(isHomepageOnlyUrl('https://arxiv.org')).toBe(true);
    expect(isHomepageOnlyUrl('https://krebsonsecurity.com/')).toBe(true);
    expect(isHomepageOnlyUrl('https://krebsonsecurity.com/2026/12/real-article/')).toBe(false);
  });

  it('strips em-dashes cleanly without touching URLs', () => {
    const input =
      'Cloudflare Radar — global traffic rose 12% -- read more at https://blog.cloudflare.com/some-slug--test';
    const output = stripEmDashes(input);
    expect(output).toBe(
      'Cloudflare Radar, global traffic rose 12%, read more at https://blog.cloudflare.com/some-slug--test',
    );
  });

  it('formatFeedPostText strips em-dashes and appends original article links when missing', () => {
    const formatted = formatFeedPostText(
      {
        feedPost: 'Linux TCP fix — patch bare-metal edge nodes today.',
        articleHeadline: 'Linux TCP Patch',
        articleSubtitle: 'Fix for fragmented packet race condition.',
        readTimeMinutes: 5,
        openingEssay: 'Summary.',
        sections: [
          {
            rank: 1,
            domain: 'Hacks & Vulnerabilities',
            heading: 'Linux Kernel TCP Race Fix',
            citationLine: 'Team · Blog · Dec 30, 2026',
            url: 'https://example.com/2026/12/tcp-fix',
            summary: 'Details.',
            takeaways: ['Patch now.'],
          },
        ],
        closingReflection: 'Close.',
        discussionPrompt: 'Have you patched?',
        hashtags: ['Cybersecurity', 'Linux'],
        coverImageUrl: '',
      },
      { boldHook: false, includeHashtags: true, includeSources: true },
    );

    expect(formatted).not.toContain('—');
    expect(formatted).toContain('https://example.com/2026/12/tcp-fix');
    expect(formatted).toContain('#Cybersecurity');
  });
});
