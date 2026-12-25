import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings, SettingsUpdatePayload } from '../src/shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

export const AVAILABLE_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
];

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadPersistedSettings(): Record<string, string> {
  ensureDataDir();
  if (fs.existsSync(SETTINGS_FILE)) {
    try {
      const content = fs.readFileSync(SETTINGS_FILE, 'utf8');
      const parsed = JSON.parse(content) as Record<string, string>;
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch (err) {
      console.error('Failed to read settings.json:', err);
    }
  }
  return {};
}

// Bootstrap in-memory process.env from data/settings.json
const initialPersisted = loadPersistedSettings();
for (const [k, v] of Object.entries(initialPersisted)) {
  if (v && typeof v === 'string') {
    process.env[k] = v;
  }
}

function maskSecret(val: string | undefined): string {
  if (!val || typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}

function normalizeModel(model: string | undefined): string {
  if (!model || model === 'gemini-2.5-pro' || model === 'models/gemini-2.5-pro') {
    return 'gemini-3.8-flash';
  }
  return model;
}

export function getSettings(): AppSettings {
  const geminiApiKey = process.env['GEMINI_API_KEY'] || '';
  const linkedInSecret = process.env['LINKEDIN_CLIENT_SECRET'] || '';

  return {
    geminiApiKeyConfigured: Boolean(geminiApiKey.trim()),
    geminiApiKeyMasked: maskSecret(geminiApiKey),
    scoutModel: normalizeModel(process.env['GEMINI_SCOUT_MODEL']),
    curatorModel: normalizeModel(process.env['GEMINI_CURATOR_MODEL']),
    drafterModel: normalizeModel(process.env['GEMINI_DRAFTER_MODEL']),
    appUrl:
      process.env['APP_URL'] && process.env['APP_URL'] !== 'MY_APP_URL'
        ? process.env['APP_URL']
        : 'http://localhost:3000',
    linkedInClientId: process.env['LINKEDIN_CLIENT_ID'] || '',
    linkedInClientSecretConfigured: Boolean(linkedInSecret.trim()),
    linkedInClientSecretMasked: maskSecret(linkedInSecret),
  };
}

export function updateSettings(updates: SettingsUpdatePayload): AppSettings {
  const currentPersisted = loadPersistedSettings();
  const envMap: Record<string, string> = {};

  if (typeof updates.geminiApiKey === 'string' && updates.geminiApiKey.trim() && !updates.geminiApiKey.includes('••••')) {
    envMap['GEMINI_API_KEY'] = updates.geminiApiKey.trim();
  }
  if (typeof updates.scoutModel === 'string' && updates.scoutModel.trim()) {
    envMap['GEMINI_SCOUT_MODEL'] = updates.scoutModel.trim();
  }
  if (typeof updates.curatorModel === 'string' && updates.curatorModel.trim()) {
    const model = updates.curatorModel.trim();
    envMap['GEMINI_CURATOR_MODEL'] = (model === 'gemini-2.5-pro' || model === 'models/gemini-2.5-pro') ? 'gemini-3.8-flash' : model;
  }
  if (typeof updates.drafterModel === 'string' && updates.drafterModel.trim()) {
    envMap['GEMINI_DRAFTER_MODEL'] = updates.drafterModel.trim();
  }
  if (typeof updates.appUrl === 'string' && updates.appUrl.trim()) {
    envMap['APP_URL'] = updates.appUrl.trim().replace(/\/+$/, '');
  }
  if (typeof updates.linkedInClientId === 'string') {
    envMap['LINKEDIN_CLIENT_ID'] = updates.linkedInClientId.trim();
  }
  if (typeof updates.linkedInClientSecret === 'string' && updates.linkedInClientSecret.trim() && !updates.linkedInClientSecret.includes('••••')) {
    envMap['LINKEDIN_CLIENT_SECRET'] = updates.linkedInClientSecret.trim();
  }

  // Update in-memory process.env immediately
  for (const [k, v] of Object.entries(envMap)) {
    process.env[k] = v;
    currentPersisted[k] = v;
  }

  // Persist to data/settings.json (isolated from Vite dev server watcher)
  try {
    ensureDataDir();
    const tmpPath = `${SETTINGS_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(currentPersisted, null, 2), 'utf8');
    fs.renameSync(tmpPath, SETTINGS_FILE);
  } catch (err) {
    console.error('Failed to update settings.json:', err);
  }

  return getSettings();
}
