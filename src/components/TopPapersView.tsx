import { useMemo, useState } from 'react';
import { ExternalLink, ChevronDown, ChevronUp, Search, Copy, Check } from 'lucide-react';
import type { DomainKey, PaperItem, ScoutSource } from '../shared/types.ts';
import { copyTextReliable, formatPaperSpotlightPost, getHostname, safeHref } from '../utils/formatting.ts';

interface TopPapersViewProps {
  papers: PaperItem[];
  sources: ScoutSource[];
  onGoToRun: () => void;
}

const DOMAIN_FILTERS: Array<'All' | DomainKey> = [
  'All',
  'Networking',
  'Cybersecurity',
  'Hacks & Vulnerabilities',
  'Data Breaches',
  'Machine Learning',
  'AI & LLM',
  'Quantum Computing',
  'Medical & Healthcare AI',
  'Robotics & Autonomous Systems',
  'Privacy & Digital Rights',
  'Distributed Systems & IT',
];

export function getDomainBadgeClass(domain: DomainKey | string): string {
  switch (domain) {
    case 'Networking':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'Cybersecurity':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Hacks & Vulnerabilities':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'Data Breaches':
      return 'bg-red-50 text-red-800 border-red-200';
    case 'Machine Learning':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'AI & LLM':
      return 'bg-purple-50 text-purple-800 border-purple-200';
    case 'Quantum Computing':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'Medical & Healthcare AI':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'Robotics & Autonomous Systems':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'Privacy & Digital Rights':
      return 'bg-cyan-50 text-cyan-800 border-cyan-200';
    case 'Distributed Systems & IT':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function TopPapersView({ papers, sources, onGoToRun }: TopPapersViewProps) {
  const [filter, setFilter] = useState<'All' | DomainKey>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRank, setExpandedRank] = useState<number | null>(1);
  const [copiedRank, setCopiedRank] = useState<number | null>(null);

  const handleCopyPost = async (paper: PaperItem) => {
    const text = formatPaperSpotlightPost(paper);
    const ok = await copyTextReliable(text);
    if (ok) {
      setCopiedRank(paper.rank);
      window.setTimeout(() => setCopiedRank(null), 2000);
    }
  };

  const filtered = useMemo(() => {
    let result = filter === 'All' ? papers : papers.filter((p) => p.domain === filter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.authors.toLowerCase().includes(q) ||
          p.venue.toLowerCase().includes(q) ||
          p.breakthrough.toLowerCase().includes(q)
      );
    }
    return result;
  }, [papers, filter, searchQuery]);

  if (papers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-slate-900">No curated digest yet</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Run the research scouts to search Cloudflare Radar, Project Zero, Krebs, JMLR, NeurIPS,
          OpenAI, Anthropic, Hugging Face, and top peer-reviewed venues across all research domains.
        </p>
        <button
          type="button"
          onClick={onGoToRun}
          className="px-4 py-2 text-sm font-medium text-white bg-[#0A66C2] hover:bg-[#004182] rounded-md transition-colors cursor-pointer"
        >
          Go to Run &amp; Preview
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            Curated Top 10 Publications
          </h1>
          <p className="text-sm text-slate-600">
            Evaluated for novelty, venue rigor, and strategic impact across networking,
            cybersecurity, vulnerabilities, data breaches, ML/LLMs, and quantum computing.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          {DOMAIN_FILTERS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setFilter(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === d
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search papers..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 pr-4 py-2 w-full text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
        />
      </div>

      {/* Papers List */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {filtered.map((paper) => {
          const isOpen = expandedRank === paper.rank;
          const href = safeHref(paper.url);
          return (
            <article key={paper.rank} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums font-medium text-[#0A66C2]">
                      {String(paper.rank).padStart(2, '0')}
                    </span>
                    <span className={`px-2 py-0.5 text-[11px] font-medium border rounded-full ${getDomainBadgeClass(paper.domain)}`}>
                      {paper.domain}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{paper.venue}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{paper.publishedDate}</span>
                  </div>
                  <h2 className="font-serif text-lg font-semibold text-slate-900 leading-snug">
                    {paper.title}
                  </h2>
                  <p className="text-xs text-slate-500">{paper.authors}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyPost(paper)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
                  >
                    {copiedRank === paper.rank ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#0A66C2] shrink-0" />
                    )}
                    <span>{copiedRank === paper.rank ? 'Copied Post' : 'Copy Post'}</span>
                  </button>

                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0A66C2] hover:bg-[#0A66C2]/5 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      Source
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    aria-label={isOpen ? 'Collapse details' : 'Expand details'}
                    onClick={() => setExpandedRank(isOpen ? null : paper.rank)}
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-sm">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-slate-500">Core technical breakthrough</div>
                    <p className="text-slate-800 leading-relaxed">{paper.breakthrough}</p>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-slate-500">
                      Strategic takeaway for tech leaders
                    </div>
                    <p className="text-slate-800 leading-relaxed">{paper.strategicTakeaway}</p>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Grounded Sources Directory */}
      {sources.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-slate-900">
            Grounded search references ({sources.length})
          </h2>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {sources.slice(0, 24).map((source) => {
              const href = safeHref(source.url);
              if (!href) return null;
              return (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50 transition-colors text-sm"
                >
                  <span className="text-slate-800 truncate">{source.title}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 shrink-0 font-mono">
                    {getHostname(href)}
                    <ExternalLink className="w-3 h-3" />
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
