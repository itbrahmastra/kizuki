import fs from 'node:fs';
import path from 'node:path';
import type { ResearchSource, ScheduledPost, WorkflowRun } from '../src/shared/types.ts';
import { DEFAULT_RESEARCH_SOURCES } from '../src/shared/types.ts';

interface StoreData {
  runs: WorkflowRun[];
  posts: ScheduledPost[];
  sources: ResearchSource[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

const EMPTY_STORE: StoreData = {
  runs: [],
  posts: [],
  sources: DEFAULT_RESEARCH_SOURCES,
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function sanitizeExternalUrl(raw: string | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function readStore(): StoreData {
  ensureDataDir();
  if (!fs.existsSync(STORE_FILE)) {
    return { runs: [], posts: [], sources: [...DEFAULT_RESEARCH_SOURCES] };
  }
  try {
    const content = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(content) as Partial<StoreData>;
    return {
      runs: Array.isArray(parsed.runs) ? parsed.runs : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      sources:
        Array.isArray(parsed.sources) && parsed.sources.length > 0
          ? parsed.sources
          : [...DEFAULT_RESEARCH_SOURCES],
    };
  } catch (err) {
    console.error('Failed to read store.json:', err);
    return { ...EMPTY_STORE };
  }
}

export function writeStore(data: StoreData): void {
  ensureDataDir();
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

export function saveWorkflowRun(run: WorkflowRun): void {
  const store = readStore();
  const idx = store.runs.findIndex((r) => r.id === run.id);
  if (idx >= 0) {
    store.runs[idx] = run;
  } else {
    store.runs.unshift(run);
    if (store.runs.length > 25) {
      store.runs = store.runs.slice(0, 25);
    }
  }
  writeStore(store);
}

export function listWorkflowRuns(): WorkflowRun[] {
  return readStore().runs;
}

export function getWorkflowRun(id: string): WorkflowRun | undefined {
  return readStore().runs.find((r) => r.id === id);
}

export function saveScheduledPost(post: ScheduledPost): void {
  const store = readStore();
  const idx = store.posts.findIndex((p) => p.id === post.id);
  if (idx >= 0) {
    store.posts[idx] = post;
  } else {
    store.posts.unshift(post);
    if (store.posts.length > 100) {
      store.posts = store.posts.slice(0, 100);
    }
  }
  writeStore(store);
}

export function listScheduledPosts(): ScheduledPost[] {
  return readStore().posts;
}

export function getScheduledPost(id: string): ScheduledPost | undefined {
  return readStore().posts.find((p) => p.id === id);
}

export function deleteScheduledPost(id: string): boolean {
  const store = readStore();
  const next = store.posts.filter((p) => p.id !== id);
  if (next.length === store.posts.length) return false;
  store.posts = next;
  writeStore(store);
  return true;
}

export function listResearchSources(): ResearchSource[] {
  return readStore().sources;
}

export function addResearchSource(source: ResearchSource): ResearchSource[] {
  const store = readStore();
  store.sources.push(source);
  writeStore(store);
  return store.sources;
}

export function updateResearchSource(
  id: string,
  patch: Partial<Pick<ResearchSource, 'enabled' | 'name' | 'url' | 'focus' | 'topic' | 'scoutGroup'>>,
): ResearchSource | null {
  const store = readStore();
  const idx = store.sources.findIndex((s) => s.id === id);
  if (idx < 0) return null;
  store.sources[idx] = { ...store.sources[idx], ...patch };
  writeStore(store);
  return store.sources[idx];
}

export function deleteResearchSource(id: string): boolean {
  const store = readStore();
  const next = store.sources.filter((s) => s.id !== id);
  if (next.length === store.sources.length) return false;
  store.sources = next;
  writeStore(store);
  return true;
}

export function resetResearchSources(): ResearchSource[] {
  const store = readStore();
  store.sources = [...DEFAULT_RESEARCH_SOURCES];
  writeStore(store);
  return store.sources;
}
