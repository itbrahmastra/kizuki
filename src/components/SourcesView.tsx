import { useMemo, useState, type FormEvent } from 'react';
import { ExternalLink, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  SOURCE_TOPICS,
  type ResearchSource,
  type ScoutGroup,
  type SourceTopic,
} from '../shared/types.ts';
import { getHostname, safeHref } from '../utils/formatting.ts';

interface SourcesViewProps {
  sources: ResearchSource[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_SCOUT_FOR_TOPIC: Record<SourceTopic, ScoutGroup> = {
  Networking: 'net_sec',
  Security: 'net_sec',
  'Hacks & Vulnerabilities': 'net_sec',
  'Data Breaches': 'net_sec',
  'Machine Learning': 'ai_quantum',
  AI: 'ai_quantum',
  'LLM & AI Security': 'ai_quantum',
  'Quantum Computing': 'ai_quantum',
  'Medical & Healthcare AI': 'ai_quantum',
  'Robotics & Autonomous Systems': 'ai_quantum',
  'Privacy & Digital Rights': 'net_sec',
  'Distributed Systems & IT': 'net_sec',
};

export function SourcesView({ sources, onRefresh }: SourcesViewProps) {
  const [selectedTopic, setSelectedTopic] = useState<'All' | SourceTopic>('All');
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [topic, setTopic] = useState<SourceTopic>('Machine Learning');
  const [scoutGroup, setScoutGroup] = useState<ScoutGroup>('ai_quantum');
  const [focus, setFocus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const coverageCounts = useMemo(() => {
    const map = new Map<SourceTopic, { enabled: number; total: number }>();
    for (const t of SOURCE_TOPICS) {
      map.set(t, { enabled: 0, total: 0 });
    }
    for (const src of sources) {
      const entry = map.get(src.topic) ?? { enabled: 0, total: 0 };
      entry.total += 1;
      if (src.enabled) entry.enabled += 1;
      map.set(src.topic, entry);
    }
    return map;
  }, [sources]);

  const [searchQuery, setSearchQuery] = useState('');

  const filteredSources = useMemo(() => {
    let result = selectedTopic === 'All' ? sources : sources.filter((s) => s.topic === selectedTopic);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(s => s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q));
    }
    return result;
  }, [sources, selectedTopic, searchQuery]);

  const totalEnabled = useMemo(() => sources.filter((s) => s.enabled).length, [sources]);

  const handleTopicChange = (nextTopic: SourceTopic) => {
    setTopic(nextTopic);
    setScoutGroup(DEFAULT_SCOUT_FOR_TOPIC[nextTopic]);
  };

  const handleAddSource = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !url.trim()) {
      setError('Enter both a website name and URL.');
      return;
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          url: url.trim(),
          topic,
          scoutGroup,
          focus: focus.trim() || `${topic} research source`,
        }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not add source.');
      }
      setName('');
      setUrl('');
      setFocus('');
      setShowAddForm(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add source.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (source: ResearchSource) => {
    setBusy(true);
    setError(null);
    try {
      await fetch(`/api/sources/${encodeURIComponent(source.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !source.enabled }),
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await fetch(`/api/sources/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefaults = async () => {
    setBusy(true);
    setError(null);
    try {
      await fetch('/api/sources/reset', { method: 'POST' });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            Research Sources
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Manage the websites prioritized by the parallel web-search scouts. All{' '}
            <span className="tabular-nums font-medium text-slate-900">{totalEnabled}</span> enabled
            sources are queried across every topic on your next research run.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleResetDefaults()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0A66C2] hover:bg-[#004182] rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddForm ? 'Close Form' : 'Add Website'}
          </button>
        </div>
      </div>

      {/* Add Source Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddSource(e)}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Add a research website</h2>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <label className="md:col-span-3 block">
              <span className="block text-xs font-medium text-slate-600 mb-1">Website name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., JMLR"
                required
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              />
            </label>
            <label className="md:col-span-4 block">
              <span className="block text-xs font-medium text-slate-600 mb-1">URL</span>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.jmlr.org/"
                required
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              />
            </label>
            <label className="md:col-span-3 block">
              <span className="block text-xs font-medium text-slate-600 mb-1">Topic</span>
              <select
                value={topic}
                onChange={(e) => handleTopicChange(e.target.value as SourceTopic)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              >
                {SOURCE_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="md:col-span-2 block">
              <span className="block text-xs font-medium text-slate-600 mb-1">Scout agent</span>
              <select
                value={scoutGroup}
                onChange={(e) => setScoutGroup(e.target.value as ScoutGroup)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              >
                <option value="net_sec">Net &amp; Sec</option>
                <option value="ai_quantum">AI &amp; Quantum</option>
              </select>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <label className="flex-1 block">
              <span className="block text-xs font-medium text-slate-600 mb-1">Focus area</span>
              <input
                type="text"
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder="e.g., Original peer-reviewed machine learning research papers"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0A66C2] hover:bg-[#004182] rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save Source'}
            </button>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}
        </form>
      )}

      {/* Topic Coverage Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {SOURCE_TOPICS.map((t) => {
          const stats = coverageCounts.get(t) ?? { enabled: 0, total: 0 };
          const active = selectedTopic === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedTopic(active ? 'All' : t)}
              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0A66C2]/5 border-[#0A66C2] text-slate-900'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500 leading-snug truncate">
                {t}
              </div>
              <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                {stats.enabled}
                <span className="text-xs font-normal text-slate-400"> / {stats.total}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Indicator & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span>
            Showing <span className="font-semibold tabular-nums text-slate-900">{filteredSources.length}</span>{' '}
            {selectedTopic === 'All' ? 'sources across all topics' : `sources in ${selectedTopic}`}
          </span>
          {selectedTopic !== 'All' && (
            <button
              onClick={() => setSelectedTopic('All')}
              className="text-[#0A66C2] hover:underline"
            >
              Clear filter
            </button>
          )}
        </div>
        <div className="relative">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input
            type="text"
            placeholder="Search sources..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 pr-3 py-1.5 w-full sm:w-64 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
          />
        </div>
      </div>

      {/* Sources Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
              <th className="py-3 px-4 w-[20%]">Website</th>
              <th className="py-3 px-4 w-[18%]">Topic</th>
              <th className="py-3 px-4 w-[32%]">Focus</th>
              <th className="py-3 px-4 w-[13%]">Scout</th>
              <th className="py-3 px-4 w-[10%]">Active</th>
              <th className="py-3 px-4 w-[7%] text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filteredSources.map((src) => {
              const href = safeHref(src.url);
              return (
                <tr key={src.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 leading-snug">{src.name}</div>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-[#0A66C2] hover:underline mt-0.5"
                      >
                        {getHostname(href)}
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400">{src.url}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700">{src.topic}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 leading-relaxed">{src.focus}</td>
                  <td className="py-3 px-4 text-xs font-mono text-slate-500">
                    {src.scoutGroup === 'net_sec' ? 'net_sec_scout' : 'ai_quantum_scout'}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggle(src)}
                      className={`text-xs font-medium px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                        src.enabled
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {src.enabled ? 'Enabled' : 'Paused'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Remove ${src.name}`}
                      onClick={() => void handleDelete(src.id)}
                      className="p-1.5 text-slate-400 hover:text-red-700 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
