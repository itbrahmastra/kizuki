import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ScheduledPost } from '../shared/types.ts';
import {
  copyRichArticleToClipboard,
  copyTextReliable,
  formatFeedPostText,
  formatFirstCommentSources,
  formatReadableDateTime,
  formatScheduleModeLabel,
  safeHref,
} from '../utils/formatting.ts';

interface ScheduleQueueViewProps {
  posts: ScheduledPost[];
  isLinkedInConnected: boolean;
  onRefresh: () => Promise<void>;
  onGoToRun: () => void;
}

const STATUS_LABELS: Record<ScheduledPost['status'], { label: string; className: string }> = {
  scheduled: { label: 'Scheduled', className: 'text-amber-800' },
  published: { label: 'Published', className: 'text-emerald-800' },
  ready_manual: { label: 'Ready to Export', className: 'text-[#0A66C2]' },
  failed: { label: 'Failed', className: 'text-red-700' },
  cancelled: { label: 'Cancelled', className: 'text-slate-500' },
};

export function ScheduleQueueView({
  posts,
  isLinkedInConnected,
  onRefresh,
  onGoToRun,
}: ScheduleQueueViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payloadPostId, setPayloadPostId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const filteredPosts = posts.filter(post => {
    if (statusFilter !== 'All' && post.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (post.draft?.articleHeadline?.toLowerCase().includes(q) || post.draft?.feedPost?.toLowerCase().includes(q));
    }
    return true;
  });

  const handlePublishNow = async (id: string) => {
    setBusyId(id);
    try {
      await fetch(`/api/posts/${encodeURIComponent(id)}/publish-now`, {
        method: 'POST',
        credentials: 'include',
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id: string) => {
    setBusyId(id);
    try {
      await fetch(`/api/posts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await fetch(`/api/posts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyText = async (id: string, text: string) => {
    const ok = await copyTextReliable(text);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleCopyArticle = async (id: string, draft: ScheduledPost['draft']) => {
    const result = await copyRichArticleToClipboard(draft);
    if (result !== 'failed') {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  if (posts.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-slate-900">
          Your publishing queue is empty
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Once you review and explicitly approve a LinkedIn edition, it will appear here with its
          schedule slot, API payload, or live publication receipt.
        </p>
        <button
          type="button"
          onClick={onGoToRun}
          className="px-4 py-2 text-sm font-medium text-white bg-[#0A66C2] hover:bg-[#004182] rounded-md transition-colors cursor-pointer"
        >
          Start Research Run
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
          Schedule Queue &amp; Receipts
        </h1>
        <p className="text-sm text-slate-600">
          Scheduled posts dispatch automatically when their timestamp arrives while your LinkedIn
          OAuth session is connected.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {posts.map((post) => {
          const statusMeta = STATUS_LABELS[post.status];
          const liveUrl = safeHref(post.linkedInPostUrl);
          const showPayload = payloadPostId === post.id;

          return (
            <article key={post.id} className="p-5 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-semibold ${statusMeta.className}`}>
                      {statusMeta.label}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600">
                      {formatScheduleModeLabel(post.scheduleMode)}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      {formatReadableDateTime(post.publishedAt || post.scheduledAtIso)}
                    </span>
                  </div>
                  <h2 className="font-serif text-lg font-semibold text-slate-900 leading-snug">
                    {post.draft.articleHeadline}
                  </h2>
                  <p className="text-xs text-slate-500 line-clamp-2 max-w-2xl">
                    {post.draft.feedPost}
                  </p>
                  {post.errorMessage && (
                    <p className="text-xs text-amber-800 pt-1">{post.errorMessage}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {liveUrl && (
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors whitespace-nowrap"
                    >
                      View on LinkedIn
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        `${post.id}_post`,
                        formatFeedPostText(post.draft, {
                          boldHook: false,
                          includeHashtags: true,
                          includeSources: true,
                        }),
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copiedId === `${post.id}_post` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy Feed Post
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyArticle(`${post.id}_art`, post.draft)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copiedId === `${post.id}_art` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy Rich Article
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        `${post.id}_comment`,
                        formatFirstCommentSources(post.draft, []),
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copiedId === `${post.id}_comment` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    1st Comment Links
                  </button>

                  <button
                    type="button"
                    onClick={() => setPayloadPostId(showPayload ? null : post.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    API Payload
                  </button>

                  {(post.status === 'scheduled' ||
                    post.status === 'ready_manual' ||
                    post.status === 'failed') && (
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => void handlePublishNow(post.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0A66C2] hover:bg-[#004182] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      title={
                        isLinkedInConnected
                          ? 'Dispatch live via LinkedIn API'
                          : 'Connect LinkedIn OAuth to publish live'
                      }
                    >
                      <Send className="w-3 h-3" />
                      Publish Now
                    </button>
                  )}

                  {post.status === 'scheduled' && (
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => void handleCancel(post.id)}
                      className="p-1.5 text-slate-500 hover:text-amber-700 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                      aria-label="Cancel schedule"
                      title="Cancel schedule"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyId === post.id}
                    onClick={() => void handleDelete(post.id)}
                    className="p-1.5 text-slate-400 hover:text-red-700 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Delete item"
                    title="Delete item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showPayload && (
                <div className="pt-2">
                  <pre className="bg-[#0F172A] text-slate-100 text-[11px] font-mono p-4 rounded-lg overflow-x-auto max-h-[280px] overflow-y-auto">
                    <code>{JSON.stringify(post.apiPayload, null, 2)}</code>
                  </pre>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
