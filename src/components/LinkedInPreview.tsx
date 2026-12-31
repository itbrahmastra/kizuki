import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  ListChecks,
  MessageSquare,
  Monitor,
  Pencil,
  Repeat2,
  Send,
  Smartphone,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import {
  COVER_OPTIONS,
  type AuthorProfile,
  type LinkedInDraft,
  type PaperItem,
} from '../shared/types.ts';
import {
  copyRichArticleToClipboard,
  copyTextReliable,
  formatFeedPostText,
  formatFirstCommentSources,
  formatPaperSpotlightPost,
  getHostname,
  safeHref,
} from '../utils/formatting.ts';
import { stripEmDashes } from '../shared/dateWindow.ts';
import { getDomainBadgeClass } from './TopPapersView.tsx';

interface LinkedInPreviewProps {
  draft: LinkedInDraft;
  papers?: PaperItem[];
  authorProfile: AuthorProfile;
  topPaperUrl: string;
  onUpdateDraft: (updated: LinkedInDraft) => void;
}

export function LinkedInPreview({
  draft,
  papers = [],
  authorProfile,
  topPaperUrl,
  onUpdateDraft,
}: LinkedInPreviewProps) {
  const [surface, setSurface] = useState<'feed' | 'article' | 'posts_list'>('feed');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [editing, setEditing] = useState(false);
  const [feedExpanded, setFeedExpanded] = useState(false);
  const [copiedPost, setCopiedPost] = useState(false);
  const [copiedArticle, setCopiedArticle] = useState(false);
  const [copiedSpotlightRank, setCopiedSpotlightRank] = useState<number | null>(null);
  const [copiedFirstComment, setCopiedFirstComment] = useState(false);
  const [previewModeByRank, setPreviewModeByRank] = useState<Record<number, 'card' | 'text'>>({});
  const [imageError, setImageError] = useState<Record<string, boolean>>({});

  const fullFormattedFeedPost = formatFeedPostText(draft, {
    boldHook: true,
    includeHashtags: true,
    includeSources: true,
    papers,
  });
  const foldThreshold = viewport === 'mobile' ? 140 : 220;
  const shouldTruncate = fullFormattedFeedPost.length > foldThreshold && !feedExpanded;
  const visibleFeedText = shouldTruncate
    ? fullFormattedFeedPost.slice(0, foldThreshold).replace(/\s+\S*$/, '')
    : fullFormattedFeedPost;

  const formattedHashtags = draft.hashtags
    .map((h) => `#${h.replace(/^#+/, '').replace(/\s+/g, '')}`)
    .join(' ');

  const renderLinkedText = (text: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex);

    return parts.map((part, idx) => {
      if (part.match(urlRegex)) {
        return (
          <a
            key={idx}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0A66C2] hover:underline font-normal break-all"
          >
            {part}
          </a>
        );
      }
      return part;
    });
  };

  const handleCopyPost = async () => {
    const text = formatFeedPostText(draft, {
      boldHook: true,
      includeHashtags: true,
      includeSources: true,
      papers,
    });
    const ok = await copyTextReliable(text);
    if (ok) {
      setCopiedPost(true);
      window.setTimeout(() => setCopiedPost(false), 1800);
    }
  };

  const handleCopyArticle = async () => {
    const result = await copyRichArticleToClipboard(draft);
    if (result !== 'failed') {
      setCopiedArticle(true);
      window.setTimeout(() => setCopiedArticle(false), 1800);
    }
  };

  const handleCopySpotlight = async (paper: PaperItem) => {
    const section = draft.sections.find((s) => s.rank === paper.rank);
    const text = formatPaperSpotlightPost(paper, section);
    const ok = await copyTextReliable(text);
    if (ok) {
      setCopiedSpotlightRank(paper.rank);
      window.setTimeout(() => setCopiedSpotlightRank(null), 1800);
    }
  };

  const handleCopyFirstCommentSources = async () => {
    const text = formatFirstCommentSources(draft, papers);
    const ok = await copyTextReliable(text);
    if (ok) {
      setCopiedFirstComment(true);
      window.setTimeout(() => setCopiedFirstComment(false), 1800);
    }
  };

  const renderCover = (className: string) => {
    const src = draft.coverImageUrl;
    if (!src || imageError[src]) {
      return (
        <div
          className={`${className} bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0A66C2] flex items-end p-6`}
        >
          <span className="font-serif text-white/90 text-xl font-medium max-w-md leading-snug">
            {draft.articleHeadline}
          </span>
        </div>
      );
    }
    return (
      <img
        src={src}
        alt={draft.articleHeadline}
        referrerPolicy="no-referrer"
        onError={() => setImageError((prev) => ({ ...prev, [src]: true }))}
        className={`${className} object-cover bg-slate-900`}
      />
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSurface('feed')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                surface === 'feed'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Feed Post
            </button>
            <button
              type="button"
              onClick={() => setSurface('article')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                surface === 'article'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full Article
            </button>
            <button
              type="button"
              onClick={() => setSurface('posts_list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                surface === 'posts_list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5 text-[#0A66C2]" />
              <span>All Posts List ({papers.length > 0 ? papers.length + 1 : 1})</span>
            </button>
          </div>

          {surface !== 'posts_list' && (
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                aria-label="Desktop preview"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  viewport === 'desktop'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                aria-label="Mobile preview"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  viewport === 'mobile'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Mobile
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
              editing
                ? 'bg-[#0A66C2]/10 border-[#0A66C2]/40 text-[#0A66C2]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            {editing ? 'Done Editing' : 'Edit Copy'}
          </button>

          <button
            type="button"
            onClick={() => void (surface === 'feed' ? handleCopyPost() : handleCopyArticle())}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            {(surface === 'feed' ? copiedPost : copiedArticle) ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {surface === 'feed'
              ? copiedPost
                ? 'Post Copied'
                : 'Copy Post'
              : copiedArticle
                ? 'Rich Article Copied'
                : 'Copy Rich Article'}
          </button>
        </div>
      </div>

      {/* Inline Editor */}
      {editing && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Edit draft before approval</h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {draft.feedPost.length} / 3,000 feed chars
            </span>
          </div>

          <div className="space-y-3">
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1">
                Companion feed post commentary
              </span>
              <textarea
                rows={7}
                value={draft.feedPost}
                onChange={(e) => onUpdateDraft({ ...draft, feedPost: e.target.value })}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] leading-relaxed"
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 mb-1">
                  Article headline
                </span>
                <input
                  type="text"
                  value={draft.articleHeadline}
                  onChange={(e) => onUpdateDraft({ ...draft, articleHeadline: e.target.value })}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 mb-1">
                  Hashtags (comma-separated)
                </span>
                <input
                  type="text"
                  value={draft.hashtags.join(', ')}
                  onChange={(e) =>
                    onUpdateDraft({
                      ...draft,
                      hashtags: e.target.value
                        .split(',')
                        .map((s) => s.replace(/^#+/, '').trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
                />
              </label>
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1">
                Article subtitle / deck
              </span>
              <input
                type="text"
                value={draft.articleSubtitle}
                onChange={(e) => onUpdateDraft({ ...draft, articleSubtitle: e.target.value })}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              />
            </label>

            <div>
              <span className="block text-xs font-medium text-slate-600 mb-2">Cover artwork</span>
              <div className="grid grid-cols-3 gap-2.5">
                {COVER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateDraft({ ...draft, coverImageUrl: opt.url })}
                    className={`group text-left rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                      draft.coverImageUrl === opt.url
                        ? 'border-[#0A66C2] ring-2 ring-[#0A66C2]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={opt.url}
                      alt={opt.label}
                      className="w-full aspect-video object-cover bg-slate-100"
                    />
                    <span className="block px-2 py-1.5 text-[11px] font-medium text-slate-700 truncate">
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview Stage */}
      <div
        className={`rounded-xl flex justify-center transition-all ${
          surface === 'posts_list'
            ? 'bg-transparent border-0 p-0'
            : 'bg-[#F3F2EF] border border-slate-200 p-4 sm:p-8'
        }`}
      >
        <div
          className={`w-full transition-all duration-200 ${
            surface === 'posts_list'
              ? 'max-w-none'
              : viewport === 'mobile'
                ? 'max-w-[390px]'
                : surface === 'feed'
                  ? 'max-w-[580px]'
                  : 'max-w-[740px]'
          }`}
        >
          {surface === 'posts_list' ? (
            /* ---------- All Generated Posts Stream ---------- */
            <div className="space-y-6 w-full">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5 shadow-xs">
                <div className="flex items-center gap-2 text-[#0A66C2]">
                  <Sparkles className="w-4 h-4" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Generated Publications ({(papers.length || 0) + 1} Posts Ready to Copy)
                  </h3>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Click &ldquo;Copy Post&rdquo; on any post below to copy formatted text with citations and hashtags. Paste directly into LinkedIn, X/Twitter, or internal technical newsletters.
                </p>
              </div>

              {/* Master Executive Roundup Post */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 text-xs font-semibold bg-[#0A66C2]/10 text-[#0A66C2] rounded-full">
                        Post 1 · Master Roundup Post
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500 font-mono">
                        {draft.feedPost.length} / 3,000 chars
                      </span>
                    </div>
                    <h4 className="font-serif text-base font-semibold text-slate-900">
                      {draft.articleHeadline}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setPreviewModeByRank((prev) => ({ ...prev, [0]: 'card' }))}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                          (previewModeByRank[0] ?? 'card') === 'card'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Monitor className="w-3 h-3" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewModeByRank((prev) => ({ ...prev, [0]: 'text' }))}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                          previewModeByRank[0] === 'text'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Text</span>
                      </button>
                    </div>

                    {draft.coverImageUrl && (
                      <a
                        href={draft.coverImageUrl}
                        download="kizuki-cover-image.jpg"
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Download cover image to attach to your LinkedIn post"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
                        <span>Save Image</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyPost()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A66C2] hover:bg-[#004182] rounded-md transition-colors cursor-pointer shadow-xs"
                    >
                      {copiedPost ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPost ? 'Copied!' : 'Copy Post'}</span>
                    </button>
                  </div>
                </div>

                {(previewModeByRank[0] ?? 'card') === 'card' ? (
                  <article className="bg-white rounded-lg border border-[#E0DFDC] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    <div className="px-4 pt-3.5 pb-2.5 flex items-start gap-3">
                      <img
                        src={authorProfile.avatarUrl}
                        alt={authorProfile.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover bg-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#191919] truncate">{authorProfile.name}</span>
                          <span className="text-[11px] text-[#666666] shrink-0">· 1st</span>
                        </div>
                        <p className="text-[11px] text-[#666666] truncate leading-tight">{authorProfile.headline}</p>
                        <div className="flex items-center gap-1 text-[11px] text-[#666666] mt-0.5">
                          <span>{authorProfile.followersLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>Just now</span>
                          <span aria-hidden="true">·</span>
                          <Globe className="w-3 h-3" aria-hidden="true" />
                        </div>
                      </div>
                    </div>
                    <div className="px-4 pb-3 text-xs sm:text-[13px] text-[#191919] leading-relaxed whitespace-pre-wrap break-words font-sans">
                      {renderLinkedText(fullFormattedFeedPost)}
                    </div>

                    {/* Rich Cover Image Attachment */}
                    {draft.coverImageUrl && (
                      <div className="border-t border-[#E0DFDC] bg-slate-100 overflow-hidden">
                        <img
                          src={draft.coverImageUrl}
                          alt={draft.articleHeadline}
                          className="w-full aspect-[1.91/1] object-cover"
                        />
                      </div>
                    )}

                    {topPaperUrl && (
                      <a
                        href={safeHref(topPaperUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block border-t border-[#E0DFDC] bg-[#F9FAFB] hover:bg-slate-100 transition-colors p-3"
                      >
                        <div className="space-y-0.5">
                          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{getHostname(topPaperUrl)}</span>
                          <h5 className="text-xs font-semibold text-slate-900 line-clamp-1">{draft.articleHeadline}</h5>
                          <div className="text-[11px] text-[#0A66C2] font-medium flex items-center gap-1">
                            <span>Read featured research briefing</span>
                            <ExternalLink className="w-3 h-3" />
                          </div>
                        </div>
                      </a>
                    )}
                    <div className="px-4 py-1.5 border-t border-[#E0DFDC] flex items-center justify-between text-[11px] text-[#666666]">
                      <div className="flex items-center gap-1">
                        <span className="inline-flex -space-x-1">
                          <span className="w-3.5 h-3.5 rounded-full bg-[#0A66C2] flex items-center justify-center text-[8px] text-white">👍</span>
                          <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 flex items-center justify-center text-[8px] text-white">💡</span>
                        </span>
                        <span className="ml-1 text-[10px]">64</span>
                      </div>
                      <span className="text-[10px]">14 comments</span>
                    </div>
                    <div className="px-2 py-0.5 border-t border-[#E0DFDC] grid grid-cols-4 gap-1 text-[#666666]">
                      <div className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium hover:bg-slate-100 rounded">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Like</span>
                      </div>
                      <div className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium hover:bg-slate-100 rounded">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Comment</span>
                      </div>
                      <div className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium hover:bg-slate-100 rounded">
                        <Repeat2 className="w-3.5 h-3.5" />
                        <span>Repost</span>
                      </div>
                      <div className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium hover:bg-slate-100 rounded">
                        <Send className="w-3.5 h-3.5" />
                        <span>Send</span>
                      </div>
                    </div>
                  </article>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs text-slate-800 font-mono whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                    {fullFormattedFeedPost}
                  </div>
                )}
              </div>

              {/* Individual Paper Spotlight Posts */}
              {papers.map((paper) => {
                const section = draft.sections.find((s) => s.rank === paper.rank);
                const spotlightText = formatPaperSpotlightPost(paper, section);
                const isCopied = copiedSpotlightRank === paper.rank;
                const safe = safeHref(paper.url);
                const mode = previewModeByRank[paper.rank] ?? 'card';

                return (
                  <div key={paper.rank} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-slate-500">
                            Post {paper.rank + 1}
                          </span>
                          <span className={`px-2 py-0.5 text-[11px] font-medium border rounded-full ${getDomainBadgeClass(paper.domain)}`}>
                            {paper.domain}
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs text-slate-500 truncate max-w-sm">{paper.venue}</span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs text-slate-500 font-mono">{spotlightText.length} chars</span>
                        </div>
                        <h4 className="font-serif text-base font-semibold text-slate-900 leading-snug">
                          {paper.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setPreviewModeByRank((prev) => ({ ...prev, [paper.rank]: 'card' }))}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                              mode === 'card'
                                ? 'bg-white text-slate-900 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <Monitor className="w-3 h-3" />
                            <span>Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewModeByRank((prev) => ({ ...prev, [paper.rank]: 'text' }))}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                              mode === 'text'
                                ? 'bg-white text-slate-900 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Text</span>
                          </button>
                        </div>

                        {safe && (
                          <a
                            href={safe}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-md transition-colors"
                          >
                            <span>Paper</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleCopySpotlight(paper)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors cursor-pointer"
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#0A66C2]" />}
                          <span>{isCopied ? 'Copied Post!' : 'Copy Post'}</span>
                        </button>
                      </div>
                    </div>

                    {mode === 'card' ? (
                      <article className="bg-white rounded-lg border border-[#E0DFDC] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                        <div className="px-4 pt-3.5 pb-2.5 flex items-start gap-3">
                          <img
                            src={authorProfile.avatarUrl}
                            alt={authorProfile.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover bg-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-[#191919] truncate">{authorProfile.name}</span>
                              <span className="text-[11px] text-[#666666] shrink-0">· 1st</span>
                            </div>
                            <p className="text-[11px] text-[#666666] truncate leading-tight">{authorProfile.headline}</p>
                            <div className="flex items-center gap-1 text-[11px] text-[#666666] mt-0.5">
                              <span>{authorProfile.followersLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>Just now</span>
                              <span aria-hidden="true">·</span>
                              <Globe className="w-3 h-3" aria-hidden="true" />
                            </div>
                          </div>
                        </div>
                        <div className="px-4 pb-3 text-xs sm:text-[13px] text-[#191919] leading-relaxed whitespace-pre-wrap break-words font-sans">
                          {spotlightText}
                        </div>
                        {safe && (
                          <a
                            href={safe}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block border-t border-[#E0DFDC] bg-[#F9FAFB] hover:bg-slate-100 transition-colors p-3"
                          >
                            <div className="space-y-0.5">
                              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{getHostname(safe)}</span>
                              <h5 className="text-xs font-semibold text-slate-900 line-clamp-1">{paper.title}</h5>
                              <div className="text-[11px] text-[#0A66C2] font-medium flex items-center gap-1">
                                <span>Read original publication</span>
                                <ExternalLink className="w-3 h-3" />
                              </div>
                            </div>
                          </a>
                        )}
                        <div className="px-4 py-1.5 border-t border-[#E0DFDC] flex items-center justify-between text-[11px] text-[#666666]">
                          <div className="flex items-center gap-1">
                            <span className="inline-flex -space-x-1">
                              <span className="w-3.5 h-3.5 rounded-full bg-[#0A66C2] flex items-center justify-center text-[8px] text-white">👍</span>
                              <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 flex items-center justify-center text-[8px] text-white">💡</span>
                            </span>
                            <span className="ml-1 text-[10px]">48</span>
                          </div>
                          <span className="text-[10px]">9 comments</span>
                        </div>
                        <div className="px-2 py-0.5 border-t border-[#E0DFDC] grid grid-cols-4 gap-1 text-[#666666]">
                          <div className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium hover:bg-slate-100 rounded">
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>Like</span>
                          </div>
                          <div className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium hover:bg-slate-100 rounded">
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Comment</span>
                          </div>
                          <div className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium hover:bg-slate-100 rounded">
                            <Repeat2 className="w-3.5 h-3.5" />
                            <span>Repost</span>
                          </div>
                          <div className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium hover:bg-slate-100 rounded">
                            <Send className="w-3.5 h-3.5" />
                            <span>Send</span>
                          </div>
                        </div>
                      </article>
                    ) : (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs text-slate-800 font-mono whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
                        {spotlightText}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* First Comment Source Links */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">
                      LinkedIn 1st Comment Source Pack
                    </h4>
                    <p className="text-xs text-slate-500">
                      Formatted list of all {papers.length || draft.sections.length} verified original article links to paste as your first comment on LinkedIn.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyFirstCommentSources()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    {copiedFirstComment ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#0A66C2]" />}
                    <span>{copiedFirstComment ? 'Copied Links!' : 'Copy 1st Comment'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : surface === 'feed' ? (
            /* ---------- LinkedIn Feed Card Simulation ---------- */
            <article className="bg-white rounded-lg border border-[#E0DFDC] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              {/* Author Header */}
              <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <img
                    src={authorProfile.avatarUrl}
                    alt={authorProfile.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover bg-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-[#191919] truncate">
                        {authorProfile.name}
                      </span>
                      <span className="text-xs text-[#666666] shrink-0">· 1st</span>
                    </div>
                    <p className="text-xs text-[#666666] truncate leading-snug">
                      {authorProfile.headline}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-[#666666] mt-0.5">
                      <span>{authorProfile.followersLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>Just now</span>
                      <span aria-hidden="true">·</span>
                      <Globe className="w-3 h-3" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Post Commentary with "…see more" fold simulation */}
              <div className="px-4 pb-3 text-[14px] text-[#191919] leading-[1.48] whitespace-pre-wrap break-words">
                {visibleFeedText}
                {shouldTruncate && (
                  <>
                    {'… '}
                    <button
                      type="button"
                      onClick={() => setFeedExpanded(true)}
                      className="text-[#666666] hover:text-[#0A66C2] font-medium cursor-pointer"
                    >
                      see more
                    </button>
                  </>
                )}
                {!shouldTruncate && !fullFormattedFeedPost.includes('#') && formattedHashtags && (
                  <div className="mt-3 text-[#0A66C2] font-medium">{formattedHashtags}</div>
                )}
                {feedExpanded && fullFormattedFeedPost.length > foldThreshold && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setFeedExpanded(false)}
                      className="text-xs text-[#666666] hover:text-[#0A66C2] font-medium cursor-pointer"
                    >
                      Show fold preview
                    </button>
                  </div>
                )}
              </div>

              {/* Embedded Article Card */}
              <button
                type="button"
                onClick={() => setSurface('article')}
                className="w-full text-left block border-t border-b border-[#E0DFDC] bg-[#F8FAFD] hover:bg-[#F2F6FA] transition-colors cursor-pointer"
              >
                {renderCover('w-full aspect-[16/9]')}
                <div className="px-4 py-3 space-y-1">
                  <div className="text-sm font-semibold text-[#191919] leading-snug">
                    {draft.articleHeadline}
                  </div>
                  <div className="text-xs text-[#666666] truncate">
                    {getHostname(topPaperUrl)} · {draft.readTimeMinutes} min read · Open full article preview
                  </div>
                </div>
              </button>

              {/* Reaction summary row */}
              <div className="px-4 py-2 flex items-center justify-between text-xs text-[#666666] border-b border-[#EFECE6]">
                <span>Preview layout · interactions disabled</span>
                <span className="tabular-nums">{papers.length || draft.sections.length} curated papers</span>
              </div>

              {/* Action bar */}
              <div className="px-2 py-1 grid grid-cols-4 gap-1">
                {[
                  { label: 'Like', icon: ThumbsUp },
                  { label: 'Comment', icon: MessageSquare },
                  { label: 'Repost', icon: Repeat2 },
                  { label: 'Send', icon: Send },
                ].map(({ label, icon: Icon }) => (
                  <div
                    key={label}
                    className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-[#666666] select-none"
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span className={viewport === 'mobile' ? 'sr-only' : ''}>{label}</span>
                  </div>
                ))}
              </div>
            </article>
          ) : (
            /* ---------- LinkedIn Pulse Long-Form Article Reader ---------- */
            <article className="bg-white rounded-lg border border-[#E0DFDC] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              {renderCover('w-full aspect-[16/9]')}

              <div className={`${viewport === 'mobile' ? 'px-5 py-6' : 'px-10 py-10'} space-y-8`}>
                {/* Headline & Byline */}
                <header className="space-y-4 border-b border-slate-200 pb-6">
                  <div className="text-xs text-[#0A66C2] font-medium">
                    Kizuki Research Digest · {draft.readTimeMinutes} min read
                  </div>
                  <h2
                    className={`font-serif font-semibold text-slate-900 leading-[1.15] ${
                      viewport === 'mobile' ? 'text-2xl' : 'text-3xl sm:text-4xl'
                    }`}
                  >
                    {draft.articleHeadline}
                  </h2>
                  <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                    {draft.articleSubtitle}
                  </p>

                  <div className="pt-2 flex items-center gap-3">
                    <img
                      src={authorProfile.avatarUrl}
                      alt={authorProfile.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover bg-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {authorProfile.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {authorProfile.headline} ·{' '}
                        {new Date().toLocaleDateString(undefined, {
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </div>
                    </div>
                  </div>
                </header>

                {/* Opening Essay */}
                <div className="editorial-prose max-w-[65ch] text-[16px] text-slate-800 leading-[1.72]">
                  {stripEmDashes(draft.openingEssay)
                    .split(/\n{2,}/)
                    .map((para) => para.trim())
                    .filter(Boolean)
                    .map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                </div>

                {/* Curated Paper Sections */}
                <div className="divide-y divide-slate-200">
                  {draft.sections.map((sec) => {
                    const href = safeHref(sec.url);
                    return (
                      <section key={sec.rank} className="py-7 space-y-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono tabular-nums font-medium text-[#0A66C2]">
                            {String(sec.rank).padStart(2, '0')}
                          </span>
                          <span className={`px-2 py-0.5 text-[11px] font-medium border rounded-full ${getDomainBadgeClass(sec.domain)}`}>
                            {sec.domain}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{stripEmDashes(sec.citationLine)}</span>
                        </div>
                        <h3 className="font-serif text-xl font-semibold text-slate-900 leading-snug">
                          {stripEmDashes(sec.heading)}
                        </h3>
                        <p className="text-[15px] text-slate-700 leading-[1.68] max-w-[65ch]">
                          {stripEmDashes(sec.summary)}
                        </p>
                        {sec.takeaways.length > 0 && (
                          <ul className="space-y-1.5 pt-1 max-w-[65ch]">
                            {sec.takeaways.map((point, idx) => (
                              <li
                                key={idx}
                                className="text-sm text-slate-700 leading-relaxed pl-4 relative before:content-[''] before:absolute before:left-0 before:top-2.5 before:w-1.5 before:h-1.5 before:rounded-full before:bg-slate-400"
                              >
                                {stripEmDashes(point)}
                              </li>
                            ))}
                          </ul>
                        )}
                        {href && (
                          <div className="pt-1">
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A66C2] hover:underline break-all"
                            >
                              {href}
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>

                {/* Closing */}
                <footer className="pt-6 border-t border-slate-200 space-y-4 max-w-[65ch]">
                  <p className="text-[15px] text-slate-800 leading-[1.72]">
                    {stripEmDashes(draft.closingReflection)}
                  </p>
                  <p className="text-[15px] font-medium text-slate-900 leading-relaxed">
                    {stripEmDashes(draft.discussionPrompt)}
                  </p>
                  <div className="text-sm text-[#0A66C2] font-medium pt-1">
                    {formattedHashtags}
                  </div>
                </footer>
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
