import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

export interface LinkedInSessionProfile {
  sub: string;
  name: string;
  email?: string;
  picture?: string;
}

export interface SessionEntry {
  accessToken: string;
  profile: LinkedInSessionProfile;
  expiresAt: number;
}

const SESSIONS_FILE = path.resolve(process.cwd(), 'data', 'oauth_sessions.json');

function loadSessions(): Map<string, SessionEntry> {
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const content = fs.readFileSync(SESSIONS_FILE, 'utf8');
      return new Map(Object.entries(JSON.parse(content)));
    }
  } catch (err) {
    console.error('Failed to load OAuth sessions:', err);
  }
  return new Map();
}

function saveSessionsToDisk(map: Map<string, SessionEntry>) {
  try {
    fs.mkdirSync(path.dirname(SESSIONS_FILE), { recursive: true });
    const obj = Object.fromEntries(map);
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save OAuth sessions:', err);
  }
}

const globalStore = globalThis as typeof globalThis & {
  __linkedInPendingStates?: Map<string, PendingStateEntry>;
  __linkedInSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__linkedInPendingStates ??= new Map());
const sessions = (globalStore.__linkedInSessions ??= loadSessions());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'];
  if (!raw || raw === 'MY_APP_URL' || !raw.startsWith('http')) {
    return 'http://localhost:3000';
  }
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  const expected = getExpectedOrigin();
  if (originHeader === expected) return true;
  // Allow localhost/127.0.0.1 equivalents for local dev
  if (expected.includes('://localhost:') || expected.includes('://127.0.0.1:')) {
    const port = new URL(expected).port;
    if (
      originHeader === `http://localhost:${port}` ||
      originHeader === `http://127.0.0.1:${port}`
    ) {
      return true;
    }
  }
  return false;
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function saveSessionEntry(
  sessionId: string,
  accessToken: string,
  profile: LinkedInSessionProfile,
  expiresInSeconds?: number,
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  const ttlMs =
    typeof expiresInSeconds === 'number' && expiresInSeconds > 0
      ? Math.min(expiresInSeconds * 1000, SESSION_TTL_MS)
      : SESSION_TTL_MS;
  sessions.set(sessionId, {
    accessToken,
    profile,
    expiresAt: now + ttlMs,
  });
  saveSessionsToDisk(sessions);
}

export function getSessionEntry(sessionId: string | undefined): SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    saveSessionsToDisk(sessions);
    return null;
  }
  return entry;
}

export function getLatestActiveSession(): SessionEntry | null {
  const now = Date.now();
  let changed = false;
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) {
      sessions.delete(key);
      changed = true;
      continue;
    }
  }
  if (changed) saveSessionsToDisk(sessions);
  
  for (const entry of sessions.values()) {
    return entry;
  }
  return null;
}

export function deleteSessionEntry(sessionId: string | undefined): void {
  if (sessionId && sessions.has(sessionId)) {
    sessions.delete(sessionId);
    saveSessionsToDisk(sessions);
  }
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'LinkedIn connected successfully. This window will close automatically.'
    : 'LinkedIn connection failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>LinkedIn OAuth Callback</title></head>
  <body style="font-family:system-ui,sans-serif;padding:24px;color:#0f172a;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
