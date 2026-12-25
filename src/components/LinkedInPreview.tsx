import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  MessageSquare,
  Monitor,
  Pencil,
  Repeat2,
  Send,
  Smartphone,
  ThumbsUp,
} from 'lucide-react';
import {
  COVER_OPTIONS,
  type AuthorProfile,
  type LinkedInDraft,
} from '../shared/types.ts';
import {
  copyRichArticleToClipboard,
  copyTextReliable,
  formatFeedPostText,
  getHostname,
  safeHref,
} from '../utils/formatting.ts';
import { getDomainBadgeClass } from './TopPapersView.tsx';

interface LinkedInPreviewProps {
  draft: LinkedInDraft;
  authorProfile: AuthorProfile;
  topPaperUrl: string;
  onUpdateDraft: (updated: LinkedInDraft) => void;
}

export function LinkedInPreview({
  draft,
  authorProfile,
  topPaperUrl,
  onUpdateDraft,
}: LinkedInPreviewProps) {
  const [surface, setSurface] = useState<'feed' | 'article'>('feed');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [editing, setEditing] = useState(false);
  const [feedExpanded, setFeedExpanded] = useState(false);
  const [copiedPost, setCopiedPost] = useState(false);
  const [copiedArticle, setCopiedArticle] = useState(false);
  const [imageError, setImageError] = useState<Record<string, boolean>>({});

  const foldThreshold = viewport === 'mobile' ? 140 : 220;
  const shouldTruncate = draft.feedPost.length > foldThreshold && !feedExpanded;
  const visibleFeedText = shouldTruncate
    ? draft.feedPost.slice(0, foldThreshold).replace(/\s+\S*$/, '')
    : draft.feedPost;

  const formattedHashtags = draft.hashtags
    .map((h) => `#${h.replace(/^#+/, '').replace(/\s+/g, '')}`)
    .join(' ');

  const handleCopyPost = async () => {
    const text = formatFeedPostText(draft, { boldHook: true, includeHashtags: true });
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
          </div>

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

      {/* Preview Stage (LinkedIn Neutral Backdrop) */}
      <div className="bg-[#F3F2EF] border border-slate-200 rounded-xl p-4 sm:p-8 flex justify-center">
        <div
          className={`w-full transition-all duration-200 ${
            viewport === 'mobile' ? 'max-w-[390px]' : surface === 'feed' ? 'max-w-[580px]' : 'max-w-[740px]'
          }`}
        >
          {surface === 'feed' ? (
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
                {!shouldTruncate && !draft.feedPost.includes('#') && formattedHashtags && (
                  <div className="mt-3 text-[#0A66C2] font-medium">{formattedHashtags}</div>
                )}
                {feedExpanded && draft.feedPost.length > foldThreshold && (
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
                <span className="tabular-nums">10 curated papers</span>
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
                  {draft.openingEssay
                    .split(/\n{2,}/)
                    .map((para) => para.trim())
                    .filter(Boolean)
                    .map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                </div>

                {/* 10 Curated Paper Sections */}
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
                          <span>{sec.citationLine}</span>
                        </div>
                        <h3 className="font-serif text-xl font-semibold text-slate-900 leading-snug">
                          {sec.heading}
                        </h3>
                        <p className="text-[15px] text-slate-700 leading-[1.68] max-w-[65ch]">
                          {sec.summary}
                        </p>
                        {sec.takeaways.length > 0 && (
                          <ul className="space-y-1.5 pt-1 max-w-[65ch]">
                            {sec.takeaways.map((point, idx) => (
                              <li
                                key={idx}
                                className="text-sm text-slate-700 leading-relaxed pl-4 relative before:content-[''] before:absolute before:left-0 before:top-2.5 before:w-1.5 before:h-1.5 before:rounded-full before:bg-slate-400"
                              >
                                {point}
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
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A66C2] hover:underline"
                            >
                              Read original publication ({getHostname(href)})
                              <ExternalLink className="w-3 h-3" />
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
                    {draft.closingReflection}
                  </p>
                  <p className="text-[15px] font-medium text-slate-900 leading-relaxed">
                    {draft.discussionPrompt}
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
