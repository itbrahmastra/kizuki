import { GoogleGenAI } from '@google/genai';
import type {
  CancellationFeedback,
  DomainKey,
  LinkedInDraft,
  PaperItem,
  ResearchSource,
  ScoutSource,
} from '../src/shared/types.ts';
import { COVER_OPTIONS } from '../src/shared/types.ts';
import { sanitizeExternalUrl } from './store.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please check Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function getScoutModel(): string {
  const m = process.env['GEMINI_SCOUT_MODEL'];
  if (!m || m === 'gemini-2.5-pro' || m === 'models/gemini-2.5-pro') return 'gemini-3.8-flash';
  return m;
}
export function getCuratorModel(): string {
  const m = process.env['GEMINI_CURATOR_MODEL'];
  if (!m || m === 'gemini-2.5-pro' || m === 'models/gemini-2.5-pro') return 'gemini-3.8-flash';
  return m;
}
export function getDrafterModel(): string {
  const m = process.env['GEMINI_DRAFTER_MODEL'];
  if (!m || m === 'gemini-2.5-pro' || m === 'models/gemini-2.5-pro') return 'gemini-3.8-flash';
  return m;
}

export async function testGeminiApiKey(
  apiKey?: string,
  model?: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const key = apiKey || process.env['GEMINI_API_KEY'];
    if (!key) {
      return { ok: false, error: 'GEMINI_API_KEY is not configured.' };
    }
    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const targetModel = model || getScoutModel();
    const result = await ai.models.generateContent({
      model: targetModel,
      contents: 'Respond with OK',
    });
    if (result && result.text) {
      return { ok: true };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'API test failed.' };
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err: any) {
      attempt++;
      if (attempt >= maxRetries || (err?.status !== 429 && err?.status !== 503)) {
        throw err;
      }
      const delayMs = Math.min(1000 * 2 ** attempt + Math.random() * 1000, 10000);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

function extractCitations(steps: unknown): ScoutSource[] {
  const seen = new Set<string>();
  const sources: ScoutSource[] = [];
  if (!Array.isArray(steps)) return sources;
  for (const step of steps) {
    if (step && typeof step === 'object' && (step as { type?: string }).type === 'model_output') {
      const content = (step as { content?: unknown }).content;
      if (!Array.isArray(content)) continue;
      for (const block of content) {
        if (block && typeof block === 'object' && (block as { type?: string }).type === 'text') {
          const annotations = (block as { annotations?: unknown }).annotations;
          if (!Array.isArray(annotations)) continue;
          for (const ann of annotations) {
            if (
              ann &&
              typeof ann === 'object' &&
              (ann as { type?: string }).type === 'url_citation'
            ) {
              const rawUrl = (ann as { url?: string }).url;
              const title = (ann as { title?: string }).title || 'Research Source';
              const safeUrl = sanitizeExternalUrl(rawUrl);
              if (safeUrl && !seen.has(safeUrl)) {
                seen.add(safeUrl);
                sources.push({ title, url: safeUrl });
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

function parseJsonResponse<T>(text: string | undefined, fallbackMsg: string): T {
  if (!text) {
    throw new Error(fallbackMsg);
  }
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`${fallbackMsg} (invalid JSON returned from model)`);
  }
}

export interface ScoutResult {
  summaryText: string;
  sources: ScoutSource[];
}

function formatSourcesBlock(sources: ResearchSource[]): string {
  const byTopic = new Map<string, ResearchSource[]>();
  for (const src of sources) {
    if (!src.enabled) continue;
    const list = byTopic.get(src.topic) ?? [];
    list.push(src);
    byTopic.set(src.topic, list);
  }
  const lines: string[] = [];
  for (const [topic, list] of byTopic.entries()) {
    lines.push(`${topic}:`);
    for (const src of list) {
      lines.push(`- ${src.name} (${src.url}) — ${src.focus}`);
    }
  }
  return lines.join('\n');
}

export async function runNetSecScout(
  focusPrompt: string,
  timeframe: string,
  enabledSources: ResearchSource[] = [],
): Promise<ScoutResult> {
  const ai = getAiClient();
  const sourcesBlock = formatSourcesBlock(
    enabledSources.filter((s) => s.scoutGroup === 'net_sec'),
  );
  const prompt = `Search the live web for recent high-impact peer-reviewed papers, vulnerability disclosures, threat intelligence reports, and infrastructure research (${timeframe}) across:

1. Computer Networking & Internet Infrastructure:
   - Topics: Terabit/800G-1.6T optical switching, BGP/RPKI routing security, SRv6, RDMA/RoCEv2 & AI Ethernet fabrics, programmable data planes, internet topology & outage analytics, LEO satellite routing.
   - Priority sources & venues: Cloudflare Radar (radar.cloudflare.com), RIPE Labs (labs.ripe.net), CAIDA (caida.org), IEEE ComSoc, ACM SIGCOMM, NSDI, IEEE/ACM Transactions on Networking, IETF.

2. Cybersecurity, Hacks & Zero-Day Vulnerabilities:
   - Topics: Zero-day exploit analysis, active vulnerability research, memory safety, hardware/microarchitectural side-channels, post-quantum crypto (ML-KEM / ML-DSA / NIST PQC migration), zero-trust architecture, confidential computing, supply-chain defense.
   - Priority sources & venues: Google Project Zero (googleprojectzero.blogspot.com), Google Threat Intelligence (GTI), Palo Alto Networks Unit 42 (unit42.paloaltonetworks.com), CISA Advisories & KEV (cisa.gov), NIST NVD (nvd.nist.gov), Cisco Talos (blog.talosintelligence.com), Microsoft Security Research, USENIX Security, IEEE S&P, ACM CCS, NDSS.

3. Data Breaches & Threat Actor Forensics:
   - Topics: Major corporate/infrastructure data breaches, identity and credential compromises, ransomware campaign forensics, exfiltration vectors, threat actor attribution.
   - Priority sources & venues: Krebs on Security (krebsonsecurity.com), The Record Media (therecord.media), Verizon Data Breach Investigations Report (DBIR - verizon.com/business/resources/reports/dbir/), Dark Reading.

PRIORITIZE THESE CONFIGURED RESEARCH WEBSITES:
${sourcesBlock || 'Cloudflare Radar, RIPE Labs, CAIDA, Google Project Zero, Unit 42, CISA, NIST, Cisco Talos, Google Threat Intelligence, Microsoft Security, Krebs on Security, The Record, Verizon DBIR.'}

Additional user focus: ${focusPrompt || 'Balanced coverage across networking, active vulnerabilities, and major data breach investigations.'}

Find at least 8 distinct, real, verifiable publications, reports, or articles. For each item include:
- Exact Title
- Authors or Research Organization
- Publication Venue & Date
- Direct verified URL
- Core Technical Innovation / Breach Root Cause
- Strategic/Engineering Impact for technology leaders.`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getScoutModel(),
    system_instruction:
      'You are an expert Research Scout covering Computer Networking, Cybersecurity, Hacks & Vulnerabilities, and Data Breaches. Always ground every paper/report title, venue, and URL strictly in live Google Search results. Prioritize reputable sources including Cloudflare Radar, RIPE Labs, CAIDA, Google Project Zero, Unit 42, CISA, NIST, Cisco Talos, Google GTI, Krebs on Security, and The Record. Never invent papers or placeholder URLs.',
    input: prompt,
    tools: [{ type: 'google_search' }],
    store: false,
  }));

  const sources = extractCitations(interaction.steps);
  return {
    summaryText: interaction.output_text || '',
    sources,
  };
}

export async function runAiQuantumScout(
  focusPrompt: string,
  timeframe: string,
  enabledSources: ResearchSource[] = [],
): Promise<ScoutResult> {
  const ai = getAiClient();
  const sourcesBlock = formatSourcesBlock(
    enabledSources.filter((s) => s.scoutGroup === 'ai_quantum'),
  );
  const prompt = `Search the live web for recent high-impact peer-reviewed articles, preprints, technical reports, and breakthroughs (${timeframe}) in:

1. Machine Learning, AI & Frontier LLMs:
   - Topics: Frontier reasoning models, test-time compute scaling, speculative decoding, state-space/MoE hybrid architectures, mechanistic interpretability, neuromorphic computing, foundational model releases.
   - Priority sources & venues: JMLR (jmlr.org), NeurIPS (neurips.cc), ICML (icml.cc), ICLR, Nature Machine Intelligence, arXiv (cs.LG, cs.AI, cs.CL - arxiv.org), OpenAI Research (openai.com/research), Google DeepMind (deepmind.google/research), Anthropic Research (anthropic.com/research), Hugging Face (huggingface.co), EleutherAI (eleuther.ai), Meta FAIR.

2. LLM Security, AI Safety & Adversarial AI:
   - Topics: LLM prompt injection, jailbreaking, model weights exfiltration, training data poisoning, guardrail evaluation, automated red-teaming, agentic safety.
   - Priority sources & venues: OWASP GenAI (genai.owasp.org), Google DeepMind Security, Anthropic Safety & Alignment, IEEE S&P AI Security.

3. Quantum Computing:
   - Topics: Fault-tolerant error correction, qLDPC codes, topological qubits, logical qubit scaling, neutral-atom/trapped-ion architectures, quantum networking & interconnects.
   - Priority sources & venues: Nature, Nature Physics, Physical Review Letters, Quantum Science and Technology, Quanta Magazine, IEEE Spectrum, arXiv quant-ph, IBM/Google Quantum AI/Quantinuum/QuEra.

4. Medical Research, Clinical Trials & Healthcare AI:
   - Topics: Biomedical foundation models, protein structure & molecular design, clinical diagnostic LLMs, AI-driven drug discovery, medical imaging breakthroughs, and peer-reviewed clinical trials.
   - Priority sources & venues: Nature Medicine (nature.com/nm), Journal of Medical Internet Research / JMIR (jmir.org), The Lancet Digital Health, NEJM AI.

PRIORITIZE THESE CONFIGURED RESEARCH WEBSITES:
${sourcesBlock || 'JMLR, NeurIPS, ICML, arXiv, OpenAI Research, Google DeepMind, Anthropic Research, Hugging Face, EleutherAI, OWASP GenAI, Google DeepMind Security, Nature Quantum, Nature Medicine, JMIR.'}

Additional user focus: ${focusPrompt || 'Balanced coverage across frontier ML/LLM models, AI vulnerabilities, medical AI, and quantum.'}

Find at least 8 distinct, real, verifiable papers or major publications. For each item include:
- Exact Title
- Authors or Research Organization
- Publication Venue & Date
- Direct verified URL
- Core Technical Innovation
- Strategic/Practical Implications for engineering leaders.`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getScoutModel(),
    system_instruction:
      'You are an expert Research Scout covering Machine Learning, AI, LLMs, AI Security, Quantum Computing, and Medical/Healthcare AI breakthroughs. Always ground every paper/model/report title, venue, and URL strictly in live Google Search results. Prioritize reputable sources including Nature Medicine, JMIR, JMLR, NeurIPS, ICML, arXiv, OpenAI, Google DeepMind, Anthropic, Hugging Face, EleutherAI, and OWASP GenAI. Never invent papers or placeholder URLs.',
    input: prompt,
    tools: [{ type: 'google_search' }],
    store: false,
  }));

  const sources = extractCitations(interaction.steps);
  return {
    summaryText: interaction.output_text || '',
    sources,
  };
}

const VALID_DOMAINS: DomainKey[] = [
  'Networking',
  'Cybersecurity',
  'Hacks & Vulnerabilities',
  'Data Breaches',
  'Machine Learning',
  'AI & LLM',
  'Quantum Computing',
  'Medical & Healthcare AI',
];

function normalizeDomain(value: string): DomainKey {
  const lower = (value || '').toLowerCase();
  if (lower.includes('med') || lower.includes('health') || lower.includes('clinic') || lower.includes('bio')) {
    return 'Medical & Healthcare AI';
  }
  if (lower.includes('breach')) return 'Data Breaches';
  if (lower.includes('hack') || lower.includes('vuln') || lower.includes('zero-day') || lower.includes('exploit')) {
    return 'Hacks & Vulnerabilities';
  }
  if (lower.includes('llm') || lower.includes('language model') || lower.includes('genai') || lower.includes('generative')) {
    return 'AI & LLM';
  }
  if (lower.includes('quant')) return 'Quantum Computing';
  if (
    lower.includes('net') ||
    lower.includes('routing') ||
    lower.includes('switch') ||
    lower.includes('optical') ||
    lower.includes('rdma') ||
    lower.includes('radar') ||
    lower.includes('ripe') ||
    lower.includes('caida')
  ) {
    return 'Networking';
  }
  if (lower.includes('sec') || lower.includes('cyber') || lower.includes('crypto')) {
    return 'Cybersecurity';
  }
  if (
    lower.includes('ai') ||
    lower.includes('deepmind') ||
    lower.includes('openai') ||
    lower.includes('anthropic') ||
    lower.includes('reasoning') ||
    lower.includes('agent')
  ) {
    return 'AI & LLM';
  }
  return 'Machine Learning';
}

export async function runTop10Curator(
  netSec: ScoutResult,
  aiQuantum: ScoutResult,
  focusPrompt: string,
): Promise<PaperItem[]> {
  const ai = getAiClient();
  const sourceList = [...netSec.sources, ...aiQuantum.sources]
    .slice(0, 40)
    .map((s, idx) => `${idx + 1}. ${s.title} — ${s.url}`)
    .join('\n');

  const input = `Evaluate the parallel scout findings below and select EXACTLY 10 definitive breakthrough publications spanning the target fields:
- Networking (e.g., Cloudflare Radar, RIPE Labs, CAIDA, SIGCOMM, IEEE ComSoc)
- Cybersecurity & Threat Intel (e.g., Google GTI, Cisco Talos, Microsoft, USENIX Security)
- Hacks, Zero-Days & Vulnerabilities (e.g., Google Project Zero, Unit 42, CISA, NIST)
- Data Breaches & Forensics (e.g., Krebs on Security, The Record, Verizon DBIR)
- Machine Learning (e.g., JMLR, NeurIPS, ICML)
- Frontier AI & LLMs (e.g., OpenAI Research, Google DeepMind, Anthropic, Hugging Face, EleutherAI, arXiv)
- AI Security & Safety (e.g., OWASP GenAI, DeepMind Security) or Quantum Computing

User focus: ${focusPrompt || 'Frontier convergence across networking, vulnerabilities, data breaches, frontier AI/LLMs, and computing.'}

NETWORKING, SECURITY, HACKS & BREACHES SCOUT FINDINGS:
${netSec.summaryText}

MACHINE LEARNING, AI, LLMS, AI SECURITY & QUANTUM SCOUT FINDINGS:
${aiQuantum.summaryText}

VERIFIED GROUNDED URLS FROM SEARCH (use these exact URLs whenever matching):
${sourceList || 'Use only verified URLs present in the scout findings above.'}

Criteria: technical novelty, venue credibility, real-world disruption, and strategic relevance for CTOs / Principal Engineers.
Rank from 1 (highest strategic impact) to 10. Ensure every url is a real https:// link from the scout findings above.`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getCuratorModel(),
    system_instruction:
      'You are a Principal Research Editor curating a CTO-level frontier technology digest. Return strictly valid JSON matching the requested schema. Never fabricate URLs or paper titles.',
    input,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          papers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                rank: { type: 'integer' },
                domain: { type: 'string', enum: VALID_DOMAINS },
                title: { type: 'string' },
                authors: { type: 'string' },
                venue: { type: 'string' },
                publishedDate: { type: 'string' },
                url: { type: 'string' },
                breakthrough: { type: 'string' },
                strategicTakeaway: { type: 'string' },
              },
              required: [
                'rank',
                'domain',
                'title',
                'authors',
                'venue',
                'publishedDate',
                'url',
                'breakthrough',
                'strategicTakeaway',
              ],
            },
          },
        },
        required: ['papers'],
      },
    },
  }));

  const parsed = parseJsonResponse<{ papers: PaperItem[] }>(
    interaction.output_text,
    'Curator did not return valid top-10 JSON.',
  );

  const fallbackUrls = [...netSec.sources, ...aiQuantum.sources].map((s) => s.url);

  return (parsed.papers || []).slice(0, 10).map((paper, i) => {
    const safeUrl = sanitizeExternalUrl(paper.url) || fallbackUrls[i] || 'https://arxiv.org';
    return {
      rank: i + 1,
      domain: normalizeDomain(paper.domain),
      title: paper.title.trim(),
      authors: paper.authors.trim(),
      venue: paper.venue.trim(),
      publishedDate: paper.publishedDate.trim(),
      url: safeUrl,
      breakthrough: paper.breakthrough.trim(),
      strategicTakeaway: paper.strategicTakeaway.trim(),
    };
  });
}

export async function runLinkedInDrafter(
  papers: PaperItem[],
  tone: string,
  authorName: string,
  coverImageUrl?: string,
): Promise<LinkedInDraft> {
  const ai = getAiClient();
  const papersJson = JSON.stringify(papers, null, 2);

  const input = `Using the curated Top 10 frontier research papers below, write BOTH:
1. A compelling LinkedIn companion feed post (feedPost):
   - Open with a sharp 1-2 line hook (under 200 characters) that earns the click on "...see more" on LinkedIn.
   - Briefly highlight the overarching convergence theme linking the topics (Networking, Cybersecurity, Zero-Day Vulnerabilities, Data Breaches, Machine Learning, AI & LLMs, Quantum).
   - Preview 4 standout highlights from different domains in crisp single-line bullets without markdown bold asterisks (**).
   - End with a thoughtful executive question inviting CTOs and architects to weigh in.
   - Do NOT append any signature or author signoff (e.g. do NOT end with "— Name"). The post will be published natively from the author's own account.
   - Keep feedPost between 1,100 and 1,800 characters (clean line breaks, zero fluff, zero fake hype emojis).

2. A complete authoritative LinkedIn Pulse long-form article:
   - articleHeadline: compelling editorial title (max 95 chars)
   - articleSubtitle: sharp deck line (max 160 chars)
   - readTimeMinutes: realistic integer (6-10)
   - openingEssay: 2-3 cohesive paragraphs framing why these 10 publications matter together right now (plain text paragraphs separated by \\n\\n)
   - sections: exactly 10 structured items matching ranks 1-10 with heading, citationLine (authors · venue · date), exact url, summary (2-3 crisp sentences), and takeaways (2 concrete executive bullet points each)
   - closingReflection: short closing synthesis paragraph
   - discussionPrompt: a single crisp closing question for LinkedIn comments
   - hashtags: 5-7 relevant technical hashtags without leading # (e.g., "Networking", "Cybersecurity", "ZeroDay", "DataBreach", "MachineLearning", "LLM", "GenerativeAI", "QuantumComputing")

Author persona / voice: ${authorName || 'Principal Technology Leader'}
Desired tone: ${tone || 'Executive CTO — incisive, technically grounded, editorial, zero buzzword fluff.'}

CURATED TOP 10 PAPERS:
${papersJson}`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getDrafterModel(),
    system_instruction:
      'You are a Principal CTO ghostwriter crafting publication-ready LinkedIn feed posts and Pulse articles. Preserve every verified source URL exactly. Output clean plain prose (no markdown **asterisks** in feedPost). Return strictly valid JSON.',
    input,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          feedPost: { type: 'string' },
          articleHeadline: { type: 'string' },
          articleSubtitle: { type: 'string' },
          readTimeMinutes: { type: 'integer' },
          openingEssay: { type: 'string' },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                rank: { type: 'integer' },
                domain: { type: 'string', enum: VALID_DOMAINS },
                heading: { type: 'string' },
                citationLine: { type: 'string' },
                url: { type: 'string' },
                summary: { type: 'string' },
                takeaways: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['rank', 'domain', 'heading', 'citationLine', 'url', 'summary', 'takeaways'],
            },
          },
          closingReflection: { type: 'string' },
          discussionPrompt: { type: 'string' },
          hashtags: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: [
          'feedPost',
          'articleHeadline',
          'articleSubtitle',
          'readTimeMinutes',
          'openingEssay',
          'sections',
          'closingReflection',
          'discussionPrompt',
          'hashtags',
        ],
      },
    },
  }));

  const parsed = parseJsonResponse<Omit<LinkedInDraft, 'coverImageUrl'>>(
    interaction.output_text,
    'LinkedIn drafter did not return valid JSON.',
  );

  return {
    ...parsed,
    readTimeMinutes: Math.max(4, Math.min(15, Number(parsed.readTimeMinutes) || 7)),
    sections: (parsed.sections || []).map((sec, i) => ({
      ...sec,
      rank: i + 1,
      domain: normalizeDomain(sec.domain),
      url: sanitizeExternalUrl(sec.url) || papers[i]?.url || 'https://arxiv.org',
      takeaways: Array.isArray(sec.takeaways) ? sec.takeaways.slice(0, 3) : [],
    })),
    hashtags: Array.isArray(parsed.hashtags)
      ? parsed.hashtags.map((h) => h.replace(/^#+/, '').trim()).filter(Boolean).slice(0, 8)
      : ['Networking', 'Cybersecurity', 'MachineLearning', 'QuantumComputing'],
    coverImageUrl: coverImageUrl || COVER_OPTIONS[0].url,
  };
}

export async function runRejectionCoach(
  feedback: string,
  draft: LinkedInDraft,
  papers: PaperItem[],
): Promise<CancellationFeedback> {
  const ai = getAiClient();
  const prompt = `A LinkedIn article review gate was REJECTED / held for edits.

Reviewer feedback:
"${feedback}"

Article Headline: ${draft.articleHeadline}
Feed Post Hook: ${draft.feedPost.slice(0, 260)}
Covered domains: ${papers.map((p) => p.domain).join(', ')}

Provide:
1. A brief, clear summary acknowledging why publication is paused.
2. Exactly 3-4 specific, actionable recommendations for revising the copy, paper emphasis, or tone before resubmitting for approval.`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getDrafterModel(),
    system_instruction:
      'You are an editorial review coordinator. Be crisp, constructive, and specific. Return strictly valid JSON.',
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          recommendations: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['summary', 'recommendations'],
      },
    },
  }));

  const parsed = parseJsonResponse<{ summary: string; recommendations: string[] }>(
    interaction.output_text,
    'Could not summarize reviewer feedback.',
  );

  return {
    reason: feedback,
    summary: parsed.summary,
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 5) : [],
    createdAt: new Date().toISOString(),
  };
}

export async function runDraftRevision(
  feedback: string,
  currentDraft: LinkedInDraft,
  papers: PaperItem[],
  tone: string,
): Promise<LinkedInDraft> {
  const ai = getAiClient();
  const input = `Revise the LinkedIn companion feed post and long-form Pulse article strictly addressing the reviewer feedback below. Preserve all verified source URLs and paper ranks (1-10).

REVIEWER FEEDBACK TO APPLY:
"${feedback}"

TONE: ${tone || 'Executive CTO — incisive, technically grounded, zero buzzword fluff.'}

CURRENT DRAFT:
${JSON.stringify(currentDraft, null, 2)}

CURATED PAPERS REFERENCE:
${JSON.stringify(papers, null, 2)}

Return the complete revised JSON draft matching the exact schema.`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getDrafterModel(),
    system_instruction:
      'You are a senior technology editor revising a LinkedIn post and Pulse article per reviewer feedback. Keep verified URLs unchanged, avoid markdown bold asterisks inside feedPost, and never append any author signature line (e.g. "— Name") to feedPost. Return strictly valid JSON.',
    input,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          feedPost: { type: 'string' },
          articleHeadline: { type: 'string' },
          articleSubtitle: { type: 'string' },
          readTimeMinutes: { type: 'integer' },
          openingEssay: { type: 'string' },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                rank: { type: 'integer' },
                domain: { type: 'string', enum: VALID_DOMAINS },
                heading: { type: 'string' },
                citationLine: { type: 'string' },
                url: { type: 'string' },
                summary: { type: 'string' },
                takeaways: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['rank', 'domain', 'heading', 'citationLine', 'url', 'summary', 'takeaways'],
            },
          },
          closingReflection: { type: 'string' },
          discussionPrompt: { type: 'string' },
          hashtags: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: [
          'feedPost',
          'articleHeadline',
          'articleSubtitle',
          'readTimeMinutes',
          'openingEssay',
          'sections',
          'closingReflection',
          'discussionPrompt',
          'hashtags',
        ],
      },
    },
  }));

  const parsed = parseJsonResponse<Omit<LinkedInDraft, 'coverImageUrl'>>(
    interaction.output_text,
    'Could not parse revised LinkedIn draft.',
  );

  return {
    ...parsed,
    readTimeMinutes: Math.max(4, Math.min(15, Number(parsed.readTimeMinutes) || 7)),
    sections: (parsed.sections || []).map((sec, i) => ({
      ...sec,
      rank: i + 1,
      domain: normalizeDomain(sec.domain),
      url: sanitizeExternalUrl(sec.url) || papers[i]?.url || 'https://arxiv.org',
      takeaways: Array.isArray(sec.takeaways) ? sec.takeaways.slice(0, 3) : [],
    })),
    hashtags: Array.isArray(parsed.hashtags)
      ? parsed.hashtags.map((h) => h.replace(/^#+/, '').trim()).filter(Boolean).slice(0, 8)
      : currentDraft.hashtags,
    coverImageUrl: currentDraft.coverImageUrl,
  };
}

export interface RawPodcastScript {
  title: string;
  subtitle: string;
  dialogue: Array<{
    speaker: 'Alex' | 'Sam';
    text: string;
    emotion?: 'skeptical' | 'excited' | 'thoughtful' | 'astonished' | 'urgent';
    pacing?: 'fast' | 'normal' | 'slow';
    paperRank?: number;
  }>;
  showNotes: string;
}

export async function runPodcastScriptWriter(
  draft: LinkedInDraft,
  papers: PaperItem[],
  topic = 'All Topics',
): Promise<RawPodcastScript> {
  const ai = getAiClient();

  const isDeepDive = topic !== 'All Topics';
  const topicLower = topic.toLowerCase();

  const relevantPapers = isDeepDive
    ? papers.filter((p) => {
        const d = p.domain.toLowerCase();
        if (topicLower.includes('net') && d.includes('net')) return true;
        if (topicLower.includes('cyber') && (d.includes('cyber') || d.includes('hack') || d.includes('vuln'))) return true;
        if (topicLower.includes('hack') && (d.includes('hack') || d.includes('vuln'))) return true;
        if (topicLower.includes('breach') && d.includes('breach')) return true;
        if ((topicLower.includes('machine') || topicLower.includes('ml')) && (d.includes('machine') || d.includes('ai') || d.includes('llm'))) return true;
        if (topicLower.includes('quantum') && d.includes('quant')) return true;
        return d.includes(topicLower);
      })
    : papers;

  const focalPapers = relevantPapers.length > 0 ? relevantPapers : papers;

  const papersSummary = focalPapers.map((p) => ({
    rank: p.rank,
    domain: p.domain,
    title: p.title,
    venue: p.venue,
    authors: p.authors,
    breakthrough: p.breakthrough,
    takeaway: p.strategicTakeaway,
  }));

  const deepDiveScopeInstructions = isDeepDive
    ? `SPECIALIZED DOMAIN DEEP-DIVE: This entire podcast episode is 100% dedicated to: "${topic}".
DO NOT give a shallow overview or rush through papers in 1-2 sentences. 
Instead, spend 8 to 12 turns on EACH major breakthrough in this domain:
- Walk through the physical/software mechanics like two engineers at a whiteboard: "Picture how this works...", "Wait, why does that happen?", "Because X doesn't have Y!", "Oh, so the cache completely misses!"
- One host asks probing questions and expresses skepticism, the other explains the clever hack or mathematical insight.
- Debate the real production engineering dilemma: deployment costs, p99 latency spikes, hardware limits, and failure modes.
- Aim for 28 to 36 interactive dialogue turns so this forms a substantial, deeply informative 8-12 minute podcast episode.`
    : `EXECUTIVE ROUNDUP: This episode covers the overarching convergence theme linking Networking, Cybersecurity, ML/LLMs, and Quantum. Aim for 20 to 26 interactive dialogue turns.`;

  const input = `You are an award-winning technology podcast showrunner producing an authentic, technical, conversational two-host tech podcast debate (think a hybrid of Latent Space, Security Now, and Acquired).

${deepDiveScopeInstructions}

HOST PERSONAS:
- "Alex" (Pragmatic Systems Architect & CTO): Skeptical of theoretical hype, questions feasibility, focuses on production latency SLOs, memory bandwidth, hardware costs, and real-world implementation pitfalls. Speaks with authoritative pragmatism, occasional dry humor, and constructive pushback.
- "Sam" (Deep Research Scientist & AI/Security Specialist): Passionate about algorithmic breakthroughs, novel mathematical proofs, benchmark leaps, quantum error codes, and architectural elegance. Defends the research passionately with concrete data.

CRITICAL DIRECTIVE — AUTHENTIC HUMAN CONVERSATION (NOT A SCRIPT READING):
1. Kill the Predictable "Ping-Pong" Monologue Pattern:
   - Real humans DO NOT speak in alternating paragraphs of equal length.
   - Mix asymmetric lengths:
     a) The Whiteboard Breakdown (30-50 words): One host gets passionate and walks through the system architecture or attack vector.
     b) The Staccato Volley (2-7 words each): Rapid back-and-forth micro-exchanges when validating a technical point:
        - "Wait, zero copy?"
        - "Direct to userspace, zero copy."
        - "No kernel context switch?"
        - "None at all."
        - "That is wild."
     c) The Realization: Trailing off or cutting in mid-thought with ellipses (...) or em-dashes (—).
2. Spoken Friction & "Thinking While Speaking":
   - People don't speak in pristine edited prose. Add natural spoken self-corrections:
     - "They implemented Raft—well, not vanilla Raft, an optimistic variant with epoch locks..."
     - "It runs at three million—sorry, three point two million queries per second."
   - Use natural colloquial transitions: "Look...", "Here's the catch...", "Hear me out...", "Honestly?", "Wait, picture this:"
   - Share visceral engineer war-stories: "We've all been woken up at 3 AM because a lock got poisoned in production."
3. Acoustic Punctuation & Speech Dynamics:
   - Ellipses (...) for hesitation: "Wait... hold on a second."
   - Em-dashes (—) for breathless cut-ins: "They bypassed the entire stack—hardware offload—straight into L3 cache."
   - Question marks and exclamation marks for real vocal inflection: "Four million ops per second?! On commodity silicon?!"
   - Tag emotion for every turn: "skeptical" | "excited" | "thoughtful" | "astonished" | "urgent"
   - Tag pacing: "fast" (interruptions, rapid volleys) | "normal" | "slow" (reflective or technical skepticism)
4. Spoken Tech Formatting:
   - Hyphenate technical acronyms phonetically so TTS pronounces them as letters: "N-I-C", "T-C-P", "C-V-E", "F-P-G-A", "R-D-M-A", "O-W-A-S-P", "L-L-Ms", "C-T-O", "B-G-P".
   - Say natural spoken numbers: "ninety-nine point nine percent", "four hundred gigabits".
   - NEVER read raw URLs or arXiv IDs aloud. Say "a new preprint from DeepMind" or "published in Nature Medicine".
   - Ensure turns vary widely from 3 words up to 45 words.

CURATED RESEARCH DATA TO DEBATE:
Headline: ${draft.articleHeadline}
Focus Topic: ${topic}
Curated Papers:
${JSON.stringify(papersSummary, null, 2)}

Return strictly valid JSON matching the schema.`;

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: getDrafterModel(),
      system_instruction:
        'You are an executive podcast scriptwriter writing realistic, natural two-host conversational audio dialogue with emotional inflection. Return strictly valid JSON.',
      input,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            subtitle: { type: 'string' },
            dialogue: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  speaker: { type: 'string', enum: ['Alex', 'Sam'] },
                  text: { type: 'string' },
                  emotion: {
                    type: 'string',
                    enum: ['skeptical', 'excited', 'thoughtful', 'astonished', 'urgent'],
                  },
                  pacing: {
                    type: 'string',
                    enum: ['fast', 'normal', 'slow'],
                  },
                  paperRank: { type: 'integer' },
                },
                required: ['speaker', 'text', 'emotion', 'pacing'],
              },
            },
            showNotes: { type: 'string' },
          },
          required: ['title', 'subtitle', 'dialogue', 'showNotes'],
        },
      },
    }),
  );

  const parsed = parseJsonResponse<RawPodcastScript>(
    interaction.output_text,
    'Podcast script writer did not return valid JSON.',
  );

  return parsed;
}

