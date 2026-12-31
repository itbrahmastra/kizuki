import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import type {
  LinkedInDraft,
  PaperItem,
  ResearchSource,
  ScheduleMode,
  ScheduledPost,
  ScoutGroup,
  SourceTopic,
  WorkflowNodeId,
  WorkflowRun,
} from './src/shared/types.ts';
import { SOURCE_TOPICS } from './src/shared/types.ts';
import { getTimeframeWindow, stripEmDashes } from './src/shared/dateWindow.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionEntry,
  getLatestActiveSession,
  getRedirectUri,
  getSessionEntry,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionEntry,
  type LinkedInSessionProfile,
  type SessionEntry,
} from './server/oauthHelpers.ts';
import {
  runAiQuantumScout,
  runDraftRevision,
  runLinkedInDrafter,
  runNetSecScout,
  runRejectionCoach,
  runTop10Curator,
  testGeminiApiKey,
} from './server/gemini.ts';
import {
  AVAILABLE_GEMINI_MODELS,
  getSettings,
  updateSettings,
} from './server/config.ts';
import {
  EDGE_VOICES,
  generateAllTopicPodcasts,
  generatePodcastEpisode,
  getEpisodeAudioPath,
  getEpisodeById,
  getTopicsForPapers,
  listEpisodesForRun,
  KOKORO_VOICES,
} from './server/podcastService.ts';
import {
  addResearchSource,
  deleteResearchSource,
  deleteScheduledPost,
  getScheduledPost,
  getWorkflowRun,
  listResearchSources,
  listScheduledPosts,
  listWorkflowRuns,
  resetResearchSources,
  sanitizeExternalUrl,
  saveScheduledPost,
  saveWorkflowRun,
  updateWorkflowRun,
  updateResearchSource,
} from './server/store.ts';

const LINKEDIN_AUTHORIZE_URL = 'https://www.linkedin.com/oauth/v2/authorization';
const LINKEDIN_TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken';
const LINKEDIN_USERINFO_URL = 'https://api.linkedin.com/v2/userinfo';
const LINKEDIN_POSTS_URL = 'https://api.linkedin.com/rest/posts';
const LINKEDIN_SCOPE = 'openid profile email w_member_social';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const isProd = process.env['NODE_ENV'] === 'production';
const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? ('none' as const) : ('lax' as const),
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? ('none' as const) : ('lax' as const),
  path: '/auth/callback',
};

function buildLinkedInApiPayload(
  authorUrn: string,
  draft: LinkedInDraft,
  topPaperUrl: string,
): Record<string, unknown> {
  const hashtagTail = draft.hashtags
    .map((h) => `#${h.replace(/^#+/, '').replace(/\s+/g, '')}`)
    .join(' ');
  const safeTopUrl = sanitizeExternalUrl(topPaperUrl);
  let commentaryBody = stripEmDashes(draft.feedPost.trim());
  if (safeTopUrl && !commentaryBody.includes('http://') && !commentaryBody.includes('https://')) {
    commentaryBody = `${commentaryBody}\n\nOriginal article:\n${safeTopUrl}`;
  }
  const fullCommentary = commentaryBody.includes('#')
    ? commentaryBody
    : `${commentaryBody}\n\n${hashtagTail}`.trim();

  return {
    author: authorUrn,
    commentary: fullCommentary.slice(0, 2990),
    visibility: 'PUBLIC',
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    content: {
      article: {
        source: sanitizeExternalUrl(topPaperUrl) || 'https://arxiv.org',
        title: draft.articleHeadline.slice(0, 200),
        description: draft.articleSubtitle.slice(0, 300),
      },
    },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  };
}

async function publishToLinkedInApi(
  session: SessionEntry,
  payload: Record<string, unknown>,
): Promise<{ postId: string; postUrl: string }> {
  const resp = await fetch(LINKEDIN_POSTS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
      'LinkedIn-Version': '202601',
    },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(
      `LinkedIn API responded ${resp.status}: ${errText.slice(0, 240) || resp.statusText}`,
    );
  }

  const postId = resp.headers.get('x-restli-id') || '';
  const postUrl = postId ? `https://www.linkedin.com/feed/update/${encodeURIComponent(postId)}` : '';
  return { postId, postUrl };
}

// ---------- LinkedIn OAuth 2.0 Routes ----------

app.get('/api/auth/linkedin/url', (_req, res) => {
  const clientId = process.env['LINKEDIN_CLIENT_ID'];
  if (!clientId) {
    res.status(400).json({
      error: 'LINKEDIN_CLIENT_ID is not configured in Settings > Secrets.',
    });
    return;
  }
  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    state,
    scope: LINKEDIN_SCOPE,
  });
  res.json({ url: `${LINKEDIN_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const errorDesc =
    typeof req.query['error_description'] === 'string'
      ? req.query['error_description']
      : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid OAuth state'));
    return;
  }

  try {
    const tokenResp = await fetch(LINKEDIN_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
        client_id: process.env['LINKEDIN_CLIENT_ID'] || '',
        client_secret: process.env['LINKEDIN_CLIENT_SECRET'] || '',
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const userinfoResp = await fetch(LINKEDIN_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userinfoResp.ok) {
      throw new Error(`Failed to fetch LinkedIn profile (${userinfoResp.status})`);
    }
    const profileJson = (await userinfoResp.json()) as LinkedInSessionProfile;
    if (!profileJson.sub) {
      throw new Error('LinkedIn profile response missing member ID (sub)');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionEntry(sessionId, tokenData.access_token, profileJson, tokenData.expires_in);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('LinkedIn OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'LinkedIn token exchange failed'));
  }
});

app.get('/api/auth/linkedin/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSessionEntry(sid);
  const configured = Boolean(
    process.env['LINKEDIN_CLIENT_ID'] && process.env['LINKEDIN_CLIENT_SECRET'],
  );
  res.json({
    configured,
    connected: Boolean(session),
    profile: session ? session.profile : null,
    redirectUri: getRedirectUri('/auth/callback'),
  });
});

app.post('/api/auth/linkedin/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionEntry(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// ---------- Settings & Configuration Routes ----------

app.get('/api/settings', (_req, res) => {
  res.json({
    settings: getSettings(),
    availableModels: AVAILABLE_GEMINI_MODELS,
  });
});

app.post('/api/settings', (req, res) => {
  const body = req.body || {};
  const updated = updateSettings(body);
  res.json({ settings: updated, availableModels: AVAILABLE_GEMINI_MODELS });
});

app.post('/api/settings/test-gemini', async (req, res) => {
  const body = (req.body || {}) as { apiKey?: string; model?: string };
  const result = await testGeminiApiKey(body.apiKey, body.model);
  res.json(result);
});

// ---------- Podcast Audio Studio Routes ----------

app.get('/api/podcast/voices', (_req, res) => {
  res.json({
    kokoro: KOKORO_VOICES,
    edge: EDGE_VOICES,
  });
});

app.get('/api/podcast/episode/:id', (req, res) => {
  const episode = getEpisodeById(req.params.id);
  if (!episode) {
    res.status(404).json({ error: 'Podcast episode not found' });
    return;
  }
  res.json({ episode });
});

app.get('/api/podcast/episodes/run/:runId', (req, res) => {
  const episodes = listEpisodesForRun(req.params.runId);
  res.json({ episodes });
});

app.get('/api/podcast/:id/audio', (req, res) => {
  const audioPath = getEpisodeAudioPath(req.params.id);
  if (!audioPath) {
    res.status(404).json({ error: 'Audio file not found' });
    return;
  }
  res.setHeader('Content-Type', 'audio/mpeg');
  res.sendFile(audioPath);
});

app.post('/api/podcast/generate', async (req, res) => {
  try {
    const body = req.body || {};
    const runId = body.runId;
    if (!runId || typeof runId !== 'string') {
      res.status(400).json({ error: 'runId is required to generate a podcast episode.' });
      return;
    }

    const run = getWorkflowRun(runId);
    if (!run) {
      res.status(404).json({ error: 'Workflow run not found.' });
      return;
    }

    const episode = await generatePodcastEpisode({
      runId: run.id,
      draft: run.draft,
      papers: run.papers,
      topic: typeof body.topic === 'string' ? body.topic : 'All Topics',
      engine: body.engine === 'edge-tts' ? 'edge-tts' : 'kokoro',
      alexVoice: body.alexVoice,
      samVoice: body.samVoice,
    });

    res.json({ episode });
  } catch (err) {
    console.error('Failed to generate podcast episode:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Podcast audio generation failed.',
    });
  }
});

app.get('/api/podcast/topics/run/:runId', (req, res) => {
  const run = getWorkflowRun(req.params.runId);
  if (!run) {
    res.status(404).json({ error: 'Run not found' });
    return;
  }
  res.json({ topics: getTopicsForPapers(run.papers) });
});

app.post('/api/podcast/generate-all', async (req, res) => {
  try {
    const body = req.body || {};
    const runId = body.runId;
    if (!runId || typeof runId !== 'string') {
      res.status(400).json({ error: 'runId is required to generate podcast series.' });
      return;
    }

    const run = getWorkflowRun(runId);
    if (!run) {
      res.status(404).json({ error: 'Workflow run not found.' });
      return;
    }

    const episodes = await generateAllTopicPodcasts({
      runId: run.id,
      draft: run.draft,
      papers: run.papers,
      engine: body.engine === 'edge-tts' ? 'edge-tts' : 'kokoro',
      alexVoice: body.alexVoice,
      samVoice: body.samVoice,
    });

    res.json({ episodes });
  } catch (err) {
    console.error('Failed to generate podcast series:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Podcast series generation failed.',
    });
  }
});

// ---------- Research Sources Registry Routes ----------

app.get('/api/sources', (_req, res) => {
  res.json({ sources: listResearchSources() });
});

app.post('/api/sources', (req, res) => {
  const body = (req.body || {}) as {
    name?: string;
    url?: string;
    topic?: string;
    focus?: string;
    scoutGroup?: string;
  };
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const safeUrl = sanitizeExternalUrl(body.url);
  if (!name) {
    res.status(400).json({ error: 'Please enter a website name.' });
    return;
  }
  if (!safeUrl) {
    res.status(400).json({ error: 'Please enter a valid https:// or http:// URL.' });
    return;
  }
  const topic: SourceTopic = SOURCE_TOPICS.includes(body.topic as SourceTopic)
    ? (body.topic as SourceTopic)
    : 'Machine Learning';
  const defaultGroup: ScoutGroup =
    topic === 'Networking' ||
    topic === 'Security' ||
    topic === 'Hacks & Vulnerabilities' ||
    topic === 'Data Breaches'
      ? 'net_sec'
      : 'ai_quantum';
  const scoutGroup: ScoutGroup =
    body.scoutGroup === 'net_sec' || body.scoutGroup === 'ai_quantum'
      ? body.scoutGroup
      : defaultGroup;
  const focus =
    typeof body.focus === 'string' ? body.focus.trim().slice(0, 180) : 'Curated research source';

  const newSource: ResearchSource = {
    id: `src_custom_${crypto.randomUUID()}`,
    name,
    url: safeUrl,
    topic,
    scoutGroup,
    focus,
    enabled: true,
    isCustom: true,
  };
  const sources = addResearchSource(newSource);
  res.status(201).json({ source: newSource, sources });
});

app.patch('/api/sources/:id', (req, res) => {
  const body = (req.body || {}) as {
    enabled?: boolean;
    name?: string;
    url?: string;
    focus?: string;
    topic?: string;
    scoutGroup?: string;
  };
  const patch: Partial<Pick<ResearchSource, 'enabled' | 'name' | 'url' | 'focus' | 'topic' | 'scoutGroup'>> = {};
  if (typeof body.enabled === 'boolean') patch.enabled = body.enabled;
  if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim().slice(0, 80);
  if (typeof body.url === 'string') {
    const safeUrl = sanitizeExternalUrl(body.url);
    if (!safeUrl) {
      res.status(400).json({ error: 'Invalid URL. Must start with https:// or http://.' });
      return;
    }
    patch.url = safeUrl;
  }
  if (typeof body.focus === 'string') patch.focus = body.focus.trim().slice(0, 180);
  if (SOURCE_TOPICS.includes(body.topic as SourceTopic)) {
    patch.topic = body.topic as SourceTopic;
  }
  if (body.scoutGroup === 'net_sec' || body.scoutGroup === 'ai_quantum') {
    patch.scoutGroup = body.scoutGroup;
  }
  const updated = updateResearchSource(req.params.id, patch);
  if (!updated) {
    res.status(404).json({ error: 'Source not found.' });
    return;
  }
  res.json({ source: updated });
});

app.delete('/api/sources/:id', (req, res) => {
  const ok = deleteResearchSource(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Source not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/sources/reset', (_req, res) => {
  const sources = resetResearchSources();
  res.json({ sources });
});

// ---------- Workflow Execution (SSE Stream) ----------

app.post('/api/workflow/run', async (req, res) => {
  const body = (req.body || {}) as {
    focusPrompt?: string;
    timeframe?: string;
    tone?: string;
    authorName?: string;
    coverImageUrl?: string;
  };
  const focusPrompt = typeof body.focusPrompt === 'string' ? body.focusPrompt.slice(0, 600) : '';
  const timeframe =
    typeof body.timeframe === 'string' && body.timeframe.trim()
      ? body.timeframe.trim().slice(0, 80)
      : 'past 12 months';
  const tone =
    typeof body.tone === 'string' && body.tone.trim()
      ? stripEmDashes(body.tone.trim().slice(0, 140))
      : 'Executive CTO: clear, direct, technically grounded, plain English';
  const authorName =
    typeof body.authorName === 'string' ? body.authorName.trim().slice(0, 100) : 'Technology Leader';
  const coverImageUrl =
    typeof body.coverImageUrl === 'string' && body.coverImageUrl.startsWith('/src/assets/images/')
      ? body.coverImageUrl
      : undefined;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: Record<string, unknown>) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const emitNode = (
    id: WorkflowNodeId,
    status: 'running' | 'completed' | 'waiting' | 'error',
    detail?: string,
  ) => {
    sendEvent('node', { id, status, detail, updatedAt: new Date().toISOString() });
  };

  let isAborted = false;
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': heartbeat\n\n');
    }
  }, 15000);

  res.on('close', () => {
    clearInterval(heartbeat);
    if (!res.writableEnded) {
      isAborted = true;
    }
  });

  const checkAborted = () => {
    if (isAborted) {
      throw new Error('Client disconnected');
    }
  };

  try {
    const enabledSources = listResearchSources().filter((s) => s.enabled);
    const netSecCount = enabledSources.filter((s) => s.scoutGroup === 'net_sec').length;
    const aiQuantumCount = enabledSources.filter((s) => s.scoutGroup === 'ai_quantum').length;

    emitNode(
      'net_sec_scout',
      'running',
      `Searching ${netSecCount} networking, security, vulnerability & breach sources...`,
    );
    emitNode(
      'ai_quantum_scout',
      'running',
      `Searching ${aiQuantumCount} ML, AI, LLM security & quantum sources...`,
    );

    checkAborted();
    const [netSec, aiQuantum] = await Promise.all([
      runNetSecScout(focusPrompt, timeframe, enabledSources).then((result) => {
        emitNode(
          'net_sec_scout',
          'completed',
          `Found ${result.sources.length} grounded references from ${netSecCount} sources.`,
        );
        return result;
      }),
      runAiQuantumScout(focusPrompt, timeframe, enabledSources).then((result) => {
        emitNode(
          'ai_quantum_scout',
          'completed',
          `Found ${result.sources.length} grounded references from ${aiQuantumCount} sources.`,
        );
        return result;
      }),
    ]);

    checkAborted();
    emitNode('join_scouts', 'running', 'Synchronizing parallel scout research...');
    const combinedSources = [...netSec.sources, ...aiQuantum.sources];
    const dedupedSources = Array.from(
      new Map(combinedSources.map((s) => [s.url, s])).values(),
    );
    emitNode('join_scouts', 'completed', `Merged ${dedupedSources.length} unique verified sources.`);

    const window = getTimeframeWindow(timeframe);
    emitNode(
      'top10_curator',
      'running',
      `Filtering publications strictly between ${window.startIso} and ${window.endIso}...`,
    );
    const papers = await runTop10Curator(netSec, aiQuantum, focusPrompt, timeframe);
    emitNode(
      'top10_curator',
      'completed',
      `Selected ${papers.length} verified publications from ${window.startIso} to ${window.endIso}.`,
    );

    checkAborted();
    emitNode('linkedin_drafter', 'running', 'Drafting executive feed post & Pulse article...');
    const draft = await runLinkedInDrafter(papers, tone, authorName, coverImageUrl);
    emitNode('linkedin_drafter', 'completed', `Drafted "${draft.articleHeadline}".`);

    emitNode('preview_generator', 'running', 'Preparing LinkedIn feed & article preview...');
    emitNode('preview_generator', 'completed', 'Interactive preview ready.');
    emitNode(
      'review_and_schedule_hitl',
      'waiting',
      'Awaiting human approval & scheduling selection.',
    );

    const run: WorkflowRun = {
      id: `run_${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
      timeframe,
      focusPrompt,
      tone,
      sources: dedupedSources,
      papers,
      draft,
      status: 'awaiting_review',
      revisionCount: 0,
    };

    saveWorkflowRun(run);
    sendEvent('complete', { run });
    clearInterval(heartbeat);
    res.end();
  } catch (err) {
    clearInterval(heartbeat);
    console.error('Workflow run error:', err);
    const message = err instanceof Error ? err.message : 'Workflow execution failed.';
    sendEvent('error', { message });
    res.end();
  }
});

// ---------- Draft Revision & Rejection Gate ----------

app.post('/api/workflow/reject', async (req, res) => {
  try {
    const body = (req.body || {}) as {
      runId?: string;
      feedback?: string;
      draft?: LinkedInDraft;
      papers?: PaperItem[];
    };
    const feedback = typeof body.feedback === 'string' ? body.feedback.trim().slice(0, 1200) : '';
    if (!feedback) {
      res.status(400).json({ error: 'Please enter review notes or reasons for holding publication.' });
      return;
    }

    const storedRun = body.runId ? getWorkflowRun(body.runId) : undefined;
    const draft = body.draft || storedRun?.draft;
    const papers = body.papers || storedRun?.papers;
    if (!draft || !papers) {
      res.status(400).json({ error: 'Draft and curated papers are required.' });
      return;
    }

    const cancellation = await runRejectionCoach(feedback, draft, papers);

    if (storedRun) {
      storedRun.status = 'rejected';
      storedRun.cancellation = cancellation;
      saveWorkflowRun(storedRun);
    }

    res.json({ cancellation });
  } catch (err) {
    console.error('Rejection handler error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to process rejection feedback.',
    });
  }
});

app.post('/api/workflow/revise', async (req, res) => {
  try {
    const body = (req.body || {}) as {
      runId?: string;
      feedback?: string;
      draft?: LinkedInDraft;
      papers?: PaperItem[];
      tone?: string;
    };
    const feedback = typeof body.feedback === 'string' ? body.feedback.trim().slice(0, 1200) : '';
    if (!feedback) {
      res.status(400).json({ error: 'Please enter revision instructions.' });
      return;
    }
    const storedRun = body.runId ? getWorkflowRun(body.runId) : undefined;
    const draft = body.draft || storedRun?.draft;
    const papers = body.papers || storedRun?.papers;
    if (!draft || !papers) {
      res.status(400).json({ error: 'Draft and papers are required.' });
      return;
    }

    const revisedDraft = await runDraftRevision(
      feedback,
      draft,
      papers,
      body.tone || storedRun?.tone || '',
    );

    if (storedRun) {
      storedRun.draft = revisedDraft;
      storedRun.status = 'awaiting_review';
      storedRun.revisionCount = (storedRun.revisionCount || 0) + 1;
      saveWorkflowRun(storedRun);
    }

    res.json({ draft: revisedDraft, run: storedRun || null });
  } catch (err) {
    console.error('Revision handler error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to revise draft.',
    });
  }
});

app.get('/api/runs', (_req, res) => {
  res.json({ runs: listWorkflowRuns() });
});

app.patch('/api/runs/:id', (req, res) => {
  const body = req.body as Partial<WorkflowRun>;
  const updated = updateWorkflowRun(req.params.id, body);
  if (!updated) {
    res.status(404).json({ error: 'Run not found' });
    return;
  }
  res.json({ run: updated });
});

// ---------- LinkedIn Publishing & Scheduling Queue ----------

app.get('/api/posts', (_req, res) => {
  res.json({ posts: listScheduledPosts() });
});

app.post('/api/linkedin/publish', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  try {
    const body = (req.body || {}) as {
      approved?: boolean;
      runId?: string;
      scheduleMode?: ScheduleMode;
      scheduledAtIso?: string;
      timezone?: string;
      authorName?: string;
      draft?: LinkedInDraft;
      topPaperUrl?: string;
    };

    // Fail-safe approval gate enforcement on the server
    if (body.approved !== true) {
      res.status(400).json({
        error: 'Explicit human approval (approved: true) is required before publishing or scheduling.',
      });
      return;
    }

    const draft = body.draft;
    if (!draft || !draft.feedPost || !draft.articleHeadline) {
      res.status(400).json({ error: 'Complete draft content is required.' });
      return;
    }

    const scheduleMode: ScheduleMode =
      body.scheduleMode === 'immediate' || body.scheduleMode === 'custom'
        ? body.scheduleMode
        : 'optimal';

    const scheduledDate =
      scheduleMode === 'immediate'
        ? new Date()
        : body.scheduledAtIso
          ? new Date(body.scheduledAtIso)
          : new Date(Date.now() + 24 * 60 * 60 * 1000);

    if (Number.isNaN(scheduledDate.getTime())) {
      res.status(400).json({ error: 'Invalid schedule timestamp.' });
      return;
    }

    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSessionEntry(sid);
    const authorUrn = session
      ? `urn:li:person:${session.profile.sub}`
      : 'urn:li:person:YOUR_LINKEDIN_SUB';

    const topPaperUrl = sanitizeExternalUrl(body.topPaperUrl || draft.sections?.[0]?.url) || 'https://arxiv.org';
    const apiPayload = buildLinkedInApiPayload(authorUrn, draft, topPaperUrl);

    const post: ScheduledPost = {
      id: `post_${crypto.randomUUID()}`,
      runId: body.runId || '',
      status: 'scheduled',
      scheduleMode,
      scheduledAtIso: scheduledDate.toISOString(),
      timezone: body.timezone || 'UTC',
      createdAt: new Date().toISOString(),
      authorName: session?.profile.name || body.authorName || 'Author',
      draft,
      topPaperUrl,
      apiPayload,
    };

    if (scheduleMode === 'immediate') {
      if (session) {
        try {
          const receipt = await publishToLinkedInApi(session, apiPayload);
          post.status = 'published';
          post.publishedAt = new Date().toISOString();
          post.linkedInPostId = receipt.postId;
          post.linkedInPostUrl = receipt.postUrl;
        } catch (err) {
          post.status = 'failed';
          post.errorMessage = err instanceof Error ? err.message : 'LinkedIn publish error';
        }
      } else {
        post.status = 'ready_manual';
        post.errorMessage =
          'LinkedIn OAuth account not connected. Copy the formatted post or connect LinkedIn to dispatch via API.';
      }
    }

    if (body.runId) {
      const storedRun = getWorkflowRun(body.runId);
      if (storedRun) {
        storedRun.draft = draft;
        storedRun.status = 'approved';
        saveWorkflowRun(storedRun);
      }
    }

    saveScheduledPost(post);
    res.json({ post });
  } catch (err) {
    console.error('Publish route error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to process publishing request.',
    });
  }
});

app.patch('/api/posts/:id', (req, res) => {
  const existing = getScheduledPost(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Scheduled post not found.' });
    return;
  }
  const body = (req.body || {}) as { scheduledAtIso?: string; status?: ScheduledPost['status'] };
  if (body.scheduledAtIso) {
    const parsed = new Date(body.scheduledAtIso);
    if (Number.isNaN(parsed.getTime())) {
      res.status(400).json({ error: 'Invalid date.' });
      return;
    }
    existing.scheduledAtIso = parsed.toISOString();
    if (existing.status === 'cancelled' || existing.status === 'failed') {
      existing.status = 'scheduled';
      existing.errorMessage = undefined;
    }
  }
  if (body.status === 'cancelled') {
    existing.status = 'cancelled';
  }
  saveScheduledPost(existing);
  res.json({ post: existing });
});

app.post('/api/posts/:id/publish-now', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const existing = getScheduledPost(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSessionEntry(sid);
  if (!session) {
    existing.status = 'ready_manual';
    existing.errorMessage = 'Connect your LinkedIn account via OAuth to publish directly.';
    saveScheduledPost(existing);
    res.json({ post: existing });
    return;
  }

  try {
    const authorUrn = `urn:li:person:${session.profile.sub}`;
    const payload = buildLinkedInApiPayload(authorUrn, existing.draft, existing.topPaperUrl);
    existing.apiPayload = payload;
    const receipt = await publishToLinkedInApi(session, payload);
    existing.status = 'published';
    existing.publishedAt = new Date().toISOString();
    existing.linkedInPostId = receipt.postId;
    existing.linkedInPostUrl = receipt.postUrl;
    existing.errorMessage = undefined;
  } catch (err) {
    existing.status = 'failed';
    existing.errorMessage = err instanceof Error ? err.message : 'LinkedIn publish error';
  }
  saveScheduledPost(existing);
  res.json({ post: existing });
});

app.delete('/api/posts/:id', (req, res) => {
  const deleted = deleteScheduledPost(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  res.json({ ok: true });
});

// ---------- Background Scheduled Dispatch Worker ----------
async function processDueScheduledPosts() {
  const now = Date.now();
  const posts = listScheduledPosts();
  for (const post of posts) {
    if (post.status !== 'scheduled') continue;
    const dueTime = new Date(post.scheduledAtIso).getTime();
    if (Number.isNaN(dueTime) || dueTime > now) continue;

    const session = getLatestActiveSession();
    if (!session) {
      post.status = 'ready_manual';
      post.errorMessage =
        'Scheduled window reached while LinkedIn session was not connected. Reconnect LinkedIn and click Publish Now, or copy the formatted draft.';
      saveScheduledPost(post);
      continue;
    }

    try {
      const authorUrn = `urn:li:person:${session.profile.sub}`;
      const payload = buildLinkedInApiPayload(authorUrn, post.draft, post.topPaperUrl);
      post.apiPayload = payload;
      const receipt = await publishToLinkedInApi(session, payload);
      post.status = 'published';
      post.publishedAt = new Date().toISOString();
      post.linkedInPostId = receipt.postId;
      post.linkedInPostUrl = receipt.postUrl;
      post.errorMessage = undefined;
    } catch (err) {
      post.status = 'failed';
      post.errorMessage = err instanceof Error ? err.message : 'Scheduled LinkedIn publish failed.';
    }
    saveScheduledPost(post);
  }
}

setInterval(() => {
  void processDueScheduledPosts();
}, 30_000);

// ---------- Vite Middleware / Static Serving ----------
async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Kizuki (気づき) listening on http://0.0.0.0:${port}`);
  });
}

startServer();
