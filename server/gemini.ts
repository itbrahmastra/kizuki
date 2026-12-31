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
import {
  getTimeframeWindow,
  isHomepageOnlyUrl,
  isPaperWithinTimeframe,
  stripEmDashes,
} from '../src/shared/dateWindow.ts';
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

async function resolveGroundingRedirectUrl(rawUrl: string): Promise<string> {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return '';
  let parsed: URL;
  try {
    parsed = new URL(safe);
  } catch {
    return '';
  }
  if (!parsed.hostname.includes('vertexaisearch.cloud.google.com')) {
    return safe;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const resp = await fetch(safe, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
    });
    const finalUrl = sanitizeExternalUrl(resp.url);
    if (finalUrl && !finalUrl.includes('vertexaisearch.cloud.google.com')) {
      return finalUrl;
    }
  } catch {
    // Try GET with manual redirect fallback if HEAD is blocked
    try {
      const resp = await fetch(safe, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
      });
      const location = resp.headers.get('location');
      const resolved = location ? sanitizeExternalUrl(location) : '';
      if (resolved && !resolved.includes('vertexaisearch.cloud.google.com')) {
        return resolved;
      }
    } catch {
      // Keep original URL if redirect resolution times out
    }
  } finally {
    clearTimeout(timeout);
  }
  return safe;
}

async function extractCitations(steps: unknown): Promise<ScoutSource[]> {
  const seen = new Set<string>();
  const rawSources: ScoutSource[] = [];
  if (!Array.isArray(steps)) return rawSources;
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
                rawSources.push({ title, url: safeUrl });
              }
            }
          }
        }
      }
    }
  }

  // Resolve Google grounding redirect URLs to real original article links (limit concurrency)
  const resolvedSources: ScoutSource[] = [];
  const finalSeen = new Set<string>();
  const toResolve = rawSources.slice(0, 30);
  const settled = await Promise.all(
    toResolve.map(async (src) => ({
      title: src.title,
      url: await resolveGroundingRedirectUrl(src.url),
    })),
  );
  for (const src of settled) {
    if (src.url && !finalSeen.has(src.url)) {
      finalSeen.add(src.url);
      resolvedSources.push(src);
    }
  }
  return resolvedSources;
}

const WRITING_STYLE_RULES = `WRITING STYLE RULES (STRICT):
- Write in plain, crisp, clear, direct, professional technical English.
- NEVER use em-dashes ("—"), en-dashes as separators (" – "), or double-hyphens ("--"). Use periods, commas, colons, or parentheses instead.
- Do not use buzzwords, hype, or fancy filler words (avoid: "inflection point", "convergence", "existential", "unprecedented", "systematically", "landscape", "paradigm", "watershed", "underscore", "testament", "delve", "tapestry", "revolutionize", "game-changer", "crucial", "imperative", "holistic", "seamless", "robust", "cutting-edge", "groundbreaking", "realm", "utilize").
- Prefer short sentences and concrete technical facts: specific CVEs, protocols, metrics, benchmarks, architectures, and fixes.`;

function sanitizePaper(paper: PaperItem): PaperItem {
  return {
    ...paper,
    title: stripEmDashes(paper.title.trim()),
    authors: stripEmDashes(paper.authors.trim()),
    venue: stripEmDashes(paper.venue.trim()),
    publishedDate: stripEmDashes(paper.publishedDate.trim()),
    breakthrough: stripEmDashes(paper.breakthrough.trim()),
    strategicTakeaway: stripEmDashes(paper.strategicTakeaway.trim()),
  };
}

function sanitizeDraft(draft: LinkedInDraft): LinkedInDraft {
  return {
    ...draft,
    feedPost: stripEmDashes(draft.feedPost.trim()).replace(/\n+\s*-\s*$/gm, '').trim(),
    articleHeadline: stripEmDashes(draft.articleHeadline.trim()),
    articleSubtitle: stripEmDashes(draft.articleSubtitle.trim()),
    openingEssay: stripEmDashes(draft.openingEssay.trim()),
    sections: draft.sections.map((sec) => ({
      ...sec,
      heading: stripEmDashes(sec.heading.trim()),
      citationLine: stripEmDashes(sec.citationLine.trim()),
      summary: stripEmDashes(sec.summary.trim()),
      takeaways: sec.takeaways.map((t) => stripEmDashes(t.trim())).filter(Boolean),
    })),
    closingReflection: stripEmDashes(draft.closingReflection.trim()),
    discussionPrompt: stripEmDashes(draft.discussionPrompt.trim()),
  };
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
      lines.push(`- ${src.name} (${src.url}): ${src.focus}`);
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
  const window = getTimeframeWindow(timeframe);
  const sourcesBlock = formatSourcesBlock(
    enabledSources.filter((s) => s.scoutGroup === 'net_sec'),
  );
  const prompt = `Today is ${window.endReadable} (${window.endIso}).
Search the live web for peer-reviewed papers, vulnerability disclosures, threat intelligence reports, and infrastructure research published STRICTLY between ${window.startReadable} (${window.startIso}) and ${window.endReadable} (${window.endIso}) (window: ${window.label}).

STRICT DATE RULE:
- Include ONLY items actually published on or after ${window.startIso} (use search operators like after:${window.startIso}).
- Do NOT include older articles from 2024, 2025, or earlier months before ${window.startIso}, even if they are famous.
- Verify the exact publication date (YYYY-MM-DD or Month DD, YYYY) from the article page or URL.
- Return ONLY the exact deep original article URL (never a bare site homepage like https://krebsonsecurity.com/ or https://therecord.media/).

Domains to cover:
1. Computer Networking & Internet Infrastructure:
   - Topics: Terabit/800G-1.6T optical switching, BGP/RPKI routing security, SRv6, RDMA/RoCEv2 & AI Ethernet fabrics, programmable data planes, internet topology & outage analytics, LEO satellite routing.
   - Priority sources & venues: Cloudflare Radar (radar.cloudflare.com), RIPE Labs (labs.ripe.net), CAIDA (caida.org), IEEE ComSoc, ACM SIGCOMM, NSDI, IEEE/ACM Transactions on Networking, IETF.

2. Cybersecurity, Hacks & Zero-Day Vulnerabilities:
   - Topics: Zero-day exploit analysis, active vulnerability research, memory safety, hardware/microarchitectural side-channels, post-quantum crypto (ML-KEM / ML-DSA / NIST PQC migration), zero-trust architecture, confidential computing, supply-chain defense.
   - Priority sources & venues: Google Project Zero (googleprojectzero.blogspot.com), Google Threat Intelligence (GTI), Palo Alto Networks Unit 42 (unit42.paloaltonetworks.com), CISA Advisories & KEV (cisa.gov), NIST NVD (nvd.nist.gov), Cisco Talos (blog.talosintelligence.com), Microsoft Security Research, USENIX Security, IEEE S&P, ACM CCS, NDSS.

3. Data Breaches & Threat Actor Forensics:
   - Topics: Major corporate/infrastructure data breaches, identity and credential compromises, ransomware campaign forensics, exfiltration vectors, threat actor attribution.
   - Priority sources & venues: Krebs on Security (krebsonsecurity.com), The Record Media (therecord.media), Verizon Data Breach Investigations Report (DBIR), Dark Reading.

4. Privacy & Digital Rights:
   - Topics: Digital privacy, applied cryptography, end-to-end encryption, commercial spyware (Pegasus), metadata surveillance, and anonymous networking.
   - Priority sources & venues: EFF Deeplinks (eff.org/deeplinks), The Citizen Lab (citizenlab.ca), Schneier on Security (schneier.com), Tor Project Blog (blog.torproject.org).

5. Distributed Systems & IT Infrastructure:
   - Topics: Distributed consensus, multi-region database replication, SRE architectures, eBPF kernel tracing, and large-scale cloud resilience.
   - Priority sources & venues: ACM Queue (queue.acm.org), USENIX ;login: (usenix.org/publications/login), AWS Architecture Blog, Netflix TechBlog.

PRIORITIZE THESE CONFIGURED RESEARCH WEBSITES:
${sourcesBlock || 'Cloudflare Radar, RIPE Labs, CAIDA, Google Project Zero, Unit 42, CISA, NIST, Cisco Talos, Google Threat Intelligence, Microsoft Security, Krebs on Security, The Record, Verizon DBIR, PortSwigger, DFIR Report, BleepingComputer, EFF Deeplinks, Citizen Lab, Schneier on Security, ACM Queue.'}

Additional user focus: ${focusPrompt || 'Balanced coverage across networking, active vulnerabilities, and major data breach investigations.'}

For each verified item published between ${window.startIso} and ${window.endIso}, include:
- Exact Title
- Authors or Research Organization
- Publication Venue & Exact Publication Date (Month DD, YYYY or YYYY-MM-DD)
- Direct deep original article URL (must point to the specific article, not a homepage)
- Core Technical Fact / Root Cause (plain, concise, no jargon)
- Practical Engineering Impact.`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getScoutModel(),
    system_instruction:
      `You are a technical Research Scout covering Networking, Cybersecurity, Vulnerabilities, and Data Breaches. Today is ${window.endReadable} (${window.endIso}). Only report items published strictly between ${window.startIso} and ${window.endIso}. Reject any article from earlier dates. Always return exact deep article URLs grounded in live Google Search results. Never invent papers, dates, or homepage URLs. Never use em-dashes ("—").`,
    input: prompt,
    tools: [{ type: 'google_search' }],
    store: false,
  }));

  const sources = await extractCitations(interaction.steps);
  return {
    summaryText: stripEmDashes(interaction.output_text || ''),
    sources,
  };
}

export async function runAiQuantumScout(
  focusPrompt: string,
  timeframe: string,
  enabledSources: ResearchSource[] = [],
): Promise<ScoutResult> {
  const ai = getAiClient();
  const window = getTimeframeWindow(timeframe);
  const sourcesBlock = formatSourcesBlock(
    enabledSources.filter((s) => s.scoutGroup === 'ai_quantum'),
  );
  const prompt = `Today is ${window.endReadable} (${window.endIso}).
Search the live web for peer-reviewed articles, preprints, technical reports, and breakthroughs published STRICTLY between ${window.startReadable} (${window.startIso}) and ${window.endReadable} (${window.endIso}) (window: ${window.label}).

STRICT DATE RULE:
- Include ONLY items actually published on or after ${window.startIso} (use search operators like after:${window.startIso}).
- Do NOT include older articles from 2024, 2025, or earlier months before ${window.startIso}, even if they are famous.
- Verify the exact publication date (YYYY-MM-DD or Month DD, YYYY) from the article page, arXiv date, or URL.
- Return ONLY the exact deep original article URL (never a bare site homepage like https://arxiv.org/ or https://openai.com/).

Domains to cover:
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
   - Priority sources & venues: Nature Medicine (nature.com/nm), Journal of Medical Internet Research / JMIR (jmir.org), The Lancet Digital Health, NEJM AI, Nature Biotechnology.

5. Robotics & Embodied Autonomous Systems:
   - Topics: Humanoid robotics, vision-language-action (VLA) foundation models, robot learning, simulation-to-real transfer, SLAM, and embodied manipulation.
   - Priority sources & venues: Science Robotics (science.org/journal/scirobotics), IEEE RA-L, CoRL (corl.org), RSS (roboticsconference.org), Berkeley AI Research (BAIR - bair.berkeley.edu).

PRIORITIZE THESE CONFIGURED RESEARCH WEBSITES:
${sourcesBlock || 'JMLR, NeurIPS, ICML, arXiv, OpenAI Research, Google DeepMind, Anthropic Research, Hugging Face, EleutherAI, OWASP GenAI, Google DeepMind Security, Nature Quantum, Nature Medicine, JMIR, Science Robotics, IEEE RA-L, CoRL, NEJM AI, PRX Quantum, Quantum Journal.'}

Additional user focus: ${focusPrompt || 'Balanced coverage across frontier ML/LLM models, AI vulnerabilities, medical AI, robotics, and quantum.'}

For each verified item published between ${window.startIso} and ${window.endIso}, include:
- Exact Title
- Authors or Research Organization
- Publication Venue & Exact Publication Date (Month DD, YYYY or YYYY-MM-DD)
- Direct deep original article URL (must point to the specific article or paper, not a homepage)
- Core Technical Fact (plain, concise, no jargon)
- Practical Engineering Impact.`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getScoutModel(),
    system_instruction:
      `You are a technical Research Scout covering Machine Learning, AI, LLMs, AI Security, Quantum Computing, Medical AI, and Robotics. Today is ${window.endReadable} (${window.endIso}). Only report items published strictly between ${window.startIso} and ${window.endIso}. Reject any article from earlier dates. Always return exact deep article URLs grounded in live Google Search results. Never invent papers, dates, or homepage URLs. Never use em-dashes ("—").`,
    input: prompt,
    tools: [{ type: 'google_search' }],
    store: false,
  }));

  const sources = await extractCitations(interaction.steps);
  return {
    summaryText: stripEmDashes(interaction.output_text || ''),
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
  'Robotics & Autonomous Systems',
  'Privacy & Digital Rights',
  'Distributed Systems & IT',
];

function normalizeDomain(value: string): DomainKey {
  const lower = (value || '').toLowerCase();
  if (lower.includes('robot') || lower.includes('embodied') || lower.includes('kinematic') || lower.includes('actuator')) {
    return 'Robotics & Autonomous Systems';
  }
  if (lower.includes('privac') || lower.includes('spyware') || lower.includes('tor') || lower.includes('surveillance')) {
    return 'Privacy & Digital Rights';
  }
  if (lower.includes('distribut') || lower.includes('sre') || lower.includes('cloud arch') || lower.includes('consensus')) {
    return 'Distributed Systems & IT';
  }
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
  timeframe = 'past 30 days',
): Promise<PaperItem[]> {
  const ai = getAiClient();
  const window = getTimeframeWindow(timeframe);
  const allSources = [...netSec.sources, ...aiQuantum.sources];
  const deepSources = allSources.filter((s) => !isHomepageOnlyUrl(s.url));
  const sourceList = (deepSources.length > 0 ? deepSources : allSources)
    .slice(0, 40)
    .map((s, idx) => `${idx + 1}. ${s.title}: ${s.url}`)
    .join('\n');

  const input = `Today is ${window.endReadable} (${window.endIso}).
Evaluate the parallel scout findings below and select up to 10 verified publications published STRICTLY between ${window.startReadable} (${window.startIso}) and ${window.endReadable} (${window.endIso}) (window: ${window.label}).

STRICT DATE GATE (CRITICAL):
- EXCLUDE any paper, report, or article published before ${window.startIso}.
- Do NOT include 2024 or 2025 articles when the window is "${window.label}".
- If fewer than 10 verified items were published inside ${window.startIso} to ${window.endIso}, return ONLY the verified recent items (do NOT pad with old articles).
- Check the publication date and the URL date (for example /2024/12/ or arXiv IDs starting with 2412 or 2512).

URL REQUIREMENT (CRITICAL):
- Every item MUST include its exact deep original article URL pointing to that specific article or paper (never a bare homepage like https://arxiv.org/ or https://krebsonsecurity.com/).

Target fields:
- Networking (Cloudflare Radar, RIPE Labs, CAIDA, SIGCOMM, IEEE ComSoc)
- Cybersecurity & Threat Intel (Google GTI, Cisco Talos, Microsoft, USENIX Security)
- Hacks, Zero-Days & Vulnerabilities (Google Project Zero, Unit 42, CISA, NIST)
- Data Breaches & Forensics (Krebs on Security, The Record, Verizon DBIR)
- Machine Learning (JMLR, NeurIPS, ICML)
- Frontier AI & LLMs (OpenAI Research, Google DeepMind, Anthropic, Hugging Face, EleutherAI, arXiv)
- AI Security & Safety (OWASP GenAI, DeepMind Security) or Quantum Computing

User focus: ${focusPrompt || 'Balanced coverage across networking, vulnerabilities, data breaches, ML/LLMs, and quantum.'}

NETWORKING, SECURITY, HACKS & BREACHES SCOUT FINDINGS:
${netSec.summaryText}

MACHINE LEARNING, AI, LLMS, AI SECURITY & QUANTUM SCOUT FINDINGS:
${aiQuantum.summaryText}

VERIFIED GROUNDED URLS FROM SEARCH (use the exact matching deep article URL):
${sourceList || 'Use only verified deep article URLs present in the scout findings above.'}

${WRITING_STYLE_RULES}

Criteria: technical substance, source credibility, and practical relevance for engineers.
Rank from 1 (highest relevance) to N. Use exact publication date format (e.g. "${window.endReadable}").`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getCuratorModel(),
    system_instruction:
      `You are a technical Research Editor. Today is ${window.endReadable} (${window.endIso}). Exclude all publications older than ${window.startIso}. Never include bare homepage URLs or invented links. Write plain, crisp, jargon-free technical summaries with zero em-dashes ("—"). Return strictly valid JSON matching the requested schema.`,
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

  const rawItems = (parsed.papers || []).slice(0, 10).map((paper, i) => {
    const cleanUrl = sanitizeExternalUrl(paper.url);
    return sanitizePaper({
      rank: i + 1,
      domain: normalizeDomain(paper.domain),
      title: paper.title,
      authors: paper.authors,
      venue: paper.venue,
      publishedDate: paper.publishedDate,
      url: cleanUrl,
      breakthrough: paper.breakthrough,
      strategicTakeaway: paper.strategicTakeaway,
    });
  });

  // Deterministic server-side date gate: drop any paper outside the selected timeframe
  const dateFiltered = rawItems.filter((paper) => isPaperWithinTimeframe(paper, window));
  // Prefer items with valid deep article URLs
  const withValidUrls = dateFiltered.filter((paper) => Boolean(paper.url) && !isHomepageOnlyUrl(paper.url));
  const finalPapers = withValidUrls.length > 0 ? withValidUrls : dateFiltered;

  if (finalPapers.length === 0) {
    throw new Error(
      `No verified articles were found inside the selected window (${window.startIso} to ${window.endIso}). Outdated results were filtered out. Try widening the research window (for example "past 7 days" or "past 30 days").`,
    );
  }

  return finalPapers.map((paper, i) => ({
    ...paper,
    rank: i + 1,
  }));
}

export async function runLinkedInDrafter(
  papers: PaperItem[],
  tone: string,
  authorName: string,
  coverImageUrl?: string,
): Promise<LinkedInDraft> {
  const ai = getAiClient();
  const papersJson = JSON.stringify(papers, null, 2);

  const input = `Using the curated research papers below (${papers.length} verified items), write BOTH:
1. A crisp LinkedIn companion feed post (feedPost):
   - Open with a clear 1-line factual hook (under 180 characters). No hype.
   - Briefly state the practical takeaway linking the items in 1-2 short sentences.
   - List 3-4 standout items as short single-line bullets (no markdown **asterisks**). Include the exact original article URL right under or at the end of each highlighted item, OR include a clean "Sources:" block at the bottom with the original article URLs.
   - End with one direct, practical question for engineers and leaders.
   - Do NOT append any author signoff or signature line.
   - Keep feedPost crisp and scannable (900 to 1,700 characters total).

2. A clear, concise LinkedIn Pulse long-form article:
   - articleHeadline: direct factual editorial title (max 90 chars)
   - articleSubtitle: plain 1-sentence deck line (max 150 chars)
   - readTimeMinutes: realistic integer (4-10)
   - openingEssay: 1-2 short, plain paragraphs explaining what happened and why engineers should care (plain text paragraphs separated by \\n\\n)
   - sections: exactly ${papers.length} structured items matching ranks 1-${papers.length} with heading, citationLine (authors · venue · date), exact original article url, summary (2-3 short plain technical sentences explaining what was found and how it works), and takeaways (2 concrete, practical actions engineers can take)
   - closingReflection: 2-3 plain sentences wrapping up the main technical point
   - discussionPrompt: one direct question for comments
   - hashtags: 5-6 relevant technical hashtags without leading #

${WRITING_STYLE_RULES}

Author persona: ${authorName || 'Principal Technology Leader'}
Desired tone: ${stripEmDashes(tone || 'Executive CTO: clear, direct, technically grounded, plain English.')}

CURATED PAPERS:
${papersJson}`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getDrafterModel(),
    system_instruction:
      'You are a senior engineer writing crisp, direct LinkedIn posts and articles. Write plain technical prose with zero jargon, zero hype, and zero em-dashes ("—"). Preserve every original article URL exactly and include original article links in feedPost. Return strictly valid JSON.',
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

  return sanitizeDraft({
    ...parsed,
    readTimeMinutes: Math.max(3, Math.min(15, Number(parsed.readTimeMinutes) || 6)),
    sections: (parsed.sections || []).map((sec, i) => ({
      ...sec,
      rank: i + 1,
      domain: normalizeDomain(sec.domain),
      url: sanitizeExternalUrl(sec.url) || papers[i]?.url || '',
      takeaways: Array.isArray(sec.takeaways) ? sec.takeaways.slice(0, 3) : [],
    })),
    hashtags: Array.isArray(parsed.hashtags)
      ? parsed.hashtags.map((h) => h.replace(/^#+/, '').trim()).filter(Boolean).slice(0, 8)
      : ['Networking', 'Cybersecurity', 'MachineLearning', 'QuantumComputing'],
    coverImageUrl: coverImageUrl || COVER_OPTIONS[0].url,
  });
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
    summary: stripEmDashes(parsed.summary),
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map((r) => stripEmDashes(r)).slice(0, 5)
      : [],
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
  const input = `Revise the LinkedIn companion feed post and long-form Pulse article strictly addressing the reviewer feedback below. Preserve all verified original article URLs and paper ranks.

${WRITING_STYLE_RULES}

REVIEWER FEEDBACK TO APPLY:
"${feedback}"

TONE: ${stripEmDashes(tone || 'Executive CTO: clear, direct, technically grounded, plain English.')}

CURRENT DRAFT:
${JSON.stringify(currentDraft, null, 2)}

CURATED PAPERS REFERENCE:
${JSON.stringify(papers, null, 2)}

Make sure feedPost includes the original article URL(s) and contains zero em-dashes ("—"). Return the complete revised JSON draft matching the exact schema.`;

  const interaction = await withRetry(() => ai.interactions.create({
    model: getDrafterModel(),
    system_instruction:
      'You are a senior technical editor revising a LinkedIn post and Pulse article per reviewer feedback. Keep verified original URLs unchanged, include links in feedPost, avoid markdown asterisks, never append an author signature line, and NEVER use em-dashes ("—"). Return strictly valid JSON.',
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

  return sanitizeDraft({
    ...parsed,
    readTimeMinutes: Math.max(3, Math.min(15, Number(parsed.readTimeMinutes) || 6)),
    sections: (parsed.sections || []).map((sec, i) => ({
      ...sec,
      rank: i + 1,
      domain: normalizeDomain(sec.domain),
      url: sanitizeExternalUrl(sec.url) || papers[i]?.url || '',
      takeaways: Array.isArray(sec.takeaways) ? sec.takeaways.slice(0, 3) : [],
    })),
    hashtags: Array.isArray(parsed.hashtags)
      ? parsed.hashtags.map((h) => h.replace(/^#+/, '').trim()).filter(Boolean).slice(0, 8)
      : currentDraft.hashtags,
    coverImageUrl: currentDraft.coverImageUrl,
  });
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

