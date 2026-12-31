import { Check, Loader2, Search, AlertCircle, Clock, Headphones } from 'lucide-react';
import type { WorkflowNodeProgress, WorkflowRun } from '../shared/types.ts';

interface WorkflowRunPanelProps {
  timeframe: string;
  focusPrompt: string;
  tone: string;
  isRunning: boolean;
  error: string | null;
  nodes: WorkflowNodeProgress[];
  savedRuns: WorkflowRun[];
  activeRunId: string | null;
  paperCount?: number;
  onChangeTimeframe: (value: string) => void;
  onChangeFocusPrompt: (value: string) => void;
  onChangeTone: (value: string) => void;
  onRun: () => void;
  onSelectSavedRun: (run: WorkflowRun) => void;
  onGoToPodcast?: () => void;
}

const TIMEFRAMES = [
  'past 24 hours (1 day)',
  'past 7 days',
  'past 30 days',
  'past 90 days',
  'past 6 months',
  'past 12 months',
];

const SUGGESTED_TOPICS = [
  {
    label: 'All Topics',
    value:
      'Balanced coverage across all domains: Networking, Hacks & Zero-Days, Data Breaches, ML & LLMs, Frontier AI, LLM Security, Quantum Computing, Medical & Healthcare AI, Robotics, and Privacy.',
  },
  {
    label: 'Medical & Healthcare AI',
    value:
      'Biomedical foundation models, protein structure & molecular design, clinical diagnostic LLMs, AI drug discovery, and clinical trial results from Nature Medicine, JMIR, NEJM AI, and The Lancet Digital Health.',
  },
  {
    label: 'Robotics & Embodied AI',
    value:
      'Humanoid robotics, vision-language-action (VLA) foundation models, robot learning, simulation-to-real transfer, SLAM, and physical manipulation from Science Robotics, IEEE RA-L, CoRL, RSS, and BAIR.',
  },
  {
    label: 'Privacy & Digital Rights',
    value:
      'Digital privacy, commercial zero-click spyware forensics (Pegasus), applied cryptography, surveillance tech, and censorship evasion from EFF Deeplinks, Citizen Lab, Schneier on Security, and Tor Project.',
  },
  {
    label: 'Quantum Computing',
    value:
      'Fault-tolerant quantum error correction, qLDPC codes, topological qubits, and quantum state teleportation from Nature Physics, PRX Quantum, Quantum Journal, and QST.',
  },
  {
    label: 'Hacks & Zero-Days',
    value:
      'Zero-day vulnerabilities, active exploit techniques, and patch analysis from Google Project Zero, Unit 42, PortSwigger, and CISA KEV.',
  },
  {
    label: 'Data Breaches',
    value:
      'Major corporate/cloud data breaches, ransomware incident forensics, and credential compromise disclosures from Krebs on Security, The Record, BleepingComputer, and Troy Hunt.',
  },
  {
    label: 'ML & LLMs',
    value:
      'Breakthrough machine learning architectures, reasoning models, and open-weights releases from JMLR, NeurIPS, ICML, arXiv, Microsoft Research, and Hugging Face.',
  },
  {
    label: 'Frontier AI Labs',
    value:
      'Frontier model reasoning, test-time compute, and safety findings from OpenAI Research, Google DeepMind, Anthropic, and Meta FAIR.',
  },
  {
    label: 'LLM & AI Security',
    value:
      'Adversarial attacks, prompt injection, model jailbreaks, and defense frameworks from OWASP GenAI, Google DeepMind Security, and Simon Willison.',
  },
  {
    label: 'Networking & IT Systems',
    value:
      'Internet infrastructure, BGP/RPKI security, eBPF tracing, and distributed cloud resilience from Cloudflare Radar, RIPE Labs, CAIDA, APNIC, CNCF, and ACM Queue.',
  },
];

const TONES = [
  'Executive CTO: clear, direct, technically grounded, plain English',
  'Principal Systems Architect: concise, deeply technical, concrete tradeoffs',
  'Board-ready Strategist: brief business impact and clear priorities',
];

export function WorkflowRunPanel({
  timeframe,
  focusPrompt,
  tone,
  isRunning,
  error,
  nodes,
  savedRuns,
  activeRunId,
  paperCount,
  onChangeTimeframe,
  onChangeFocusPrompt,
  onChangeTone,
  onRun,
  onSelectSavedRun,
  onGoToPodcast,
}: WorkflowRunPanelProps) {
  const showPipeline = isRunning || nodes.some((n) => n.status !== 'idle');

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Kizuki · Tech research to LinkedIn edition
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Searches 67 top research venues across Medical &amp; Clinical AI (Nature Medicine, JMIR, NEJM AI), Robotics (Science Robotics, CoRL), ML/LLMs (JMLR, NeurIPS, OpenAI, DeepMind), Cybersecurity &amp; Zero-Days (Project Zero, Unit 42, PortSwigger), Data Breaches (Krebs, BleepingComputer), Privacy (EFF, Citizen Lab), Networking, and Quantum Computing.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {savedRuns.length > 0 && (
            <label className="sr-only" htmlFor="saved-run-select">
              Load previous research run
            </label>
          )}
          {savedRuns.length > 0 && (
            <select
              id="saved-run-select"
              value={activeRunId || ''}
              onChange={(e) => {
                const match = savedRuns.find((r) => r.id === e.target.value);
                if (match) onSelectSavedRun(match);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] max-w-[210px] truncate cursor-pointer"
            >
              {savedRuns.map((r) => (
                <option key={r.id} value={r.id}>
                  {new Date(r.createdAt).toLocaleDateString()} · {r.papers.length} papers
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onRun}
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0A66C2] hover:bg-[#004182] disabled:bg-slate-300 disabled:text-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Searching &amp; Curating…
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                Scout Top 10 Papers
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-4 border-t border-slate-100">
        <label className="md:col-span-3 block">
          <span className="block text-xs font-medium text-slate-600 mb-1.5">Research window</span>
          <select
            value={timeframe}
            onChange={(e) => onChangeTimeframe(e.target.value)}
            disabled={isRunning}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] disabled:bg-slate-50"
          >
            {TIMEFRAMES.map((tf) => (
              <option key={tf} value={tf}>
                {tf}
              </option>
            ))}
          </select>
        </label>

        <label className="md:col-span-4 block">
          <span className="block text-xs font-medium text-slate-600 mb-1.5">Editorial voice</span>
          <select
            value={tone}
            onChange={(e) => onChangeTone(e.target.value)}
            disabled={isRunning}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] disabled:bg-slate-50"
          >
            {TONES.map((t) => (
              <option key={t} value={t}>
                {t.split(': ')[0]}
              </option>
            ))}
          </select>
        </label>

        <label className="md:col-span-5 block">
          <span className="block text-xs font-medium text-slate-600 mb-1.5">
            Optional focus topic &amp; priority sources
          </span>
          <input
            type="text"
            value={focusPrompt}
            onChange={(e) => onChangeFocusPrompt(e.target.value)}
            disabled={isRunning}
            placeholder="e.g., Cloudflare Radar, Project Zero 0-days, Krebs breach forensics, JMLR / NeurIPS LLMs, OWASP GenAI"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] disabled:bg-slate-50"
          />
        </label>
      </div>

      {/* Suggested Topics and Sources Presets */}
      <div className="pt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-slate-500 mr-1">Quick sources:</span>
        {SUGGESTED_TOPICS.map((topic) => {
          const isSelected = focusPrompt === topic.value;
          return (
            <button
              key={topic.label}
              type="button"
              onClick={() => onChangeFocusPrompt(isSelected ? '' : topic.value)}
              disabled={isRunning}
              className={`px-2 py-0.5 text-xs rounded-md border transition-colors cursor-pointer disabled:cursor-not-allowed ${
                isSelected
                  ? 'bg-[#0A66C2] text-white border-[#0A66C2]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {topic.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg px-4 py-3"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {showPipeline && (
        <div className="pt-4 border-t border-slate-100">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {nodes.slice(0, 7).map((node, index) => (
              <div key={node.id} className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {node.status === 'running' && (
                    <Loader2 className="w-3.5 h-3.5 text-[#0A66C2] animate-spin shrink-0" />
                  )}
                  {node.status === 'completed' && (
                    <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  )}
                  {node.status === 'waiting' && (
                    <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  )}
                  {node.status === 'error' && (
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  )}
                  <span
                    className={`text-xs font-medium truncate ${
                      node.status === 'running'
                        ? 'text-[#0A66C2]'
                        : node.status === 'completed'
                          ? 'text-slate-900'
                          : node.status === 'waiting'
                            ? 'text-amber-800'
                            : 'text-slate-500'
                    }`}
                  >
                    {node.label}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">
                  {node.detail || (node.status === 'idle' ? 'Pending' : '')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeRunId && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/80 -mx-6 -mb-6 px-6 py-3.5 rounded-b-xl border-t border-emerald-200/70">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-semibold text-emerald-950">
              Research Curation Complete · {paperCount ? `${paperCount + 1} Publication Posts Ready to Copy` : 'Posts Ready to Copy'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onGoToPodcast && (
              <button
                type="button"
                onClick={onGoToPodcast}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                <Headphones className="w-3.5 h-3.5 text-[#0A66C2]" />
                <span>Podcast Studio 🎙️</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                document.getElementById('output-section')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer shrink-0 shadow-2xs"
            >
              <span>View &amp; Copy Posts ↓</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
