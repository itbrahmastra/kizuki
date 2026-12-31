import { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { applyTheme, getInitialTheme, type ThemeMode } from './utils/theme.ts';
import {
  DEFAULT_AVATAR_URL,
  type AuthorProfile,
  type CancellationFeedback,
  type LinkedInAuthStatus,
  type LinkedInDraft,
  type ResearchSource,
  type ScheduledPost,
  type WorkflowNodeId,
  type WorkflowNodeProgress,
  type WorkflowRun,
} from './shared/types.ts';
import { WorkflowRunPanel } from './components/WorkflowRunPanel.tsx';
import { LinkedInPreview } from './components/LinkedInPreview.tsx';
import { ApprovalSchedulePanel } from './components/ApprovalSchedulePanel.tsx';
import { TopPapersView } from './components/TopPapersView.tsx';
import { ScheduleQueueView } from './components/ScheduleQueueView.tsx';
import { WorkflowCodeView } from './components/WorkflowCodeView.tsx';
import { SourcesView } from './components/SourcesView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { PodcastView } from './components/PodcastView.tsx';

type NavTab = 'workspace' | 'podcast' | 'papers' | 'sources' | 'queue' | 'workflow' | 'settings';

const INITIAL_NODES: WorkflowNodeProgress[] = [
  { id: 'net_sec_scout', label: 'Net & Sec Scout', status: 'idle' },
  { id: 'ai_quantum_scout', label: 'AI & Quantum Scout', status: 'idle' },
  { id: 'join_scouts', label: 'Join Findings', status: 'idle' },
  { id: 'top10_curator', label: 'Top 10 Curator', status: 'idle' },
  { id: 'linkedin_drafter', label: 'LinkedIn Drafter', status: 'idle' },
  { id: 'preview_generator', label: 'Preview Builder', status: 'idle' },
  { id: 'review_and_schedule_hitl', label: 'Human Approval', status: 'idle' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('workspace');
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [timeframe, setTimeframe] = useState('past 12 months');
  const [focusPrompt, setFocusPrompt] = useState('');
  const [tone, setTone] = useState(
    'Executive CTO: clear, direct, technically grounded, plain English',
  );
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [nodes, setNodes] = useState<WorkflowNodeProgress[]>(INITIAL_NODES);

  const [savedRuns, setSavedRuns] = useState<WorkflowRun[]>([]);
  const [activeRun, setActiveRun] = useState<WorkflowRun | null>(null);
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [sources, setSources] = useState<ResearchSource[]>([]);
  const [authStatus, setAuthStatus] = useState<LinkedInAuthStatus | null>(null);

  const [authorProfile, setAuthorProfile] = useState<AuthorProfile>({
    name: 'itbrahmastra',
    headline: 'Principal Technology Leader · Networking, Security, AI & Quantum',
    followersLabel: 'Executive Edition',
    avatarUrl: DEFAULT_AVATAR_URL,
    isLinkedInConnected: false,
  });

  const refreshAuth = useCallback(async () => {
    try {
      const resp = await fetch('/api/auth/linkedin/status', { credentials: 'include' });
      if (!resp.ok) return;
      const data = (await resp.json()) as LinkedInAuthStatus;
      setAuthStatus(data);
      if (data.connected && data.profile) {
        setAuthorProfile((prev) => ({
          ...prev,
          name: data.profile?.name || prev.name,
          avatarUrl: data.profile?.picture || prev.avatarUrl,
          email: data.profile?.email,
          isLinkedInConnected: true,
        }));
      } else {
        setAuthorProfile((prev) => ({
          ...prev,
          isLinkedInConnected: false,
          avatarUrl: DEFAULT_AVATAR_URL,
        }));
      }
    } catch {
      // Transient status fetch error
    }
  }, []);

  const refreshPosts = useCallback(async () => {
    try {
      const resp = await fetch('/api/posts');
      if (!resp.ok) return;
      const data = (await resp.json()) as { posts: ScheduledPost[] };
      setPosts(data.posts || []);
    } catch {
      // Ignore
    }
  }, []);

  const refreshRuns = useCallback(async () => {
    try {
      const resp = await fetch('/api/runs');
      if (!resp.ok) return;
      const data = (await resp.json()) as { runs: WorkflowRun[] };
      const list = data.runs || [];
      setSavedRuns(list);
      if (list.length > 0) {
        setActiveRun((prev) => prev ?? list[0]);
      }
    } catch {
      // Ignore
    }
  }, []);

  const refreshSources = useCallback(async () => {
    try {
      const resp = await fetch('/api/sources');
      if (!resp.ok) return;
      const data = (await resp.json()) as { sources: ResearchSource[] };
      setSources(data.sources || []);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
    void refreshPosts();
    void refreshRuns();
    void refreshSources();
  }, [refreshAuth, refreshPosts, refreshRuns, refreshSources]);

  const handleRunWorkflow = async () => {
    setActiveTab('workspace');
    setIsRunning(true);
    setRunError(null);
    setNodes(INITIAL_NODES.map((n) => ({ ...n, status: 'idle', detail: undefined })));

    try {
      const resp = await fetch('/api/workflow/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          focusPrompt,
          timeframe,
          tone,
          authorName: authorProfile.name,
          coverImageUrl: activeRun?.draft.coverImageUrl,
        }),
      });

      if (!resp.ok || !resp.body) {
        throw new Error(`Workflow request failed (${resp.status}).`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const eventMatch = chunk.match(/^event:\s*(.+)$/m);
          const dataMatch = chunk.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;

          const eventName = eventMatch[1].trim();
          const payload = JSON.parse(dataMatch[1]) as {
            id?: WorkflowNodeId;
            status?: WorkflowNodeProgress['status'];
            detail?: string;
            run?: WorkflowRun;
            message?: string;
          };

          if (eventName === 'node' && payload.id && payload.status) {
            setNodes((prev) =>
              prev.map((node) =>
                node.id === payload.id
                  ? { ...node, status: payload.status!, detail: payload.detail }
                  : node,
              ),
            );
          } else if (eventName === 'complete' && payload.run) {
            setActiveRun(payload.run);
            setSavedRuns((prev) => [payload.run!, ...prev.filter((r) => r.id !== payload.run!.id)]);
            window.setTimeout(() => {
              outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 300);
          } else if (eventName === 'error') {
            throw new Error(payload.message || 'Workflow execution failed.');
          }
        }
      }
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Unable to complete workflow run.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleUpdateDraft = async (updatedDraft: LinkedInDraft) => {
    setActiveRun((prev) => (prev ? { ...prev, draft: updatedDraft } : prev));
    if (activeRun) {
      try {
        await fetch(`/api/runs/${activeRun.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ draft: updatedDraft }),
        });
        void refreshRuns();
      } catch (err) {
        console.error('Failed to auto-save draft', err);
      }
    }
  };

  const handlePublished = (post: ScheduledPost) => {
    setPosts((prev) => [post, ...prev.filter((p) => p.id !== post.id)]);
    setActiveRun((prev) => (prev ? { ...prev, status: 'approved' } : prev));
  };

  const handleRejected = (cancellation: CancellationFeedback) => {
    setActiveRun((prev) => (prev ? { ...prev, status: 'rejected', cancellation } : prev));
  };

  const handleRevised = (draft: LinkedInDraft) => {
    setActiveRun((prev) =>
      prev
        ? {
            ...prev,
            draft,
            status: 'awaiting_review',
            revisionCount: (prev.revisionCount || 0) + 1,
          }
        : prev,
    );
  };

  const enabledSourceCount = sources.filter((s) => s.enabled).length;

  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'workspace', label: 'Run & Preview' },
    { id: 'podcast', label: 'Podcast Studio 🎙️' },
    { id: 'papers', label: 'Top 10 Papers' },
    {
      id: 'sources',
      label: enabledSourceCount > 0 ? `Sources (${enabledSourceCount})` : 'Sources',
    },
    {
      id: 'queue',
      label: posts.length > 0 ? `Schedule Queue (${posts.length})` : 'Schedule Queue',
    },
    { id: 'workflow', label: 'Workflow Code' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] dark:bg-[#0B0F17] text-[#0F172A] dark:text-[#F1F5F9] transition-colors">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#131B2E]/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#workspace"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('workspace');
            }}
            className="font-serif text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Kizuki <span className="text-xs font-normal text-slate-500 font-sans">気づき</span>
          </a>

          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'text-slate-900'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {activeTab === item.id && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0A66C2]" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer border border-transparent hover:border-slate-200"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleRunWorkflow()}
              disabled={isRunning}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-[#0A66C2] hover:bg-[#004182] disabled:bg-slate-300 disabled:text-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isRunning ? 'Running…' : 'Run Research'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {activeTab === 'workspace' && (
          <>
            <WorkflowRunPanel
              timeframe={timeframe}
              focusPrompt={focusPrompt}
              tone={tone}
              isRunning={isRunning}
              error={runError}
              nodes={nodes}
              savedRuns={savedRuns}
              activeRunId={activeRun?.id || null}
              paperCount={activeRun?.papers.length}
              onChangeTimeframe={setTimeframe}
              onChangeFocusPrompt={setFocusPrompt}
              onChangeTone={setTone}
              onRun={() => void handleRunWorkflow()}
              onSelectSavedRun={(run) => setActiveRun(run)}
              onGoToPodcast={() => setActiveTab('podcast')}
            />

            {activeRun ? (
              <div
                ref={outputRef}
                id="output-section"
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start scroll-mt-20"
              >
                <div className="lg:col-span-8 min-w-0">
                  <LinkedInPreview
                    draft={activeRun.draft}
                    papers={activeRun.papers}
                    authorProfile={authorProfile}
                    topPaperUrl={activeRun.papers[0]?.url || ''}
                    onUpdateDraft={handleUpdateDraft}
                  />
                </div>
                <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-24">
                  <ApprovalSchedulePanel
                    runId={activeRun.id}
                    draft={activeRun.draft}
                    papers={activeRun.papers}
                    tone={activeRun.tone}
                    authStatus={authStatus}
                    authorProfile={authorProfile}
                    cancellation={activeRun.cancellation}
                    onUpdateAuthor={(patch) =>
                      setAuthorProfile((prev) => ({ ...prev, ...patch }))
                    }
                    onRefreshAuth={refreshAuth}
                    onPublished={handlePublished}
                    onRejected={handleRejected}
                    onRevised={handleRevised}
                  />
                </div>
              </div>
            ) : (
              <section className="grid grid-cols-1 md:grid-cols-4 gap-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                {[
                  {
                    step: '01',
                    title: 'Live Research Scouts',
                    body: 'Two parallel web-grounded agents search IEEE ComSoc, ACM SIGCOMM, USENIX Security, arXiv, Nature, and NeurIPS.',
                  },
                  {
                    step: '02',
                    title: 'Top 10 Curation',
                    body: 'Synthesizes breakthroughs across Networking, Cybersecurity, Machine Learning, and Quantum Computing with verified source links.',
                  },
                  {
                    step: '03',
                    title: 'Interactive Preview',
                    body: 'Inspect the exact LinkedIn feed card ("see more" fold) and full Pulse article reader on desktop or mobile before approving.',
                  },
                  {
                    step: '04',
                    title: 'Gated Scheduling',
                    body: 'Requires explicit human sign-off to publish immediately via LinkedIn OAuth or dispatch on your chosen schedule.',
                  },
                ].map((item) => (
                  <div key={item.step} className="space-y-2">
                    <span className="font-mono text-xs tabular-nums text-[#0A66C2] font-medium">
                      {item.step}
                    </span>
                    <h2 className="font-serif text-lg font-semibold text-slate-900">
                      {item.title}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
                  </div>
                ))}
              </section>
            )}
          </>
        )}

        {activeTab === 'podcast' && (
          <PodcastView
            activeRun={activeRun}
            onGoToRun={() => setActiveTab('workspace')}
          />
        )}

        {activeTab === 'papers' && (
          <TopPapersView
            papers={activeRun?.papers || []}
            sources={activeRun?.sources || []}
            onGoToRun={() => setActiveTab('workspace')}
          />
        )}

        {activeTab === 'sources' && (
          <SourcesView sources={sources} onRefresh={refreshSources} />
        )}

        {activeTab === 'queue' && (
          <ScheduleQueueView
            posts={posts}
            isLinkedInConnected={Boolean(authStatus?.connected)}
            onRefresh={refreshPosts}
            onGoToRun={() => setActiveTab('workspace')}
          />
        )}

        {activeTab === 'workflow' && <WorkflowCodeView />}

        {activeTab === 'settings' && (
          <SettingsView onSettingsSaved={() => void refreshAuth()} />
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B2E] mt-12 transition-colors">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>Kizuki (気づき) · Tech Research Curation &amp; LinkedIn Publishing Workflow</span>
          <button
            type="button"
            onClick={() => setActiveTab('workflow')}
            className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            Inspect upgraded ADK 2.0 Python &amp; JSON
          </button>
        </div>
      </footer>
    </div>
  );
}
