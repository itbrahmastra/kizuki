import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  ListChecks,
  FileText,
} from 'lucide-react';
import type { LinkedInDraft, PaperItem } from '../shared/types.ts';
import {
  copyRichArticleToClipboard,
  copyTextReliable,
  downloadCoverImage,
  downloadTextFile,
  formatArticleMarkdown,
  formatFeedPostText,
  formatFirstCommentSources,
} from '../utils/formatting.ts';

interface ManualCopyKitProps {
  draft: LinkedInDraft;
  papers: PaperItem[];
}

export function ManualCopyKit({ draft, papers }: ManualCopyKitProps) {
  const [boldHook, setBoldHook] = useState(false);
  const [statusKey, setStatusKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const flash = (key: string, message: string) => {
    setStatusKey(key);
    setStatusMessage(message);
    window.setTimeout(() => {
      setStatusKey((curr) => (curr === key ? null : curr));
      setStatusMessage((curr) => (curr === message ? null : curr));
    }, 2200);
  };

  const handleCopyPost = async () => {
    const text = formatFeedPostText(draft, {
      boldHook,
      includeHashtags: true,
      includeSources: true,
      papers,
    });
    const ok = await copyTextReliable(text);
    flash('post', ok ? 'Feed post copied. Paste directly into LinkedIn.' : 'Copy blocked by browser.');
  };

  const handleCopyRichArticle = async () => {
    const result = await copyRichArticleToClipboard(draft);
    if (result === 'rich') {
      flash('article', 'Rich-formatted article copied with headings, bullets & links.');
    } else if (result === 'plain') {
      flash('article', 'Plain-text article copied (browser limited rich HTML paste).');
    } else {
      flash('article', 'Copy blocked. Try Download .md below.');
    }
  };

  const handleCopyFirstComment = async () => {
    const text = formatFirstCommentSources(draft, papers);
    const ok = await copyTextReliable(text);
    flash('comment', ok ? 'All source links copied for your 1st comment.' : 'Copy blocked by browser.');
  };

  const handleDownloadCover = async () => {
    const ok = await downloadCoverImage(draft.coverImageUrl, 'kizuki-cover.jpg');
    flash('cover', ok ? 'Cover image downloaded.' : 'Could not download cover image.');
  };

  const handleDownloadMarkdown = () => {
    downloadTextFile('kizuki-article.md', formatArticleMarkdown(draft), 'text/markdown');
    flash('md', 'Saved article Markdown file.');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-slate-900">Quick Copy for LinkedIn</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          No API key needed. Copy each piece in order and paste directly into LinkedIn.
        </p>
      </div>

      {/* Optional Bold Hook toggle */}
      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
        <input
          type="checkbox"
          checked={boldHook}
          onChange={(e) => setBoldHook(e.target.checked)}
          className="h-3.5 w-3.5 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
        />
        <span>Bold opening hook for feed post</span>
      </label>

      <div className="space-y-2">
        {/* 1. Feed Post */}
        <button
          type="button"
          onClick={() => void handleCopyPost()}
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0 truncate">
            {statusKey === 'post' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#0A66C2] shrink-0" />
            )}
            <span className="truncate">1. Copy Feed Post</span>
          </span>
          <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
            {draft.feedPost.length} chars
          </span>
        </button>

        {/* 2. Rich Article */}
        <button
          type="button"
          onClick={() => void handleCopyRichArticle()}
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0 truncate">
            {statusKey === 'article' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-[#0A66C2] shrink-0" />
            )}
            <span className="truncate">2. Copy Rich Article (HTML)</span>
          </span>
          <span className="text-[11px] text-slate-500 shrink-0">Headings &amp; links</span>
        </button>

        {/* 3. Cover Image */}
        <button
          type="button"
          onClick={() => void handleDownloadCover()}
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0 truncate">
            {statusKey === 'cover' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5 text-[#0A66C2] shrink-0" />
            )}
            <span className="truncate">3. Download Cover Image</span>
          </span>
          <span className="text-[11px] text-slate-500 shrink-0">16:9 JPG</span>
        </button>

        {/* 4. First Comment Links */}
        <button
          type="button"
          onClick={() => void handleCopyFirstComment()}
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0 truncate">
            {statusKey === 'comment' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            ) : (
              <ListChecks className="w-3.5 h-3.5 text-[#0A66C2] shrink-0" />
            )}
            <span className="truncate">4. Copy Links for 1st Comment</span>
          </span>
          <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
            {papers.length || draft.sections.length} URLs
          </span>
        </button>
      </div>

      {statusMessage && (
        <p role="status" className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1.5">
          {statusMessage}
        </p>
      )}

      {/* Quick Launch Links */}
      <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
        <a
          href="https://www.linkedin.com/feed/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-white bg-[#0A66C2] hover:bg-[#004182] rounded-md transition-colors whitespace-nowrap"
        >
          Open Feed
          <ExternalLink className="w-3 h-3" />
        </a>
        <a
          href="https://www.linkedin.com/article/new/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
        >
          New Article
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <button
        type="button"
        onClick={handleDownloadMarkdown}
        className="w-full inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
      >
        <Download className="w-3 h-3" />
        Download Article as Markdown (.md)
      </button>
    </div>
  );
}
