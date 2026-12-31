export interface TimeframeWindow {
  label: string;
  days: number;
  startDate: Date;
  endDate: Date;
  startIso: string;
  endIso: string;
  startReadable: string;
  endReadable: string;
}

export interface ParsedDateInfo {
  date: Date;
  precision: 'day' | 'month' | 'year';
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toReadableDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

function endOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
}

/**
 * Parses a UI timeframe label (for example "past 24 hours (1 day)" or "past 7 days")
 * into concrete UTC start/end date bounds relative to `now`.
 */
export function getTimeframeWindow(timeframe: string, now: Date = new Date()): TimeframeWindow {
  const lower = (timeframe || '').toLowerCase();
  let days = 30;

  if (lower.includes('24 hour') || lower.includes('1 day') || lower.includes('today')) {
    days = 1;
  } else if (lower.includes('7 day') || lower.includes('1 week') || lower.includes('past week')) {
    days = 7;
  } else if (lower.includes('14 day') || lower.includes('2 week')) {
    days = 14;
  } else if (lower.includes('30 day') || lower.includes('1 month') || lower.includes('past month')) {
    days = 30;
  } else if (lower.includes('90 day') || lower.includes('3 month')) {
    days = 90;
  } else if (lower.includes('6 month') || lower.includes('180 day')) {
    days = 183;
  } else if (lower.includes('12 month') || lower.includes('1 year') || lower.includes('past year')) {
    days = 365;
  } else {
    const match = lower.match(/(\d+)\s*(hour|hr|day|week|month|year)/);
    if (match) {
      const n = Number(match[1]);
      const unit = match[2];
      if (unit.startsWith('hour') || unit.startsWith('hr')) {
        days = Math.max(1, Math.ceil(n / 24));
      } else if (unit.startsWith('day')) {
        days = Math.max(1, n);
      } else if (unit.startsWith('week')) {
        days = Math.max(1, n * 7);
      } else if (unit.startsWith('month')) {
        days = Math.max(1, n * 30);
      } else if (unit.startsWith('year')) {
        days = Math.max(1, n * 365);
      }
    }
  }

  const endDate = endOfUtcDay(now);
  const startBase = startOfUtcDay(now);
  startBase.setUTCDate(startBase.getUTCDate() - days);

  return {
    label: timeframe || `past ${days} days`,
    days,
    startDate: startBase,
    endDate,
    startIso: toIsoDate(startBase),
    endIso: toIsoDate(endDate),
    startReadable: toReadableDate(startBase),
    endReadable: toReadableDate(endDate),
  };
}

/**
 * Parses common publication date formats returned by search/LLM output.
 */
export function parsePublishedDate(raw: string | undefined, now: Date = new Date()): ParsedDateInfo | null {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;
  const lower = s.toLowerCase();

  // Relative phrases
  if (lower.includes('today') || lower.includes('just now')) {
    return { date: startOfUtcDay(now), precision: 'day' };
  }
  if (lower.includes('yesterday')) {
    const d = startOfUtcDay(now);
    d.setUTCDate(d.getUTCDate() - 1);
    return { date: d, precision: 'day' };
  }
  const relHours = lower.match(/(\d+)\s*(?:hour|hr|minute|min)s?\s*ago/);
  if (relHours) {
    const hours = Number(relHours[1]);
    return { date: new Date(now.getTime() - hours * 3600 * 1000), precision: 'day' };
  }
  const relDays = lower.match(/(\d+)\s*days?\s*ago/);
  if (relDays) {
    const d = startOfUtcDay(now);
    d.setUTCDate(d.getUTCDate() - Number(relDays[1]));
    return { date: d, precision: 'day' };
  }
  const relWeeks = lower.match(/(\d+)\s*weeks?\s*ago/);
  if (relWeeks) {
    const d = startOfUtcDay(now);
    d.setUTCDate(d.getUTCDate() - Number(relWeeks[1]) * 7);
    return { date: d, precision: 'day' };
  }

  // ISO YYYY-MM-DD
  const isoFull = s.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoFull) {
    const year = Number(isoFull[1]);
    const month = Number(isoFull[2]) - 1;
    const day = Number(isoFull[3]);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return { date: new Date(Date.UTC(year, month, day)), precision: 'day' };
    }
  }

  // "December 30, 2026" or "Dec 30 2026"
  const mdy = s.match(/\b([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/);
  if (mdy) {
    const month = MONTH_MAP[mdy[1].toLowerCase()];
    const day = Number(mdy[2]);
    const year = Number(mdy[3]);
    if (month !== undefined && day >= 1 && day <= 31) {
      return { date: new Date(Date.UTC(year, month, day)), precision: 'day' };
    }
  }

  // "30 December 2026"
  const dmy = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\.?,?\s+(20\d{2})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = MONTH_MAP[dmy[2].toLowerCase()];
    const year = Number(dmy[3]);
    if (month !== undefined && day >= 1 && day <= 31) {
      return { date: new Date(Date.UTC(year, month, day)), precision: 'day' };
    }
  }

  // ISO YYYY-MM
  const isoMonth = s.match(/\b(20\d{2})-(\d{1,2})\b/);
  if (isoMonth) {
    const year = Number(isoMonth[1]);
    const month = Number(isoMonth[2]) - 1;
    if (month >= 0 && month <= 11) {
      return { date: new Date(Date.UTC(year, month, 1)), precision: 'month' };
    }
  }

  // "December 2024" or "Dec 2025"
  const my = s.match(/\b([A-Za-z]+)\.?\s+(20\d{2})\b/);
  if (my) {
    const month = MONTH_MAP[my[1].toLowerCase()];
    const year = Number(my[2]);
    if (month !== undefined) {
      return { date: new Date(Date.UTC(year, month, 1)), precision: 'month' };
    }
  }

  // Year only "2024"
  const yearOnly = s.match(/\b(20\d{2})\b/);
  if (yearOnly) {
    return { date: new Date(Date.UTC(Number(yearOnly[1]), 0, 1)), precision: 'year' };
  }

  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    return { date: new Date(parsed), precision: 'day' };
  }

  return null;
}

/**
 * Extracts publication date hints embedded in article URLs, such as
 * /2024/12/slug or arXiv IDs (arxiv.org/abs/2412.16339 -> Dec 2024).
 */
export function extractDateFromUrl(rawUrl: string | undefined): ParsedDateInfo | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;

  // arXiv ID pattern: /abs/YYMM.NNNNN or /pdf/YYMM.NNNNN
  if (host.includes('arxiv.org')) {
    const arxivMatch = pathname.match(/\/(?:abs|pdf|html)\/(\d{2})(\d{2})\.\d+/i);
    if (arxivMatch) {
      const year = 2000 + Number(arxivMatch[1]);
      const month = Number(arxivMatch[2]) - 1;
      if (year >= 2007 && year <= 2099 && month >= 0 && month <= 11) {
        return { date: new Date(Date.UTC(year, month, 1)), precision: 'month' };
      }
    }
  }

  // Blog/news date path: /YYYY/MM/DD/
  const ymdPath = pathname.match(/\/(20\d{2})\/(\d{2})\/(\d{2})(?:\/|$|-)/);
  if (ymdPath) {
    const year = Number(ymdPath[1]);
    const month = Number(ymdPath[2]) - 1;
    const day = Number(ymdPath[3]);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return { date: new Date(Date.UTC(year, month, day)), precision: 'day' };
    }
  }

  // Blog/news date path: /YYYY/MM/
  const ymPath = pathname.match(/\/(20\d{2})\/(\d{2})(?:\/|$|-)/);
  if (ymPath) {
    const year = Number(ymPath[1]);
    const month = Number(ymPath[2]) - 1;
    if (month >= 0 && month <= 11) {
      return { date: new Date(Date.UTC(year, month, 1)), precision: 'month' };
    }
  }

  return null;
}

function isParsedDateWithinWindow(info: ParsedDateInfo, window: TimeframeWindow): boolean {
  const start = window.startDate.getTime();
  const end = window.endDate.getTime();

  if (info.precision === 'day') {
    const ts = info.date.getTime();
    return ts >= start && ts <= end + 24 * 60 * 60 * 1000;
  }

  if (info.precision === 'month') {
    const monthStart = new Date(Date.UTC(info.date.getUTCFullYear(), info.date.getUTCMonth(), 1)).getTime();
    const monthEnd = new Date(Date.UTC(info.date.getUTCFullYear(), info.date.getUTCMonth() + 1, 0, 23, 59, 59, 999)).getTime();
    if (monthEnd < start || monthStart > end) {
      return false;
    }
    // For narrow windows (<= 14 days), a month-only date cannot confirm recency if the month started before the window.
    if (window.days <= 14 && monthStart < start) {
      return false;
    }
    return true;
  }

  // year-only precision
  const yearStart = new Date(Date.UTC(info.date.getUTCFullYear(), 0, 1)).getTime();
  const yearEnd = new Date(Date.UTC(info.date.getUTCFullYear(), 11, 31, 23, 59, 59, 999)).getTime();
  if (yearEnd < start || yearStart > end) {
    return false;
  }
  return window.days >= 180;
}

/**
 * Checks whether a curated paper falls inside the selected timeframe window,
 * inspecting both its publishedDate string and any date embedded in its URL.
 */
export function isPaperWithinTimeframe(
  paper: { publishedDate?: string; url?: string },
  window: TimeframeWindow,
): boolean {
  const urlDate = extractDateFromUrl(paper.url);
  if (urlDate && !isParsedDateWithinWindow(urlDate, window)) {
    return false;
  }

  const pubDate = parsePublishedDate(paper.publishedDate, window.endDate);
  if (!pubDate) {
    // Reject undated items on strict short windows unless URL proves it is inside window.
    if (urlDate && isParsedDateWithinWindow(urlDate, window)) {
      return true;
    }
    return window.days >= 90;
  }

  return isParsedDateWithinWindow(pubDate, window);
}

/**
 * Returns true if a URL is just a domain root/homepage with no article path.
 */
export function isHomepageOnlyUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return true;
  try {
    const parsed = new URL(rawUrl.trim());
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return cleanPath === '' && parsed.search === '';
  } catch {
    return true;
  }
}

/**
 * Removes em-dashes ("—") and spaced en-dashes (" – ") from prose without corrupting URLs.
 * Replaces them with clear, natural punctuation suited for concise technical writing.
 */
export function stripEmDashes(text: string): string {
  if (!text) return text;
  // Temporarily protect URLs so their query/path characters stay untouched
  const urls: string[] = [];
  const withPlaceholders = text.replace(/https?:\/\/[^\s)>"']+/g, (match) => {
    urls.push(match);
    return `__URL_PLACEHOLDER_${urls.length - 1}__`;
  });

  let cleaned = withPlaceholders
    // Handle leading em-dash bullets or attribution lines: "\n— text" -> "\n- text"
    .replace(/(^|\n)\s*[\u2014\u2015]+\s*/g, '$1- ')
    // Handle inline em-dashes paired or single: "word — word" -> "word, word"
    .replace(/\s*[\u2014\u2015]+\s*/g, ', ')
    // Handle spaced en-dash separators used like em-dashes: "word – word" -> "word: word"
    .replace(/\s+\u2013\s+/g, ': ')
    // Clean up double-hyphens used as em-dashes inside prose: "word -- word" -> "word, word"
    .replace(/\s+--\s+/g, ', ')
    // Clean up accidental punctuation collisions
    .replace(/,\s*([.,;:!?])/g, '$1')
    .replace(/([.:;!?]),\s*/g, '$1 ')
    .replace(/,\s*,\s*/g, ', ')
    .replace(/:\s*:\s*/g, ': ')
    .replace(/,\s*$/gm, '');

  // Restore protected URLs
  cleaned = cleaned.replace(/__URL_PLACEHOLDER_(\d+)__/g, (_m, idx) => urls[Number(idx)] ?? '');
  return cleaned;
}
