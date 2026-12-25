import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Loader2, RefreshCw, Send, XCircle } from 'lucide-react';
import type {
  AuthorProfile,
  CancellationFeedback,
  LinkedInAuthStatus,
  LinkedInDraft,
  PaperItem,
  ScheduleMode,
  ScheduledPost,
} from '../shared/types.ts';
import {
  formatReadableDateTime,
  getOptimalScheduleSlot,
  toLocalDateInput,
  toLocalTimeInput,
} from '../utils/formatting.ts';
import { LinkedInAccountBar } from './LinkedInAccountBar.tsx';
import { ManualCopyKit } from './ManualCopyKit.tsx';

interface ApprovalSchedulePanelProps {
  runId: string;
  draft: LinkedInDraft;
  papers: PaperItem[];
  tone: string;
  authStatus: LinkedInAuthStatus | null;
  authorProfile: AuthorProfile;
  cancellation?: CancellationFeedback;
  onUpdateAuthor: (patch: Partial<AuthorProfile>) => void;
  onRefreshAuth: () => Promise<void>;
  onPublished: (post: ScheduledPost) => void;
  onRejected: (cancellation: CancellationFeedback) => void;
  onRevised: (draft: LinkedInDraft) => void;
}

export function ApprovalSchedulePanel({
  runId,
  draft,
  papers,
  tone,
  authStatus,
  authorProfile,
  cancellation,
  onUpdateAuthor,
  onRefreshAuth,
  onPublished,
  onRejected,
  onRevised,
}: ApprovalSchedulePanelProps) {
  const optimalDate = useMemo(() => getOptimalScheduleSlot(), []);
  const [approvedChecked, setApprovedChecked] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('optimal');
  const [customDate, setCustomDate] = useState(() => toLocalDateInput(optimalDate));
  const [customTime, setCustomTime] = useState(() => toLocalTimeInput(optimalDate));
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [revising, setRevising] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ScheduledPost | null>(null);

  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const resolvedScheduleIso = useMemo(() => {
    if (scheduleMode === 'immediate') return new Date().toISOString();
    if (scheduleMode === 'optimal') return optimalDate.toISOString();
    const combined = new Date(`${customDate}T${customTime || '08:30'}:00`);
    return Number.isNaN(combined.getTime()) ? optimalDate.toISOString() : combined.toISOString();
  }, [scheduleMode, optimalDate, customDate, customTime]);

  const handleApprove = async () => {
    if (!approvedChecked) {
      setError('Confirm review approval above before publishing or scheduling.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/linkedin/publish', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approved: true,
          runId,
          scheduleMode,
          scheduledAtIso: resolvedScheduleIso,
          timezone: localTimezone,
          authorName: authorProfile.name,
          draft,
          topPaperUrl: papers[0]?.url || draft.sections[0]?.url,
        }),
      });
      const data = (await resp.json()) as { post?: ScheduledPost; error?: string };
      if (!resp.ok || !data.post) {
        throw new Error(data.error || 'Publishing request failed.');
      }
      setReceipt(data.post);
      onPublished(data.post);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule publication.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!feedback.trim()) {
      setError('Please describe what needs revision before holding publication.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/workflow/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runId,
          feedback: feedback.trim(),
          draft,
          papers,
        }),
      });
      const data = (await resp.json()) as { cancellation?: CancellationFeedback; error?: string };
      if (!resp.ok || !data.cancellation) {
        throw new Error(data.error || 'Could not log review feedback.');
      }
      setApprovedChecked(false);
      onRejected(data.cancellation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log rejection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevise = async (instructions: string) => {
    if (!instructions.trim()) {
      setError('Enter revision instructions first.');
      return;
    }
    setError(null);
    setRevising(true);
    try {
      const resp = await fetch('/api/workflow/revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runId,
          feedback: instructions.trim(),
          draft,
          papers,
          tone,
        }),
      });
      const data = (await resp.json()) as { draft?: LinkedInDraft; error?: string };
      if (!resp.ok || !data.draft) {
        throw new Error(data.error || 'Draft revision failed.');
      }
      setShowRejectBox(false);
      setReceipt(null);
      setApprovedChecked(false);
      onRevised(data.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revision request failed.');
    } finally {
      setRevising(false);
    }
  };

  return (
    <aside className="space-y-4">
      {/* Zero-API Quick Copy Kit */}
      <ManualCopyKit draft={draft} papers={papers} />

      {/* LinkedIn Account Connection */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="text-xs font-semibold text-slate-900 mb-3">LinkedIn Publishing Account</div>
        <LinkedInAccountBar
          authStatus={authStatus}
          authorProfile={authorProfile}
          onUpdateAuthor={onUpdateAuthor}
          onRefreshAuth={onRefreshAuth}
        />
      </div>

      {/* Approval Gate & Scheduling */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-900">Approval &amp; Scheduling Gate</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Nothing is posted or queued until you explicitly approve the preview.
          </p>
        </div>

        {/* Scheduling Options */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-700">Publishing schedule</div>

          <button
            type="button"
            onClick={() => setScheduleMode('optimal')}
            className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
              scheduleMode === 'optimal'
                ? 'bg-[#0A66C2]/5 border-[#0A66C2] text-slate-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Clock className="w-3.5 h-3.5 text-[#0A66C2]" />
                Optimal weekday slot
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {formatReadableDateTime(optimalDate.toISOString())} ({localTimezone})
            </p>
          </button>

          <button
            type="button"
            onClick={() => setScheduleMode('immediate')}
            className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
              scheduleMode === 'immediate'
                ? 'bg-[#0A66C2]/5 border-[#0A66C2] text-slate-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Send className="w-3.5 h-3.5 text-[#0A66C2]" />
              Publish immediately
            </span>
            <p className="text-[11px] text-slate-500 mt-1">
              {authStatus?.connected
                ? 'Dispatches live to LinkedIn right upon approval.'
                : 'Stages ready-to-copy post & API payload immediately.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setScheduleMode('custom')}
            className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
              scheduleMode === 'custom'
                ? 'bg-[#0A66C2]/5 border-[#0A66C2] text-slate-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Calendar className="w-3.5 h-3.5 text-[#0A66C2]" />
              Custom date &amp; time
            </span>
            <p className="text-[11px] text-slate-500 mt-1">Choose exact ISO-8601 dispatch slot.</p>
          </button>

          {scheduleMode === 'custom' && (
            <div className="pt-2 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="block text-[11px] font-medium text-slate-600 mb-1">Date</span>
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-medium text-slate-600 mb-1">Time</span>
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] tabular-nums"
                  />
                </label>
              </div>
              <p className="text-[11px] font-mono text-slate-500 truncate">
                UTC: {resolvedScheduleIso}
              </p>
            </div>
          )}
        </div>

        {/* Explicit Approval Checkbox */}
        <label className="flex items-start gap-2.5 pt-3 border-t border-slate-100 cursor-pointer">
          <input
            type="checkbox"
            checked={approvedChecked}
            onChange={(e) => {
              setApprovedChecked(e.target.checked);
              if (e.target.checked) setError(null);
            }}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
          />
          <span className="text-xs text-slate-700 leading-relaxed">
            I have reviewed the LinkedIn feed preview, full article copy, and source links, and
            approve {scheduleMode === 'immediate' ? 'publishing now' : 'scheduling this edition'}.
          </span>
        </label>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {error}
          </p>
        )}

        {/* Receipt Confirmation */}
        {receipt && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              {receipt.status === 'published'
                ? 'Published to LinkedIn'
                : receipt.status === 'scheduled'
                  ? 'Scheduled in Dispatch Queue'
                  : 'Approved & Ready for Export'}
            </div>
            <p className="text-xs text-emerald-800 leading-relaxed">
              {receipt.status === 'scheduled'
                ? `Queued for ${formatReadableDateTime(receipt.scheduledAtIso)}. View or manage in Schedule Queue.`
                : receipt.status === 'published'
                  ? 'Your LinkedIn post was submitted via API.'
                  : 'Connect LinkedIn OAuth to dispatch directly, or copy the post and article from Schedule Queue.'}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => void handleApprove()}
            disabled={!approvedChecked || submitting || revising}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0A66C2] hover:bg-[#004182] disabled:bg-slate-200 disabled:text-slate-500 rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing…
              </>
            ) : scheduleMode === 'immediate' ? (
              'Approve & Publish Now'
            ) : (
              'Approve & Schedule'
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRejectBox((v) => !v)}
            disabled={submitting || revising}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5 text-slate-500" />
            {showRejectBox ? 'Cancel Feedback' : 'Request Edits / Hold'}
          </button>
        </div>

        {/* Rejection / Revision Feedback Form */}
        {showRejectBox && (
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Review feedback or revision notes
              </span>
              <textarea
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="e.g., Shorten the opening hook, add more focus on BGP RPKI and NIST PQC timelines."
                className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleReject()}
                disabled={submitting || revising}
                className="px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md transition-colors cursor-pointer"
              >
                Hold &amp; Log
              </button>
              <button
                type="button"
                onClick={() => void handleRevise(feedback)}
                disabled={revising || submitting}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                {revising ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Revise Draft
              </button>
            </div>
          </div>
        )}

        {/* Cancellation Summary (from publish_cancelled_summary node) */}
        {cancellation && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-xs font-semibold text-amber-900">Publication held for edits</div>
            <p className="text-xs text-slate-600 leading-relaxed">{cancellation.summary}</p>
            {cancellation.recommendations.length > 0 && (
              <ul className="space-y-1 text-xs text-slate-700">
                {cancellation.recommendations.map((rec, i) => (
                  <li key={i} className="leading-snug">
                    {i + 1}. {rec}
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => void handleRevise(cancellation.reason)}
              disabled={revising}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A66C2] hover:underline cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${revising ? 'animate-spin' : ''}`} />
              Apply feedback &amp; regenerate draft
            </button>
          </div>
        )}

        <p className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
          Note: LinkedIn’s public API publishes companion posts with embedded article cards
          directly. For a native long-form Pulse page, use <span className="font-medium">Copy Article</span>{' '}
          inside Full Article view.
        </p>
      </div>
    </aside>
  );
}
