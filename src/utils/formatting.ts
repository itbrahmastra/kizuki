import type { ArticleSection, DomainKey, LinkedInDraft, PaperItem, ScheduleMode } from '../shared/types.ts';
import { stripEmDashes } from '../shared/dateWindow.ts';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function safeHref(url: string | undefined): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function getHostname(url: string | undefined): string {
  const safe = safeHref(url);
  if (!safe) return 'source';
  try {
    return new URL(safe).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Converts ASCII letters & digits in a short hook line to Unicode Mathematical Sans-Serif Bold
 * so emphasis renders natively in LinkedIn feed posts (which strip Markdown **asterisks**).
 */
export function toUnicodeBold(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (code === undefined) continue;
    if (code >= 65 && code <= 90) {
      out += String.fromCodePoint(0x1d5d4 + (code - 65));
    } else if (code >= 97 && code <= 122) {
      out += String.fromCodePoint(0x1d5ee + (code - 97));
    } else if (code >= 48 && code <= 57) {
      out += String.fromCodePoint(0x1d7ec + (code - 48));
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Returns the next high-engagement weekday morning slot (Tuesday, Wednesday, or Thursday at 08:30 AM local).
 */
export function getOptimalScheduleSlot(): Date {
  const now = new Date();
  const candidate = new Date(now);
  candidate.setSeconds(0, 0);
  candidate.setHours(8, 30, 0, 0);

  // Move forward at least 1 hour from now
  if (candidate.getTime() <= now.getTime() + 60 * 60 * 1000) {
    candidate.setDate(candidate.getDate() + 1);
  }

  // Prefer Tue (2), Wed (3), Thu (4)
  for (let i = 0; i < 7; i++) {
    const day = candidate.getDay();
    if (day === 2 || day === 3 || day === 4) {
      return candidate;
    }
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate;
}

export function toLocalDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toLocalTimeInput(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

export function formatReadableDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatScheduleModeLabel(mode: ScheduleMode): string {
  if (mode === 'immediate') return 'Immediate';
  if (mode === 'optimal') return 'Optimal Window';
  return 'Custom Schedule';
}

export function formatFeedPostText(
  draft: LinkedInDraft,
  options?: {
    boldHook?: boolean;
    includeHashtags?: boolean;
    includeSources?: boolean;
    papers?: PaperItem[];
  },
): string {
  const boldHook = options?.boldHook ?? true;
  const includeHashtags = options?.includeHashtags ?? true;
  const includeSources = options?.includeSources ?? true;
  let rawBody = stripEmDashes(draft.feedPost.trim().replace(/\*\*(.*?)\*\*/g, '$1'));

  // Separate paragraphs with clean double newlines
  const rawParagraphs = rawBody.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const formattedParagraphs: string[] = [];

  for (let i = 0; i < rawParagraphs.length; i++) {
    let p = rawParagraphs[i];

    // Strip any trailing signature lines like "\n\n- Name"
    p = p.replace(/\n+\s*[\u2014-]\s*[A-Z][A-Za-z .]{1,40}$/i, '').trim();

    if (boldHook && i === 0 && p.length <= 260) {
      // Bold opening hook paragraph in Unicode bold
      p = toUnicodeBold(p);
    } else if (boldHook) {
      // Bold subheadings like "Key findings..." or "Takeaways:"
      if (/^(key findings|takeaways|core findings|summary|observations):?/i.test(p)) {
        p = toUnicodeBold(p.endsWith(':') ? p : `${p}:`);
      } else {
        // Bold bullet labels: "- Label: text" -> "• 𝗟𝗮𝗯𝗲𝗹: text" with double spacing between bullets
        const lines = p.split('\n').map((l) => l.trim()).filter(Boolean);
        const formattedLines = lines.map((line) => {
          const bulletMatch = line.match(/^(\s*[-•*]\s*)([^:\n]{2,35}:)(.*)$/);
          if (bulletMatch) {
            const label = bulletMatch[2].trim();
            const rest = bulletMatch[3].trim();
            return `• ${toUnicodeBold(label)} ${rest}`;
          }
          if (line.startsWith('- ') || line.startsWith('• ')) {
            return `• ${line.replace(/^[-•*]\s*/, '')}`;
          }
          return line;
        });
        p = formattedLines.join('\n\n');
      }
    }

    if (p) formattedParagraphs.push(p);
  }

  let body = formattedParagraphs.join('\n\n');

  // Always include clean, compact original article links without bloated titles
  if (includeSources && !/https?:\/\//i.test(body)) {
    const candidates =
      options?.papers && options.papers.length > 0
        ? options.papers.map((p) => ({
            venue: p.venue ? p.venue.split('/')[0].split(',')[0].trim() : getHostname(p.url),
            url: safeHref(p.url),
          }))
        : draft.sections.map((s) => ({
            venue: getHostname(s.url),
            url: safeHref(s.url),
          }));

    const unique = new Map<string, string>();
    for (const c of candidates) {
      if (c.url && !unique.has(c.url)) {
        unique.set(c.url, c.venue || getHostname(c.url));
      }
      if (unique.size >= 4) break;
    }

    if (unique.size > 0) {
      const sourceLines: string[] = [];
      for (const [url, venue] of unique.entries()) {
        sourceLines.push(`• ${venue}: ${url}`);
      }
      const sourcesHeading = boldHook ? toUnicodeBold('Sources:') : 'Sources:';
      body = `${body}\n\n${sourcesHeading}\n\n${sourceLines.join('\n\n')}`;
    }
  }

  if (includeHashtags && !body.includes('#') && draft.hashtags.length > 0) {
    const tags = draft.hashtags
      .map((h) => `#${h.replace(/^#+/, '').replace(/\s+/g, '')}`)
      .join(' ');
    body = `${body}\n\n${tags}`;
  }

  return stripEmDashes(body);
}

export function getDomainHashtags(domain: DomainKey | string): string[] {
  switch (domain) {
    case 'Networking':
      return ['#Networking', '#ComputerNetworking', '#CloudInfrastructure', '#TechResearch'];
    case 'Cybersecurity':
      return ['#Cybersecurity', '#InfoSec', '#SecurityArchitecture', '#AppSec', '#TechResearch'];
    case 'Hacks & Vulnerabilities':
      return ['#Cybersecurity', '#ZeroDay', '#VulnerabilityResearch', '#ExploitAnalysis', '#InfoSec'];
    case 'Data Breaches':
      return ['#DataBreach', '#Cybersecurity', '#IncidentResponse', '#ThreatIntel', '#Security'];
    case 'Machine Learning':
      return ['#MachineLearning', '#AI', '#DeepLearning', '#MLOps', '#TechResearch'];
    case 'AI & LLM':
      return ['#GenerativeAI', '#LLMs', '#ArtificialIntelligence', '#FrontierAI', '#TechResearch'];
    case 'Quantum Computing':
      return ['#QuantumComputing', '#QuantumTech', '#DeepTech', '#Physics', '#TechResearch'];
    case 'Medical & Healthcare AI':
      return ['#MedicalAI', '#HealthcareTech', '#BiomedicalResearch', '#ClinicalTrials', '#TechResearch'];
    case 'Robotics & Autonomous Systems':
      return ['#Robotics', '#RobotLearning', '#EmbodiedAI', '#AutonomousSystems', '#TechResearch'];
    case 'Privacy & Digital Rights':
      return ['#Privacy', '#DigitalRights', '#Cryptography', '#Surveillance', '#Security'];
    case 'Distributed Systems & IT':
      return ['#DistributedSystems', '#CloudArchitecture', '#SRE', '#SoftwareEngineering', '#TechResearch'];
    default:
      return ['#TechResearch', '#SoftwareEngineering', '#SystemsArchitecture'];
  }
}

export function formatPaperSpotlightPost(
  paper: PaperItem,
  section?: ArticleSection,
): string {
  const domain = paper.domain;
  const cleanTitle = stripEmDashes(paper.title);
  const heading = toUnicodeBold(`Breakthrough in ${domain}: ${cleanTitle}`);

  // Detail narrative from article section or paper breakthrough
  const rawDetail = stripEmDashes(
    section?.summary && section.summary.trim().length > 0
      ? section.summary.trim()
      : paper.breakthrough?.trim() || '',
  );

  // Multi-point technical findings with bold labels and double line spacing
  const takeaways: string[] = [];
  if (section?.takeaways && section.takeaways.length > 0) {
    for (const t of section.takeaways) {
      if (t.trim()) {
        const text = stripEmDashes(t.trim());
        const match = text.match(/^([^:\n]{2,30}:)(.*)$/);
        if (match) {
          takeaways.push(`• ${toUnicodeBold(match[1].trim())} ${match[2].trim()}`);
        } else {
          takeaways.push(`• ${text}`);
        }
      }
    }
  } else {
    if (paper.breakthrough) {
      takeaways.push(`• ${toUnicodeBold('Core Innovation:')} ${stripEmDashes(paper.breakthrough.trim())}`);
    }
    if (paper.strategicTakeaway) {
      takeaways.push(`• ${toUnicodeBold('Systems Impact:')} ${stripEmDashes(paper.strategicTakeaway.trim())}`);
    }
  }

  const takeawaysBlock =
    takeaways.length > 0
      ? `\n\n${toUnicodeBold('Key Technical Findings & Methodology:')}\n\n${takeaways.join('\n\n')}`
      : '';

  const strategicBlock =
    paper.strategicTakeaway
      ? `\n\n${toUnicodeBold('Strategic Takeaway for Engineering Leaders:')}\n\n${stripEmDashes(paper.strategicTakeaway.trim())}`
      : '';

  const articleUrl = safeHref(paper.url) || safeHref(section?.url);
  const linkBlock = articleUrl
    ? `\n\n${toUnicodeBold('Read the original article:')}\n\n${articleUrl}`
    : '';

  const hashtags = getDomainHashtags(domain).join(' ');

  return stripEmDashes(
    `${heading}

${rawDetail}${takeawaysBlock}${strategicBlock}${linkBlock}

${hashtags}`.trim(),
  );
}

export function formatFirstCommentSources(
  draft: LinkedInDraft,
  papers?: PaperItem[],
): string {
  const lines: string[] = ['Sources & papers referenced above:', ''];
  if (papers && papers.length > 0) {
    for (const p of papers) {
      const safe = safeHref(p.url);
      lines.push(`${p.rank}. ${p.title} (${p.venue})`);
      if (safe) lines.push(safe);
      lines.push('');
    }
  } else {
    for (const sec of draft.sections) {
      const safe = safeHref(sec.url);
      lines.push(`${sec.rank}. ${sec.heading}`);
      if (safe) lines.push(safe);
      lines.push('');
    }
  }
  return lines.join('\n').trim();
}

export function formatArticleMarkdown(draft: LinkedInDraft): string {
  const lines: string[] = [
    `# ${stripEmDashes(draft.articleHeadline)}`,
    '',
    `*${stripEmDashes(draft.articleSubtitle)}*`,
    '',
    `Reading time: ${draft.readTimeMinutes} min`,
    '',
    stripEmDashes(draft.openingEssay),
    '',
    '---',
    '',
  ];

  for (const sec of draft.sections) {
    lines.push(`## ${sec.rank}. ${stripEmDashes(sec.heading)}`);
    lines.push(`*${sec.domain} · ${stripEmDashes(sec.citationLine)}*`);
    lines.push('');
    lines.push(stripEmDashes(sec.summary));
    lines.push('');
    for (const t of sec.takeaways) {
      lines.push(`- ${stripEmDashes(t)}`);
    }
    const safe = safeHref(sec.url);
    if (safe) {
      lines.push('');
      lines.push(`Original article: ${safe}`);
    }
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  lines.push(stripEmDashes(draft.closingReflection));
  lines.push('');
  lines.push(`**Discussion:** ${stripEmDashes(draft.discussionPrompt)}`);
  lines.push('');
  lines.push(draft.hashtags.map((h) => `#${h.replace(/^#+/, '')}`).join(' '));
  return lines.join('\n');
}

export function formatArticlePlainText(draft: LinkedInDraft): string {
  const lines: string[] = [
    stripEmDashes(draft.articleHeadline),
    stripEmDashes(draft.articleSubtitle),
    `Reading time: ${draft.readTimeMinutes} min`,
    '',
    stripEmDashes(draft.openingEssay),
    '',
  ];
  for (const sec of draft.sections) {
    lines.push(`${sec.rank}. ${stripEmDashes(sec.heading)}`);
    lines.push(`${sec.domain} · ${stripEmDashes(sec.citationLine)}`);
    lines.push(stripEmDashes(sec.summary));
    for (const t of sec.takeaways) {
      lines.push(`- ${stripEmDashes(t)}`);
    }
    const safe = safeHref(sec.url);
    if (safe) lines.push(`Original article: ${safe}`);
    lines.push('');
  }
  lines.push(stripEmDashes(draft.closingReflection));
  lines.push('');
  lines.push(stripEmDashes(draft.discussionPrompt));
  lines.push('');
  lines.push(draft.hashtags.map((h) => `#${h.replace(/^#+/, '')}`).join(' '));
  return lines.join('\n');
}

/**
 * Generates clean, XSS-safe semantic HTML for pasting directly into LinkedIn's native Article editor.
 */
export function formatArticleHtml(draft: LinkedInDraft): string {
  const parts: string[] = [
    `<h1>${escapeHtml(stripEmDashes(draft.articleHeadline))}</h1>`,
    `<p><em>${escapeHtml(stripEmDashes(draft.articleSubtitle))}</em></p>`,
    `<p><strong>${escapeHtml(String(draft.readTimeMinutes))} min read</strong></p>`,
  ];

  for (const para of stripEmDashes(draft.openingEssay).split(/\n{2,}/)) {
    const clean = para.trim();
    if (clean) parts.push(`<p>${escapeHtml(clean)}</p>`);
  }

  for (const sec of draft.sections) {
    parts.push(`<h2>${sec.rank}. ${escapeHtml(stripEmDashes(sec.heading))}</h2>`);
    parts.push(`<p><em>${escapeHtml(sec.domain)} · ${escapeHtml(stripEmDashes(sec.citationLine))}</em></p>`);
    parts.push(`<p>${escapeHtml(stripEmDashes(sec.summary))}</p>`);
    if (sec.takeaways.length > 0) {
      parts.push('<ul>');
      for (const t of sec.takeaways) {
        parts.push(`<li>${escapeHtml(stripEmDashes(t))}</li>`);
      }
      parts.push('</ul>');
    }
    const safe = safeHref(sec.url);
    if (safe) {
      parts.push(
        `<p>Original article: <a href="${escapeHtml(safe)}">${escapeHtml(safe)}</a></p>`,
      );
    }
  }

  parts.push(`<p>${escapeHtml(stripEmDashes(draft.closingReflection))}</p>`);
  parts.push(`<p><strong>Discussion:</strong> ${escapeHtml(stripEmDashes(draft.discussionPrompt))}</p>`);
  const tags = draft.hashtags
    .map((h) => `#${escapeHtml(h.replace(/^#+/, '').replace(/\s+/g, ''))}`)
    .join(' ');
  if (tags) parts.push(`<p>${tags}</p>`);
  return parts.join('\n');
}

export async function copyTextReliable(text: string): Promise<boolean> {
  // Preserve empty line breaks for LinkedIn editor paste:
  // LinkedIn collapses empty lines if they only contain \n\n.
  // Using zero-width space (\u200B) on empty lines forces LinkedIn to keep the line break!
  const plainText = text.replace(/\n\s*\n/g, '\n\u200B\n');

  // Convert plain text with paragraphs and links into clean HTML for rich paste
  const htmlParagraphs = text
    .split(/\n\s*\n/)
    .map((p) => {
      const escaped = escapeHtml(p).replace(/\n/g, '<br>');
      const linked = escaped.replace(
        /(https?:\/\/[^\s<]+)/g,
        '<a href="$1">$1</a>',
      );
      return `<p>${linked}</p>`;
    })
    .join('');

  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
        'text/html': new Blob([htmlParagraphs], { type: 'text/html' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(plainText);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy (useful inside restricted iframes)
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = plainText;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function copyRichArticleToClipboard(draft: LinkedInDraft): Promise<'rich' | 'plain' | 'failed'> {
  const html = formatArticleHtml(draft);
  const plain = formatArticlePlainText(draft);

  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return 'rich';
    }
  } catch {
    // Fallback to plain text if ClipboardItem is blocked in iframe context
  }

  const ok = await copyTextReliable(plain);
  return ok ? 'plain' : 'failed';
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadCoverImage(imageUrl: string, filename = 'linkedin-article-cover.jpg'): Promise<boolean> {
  try {
    const resp = await fetch(imageUrl);
    if (!resp.ok) return false;
    const blob = await resp.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objectUrl);
    return true;
  } catch {
    return false;
  }
}

