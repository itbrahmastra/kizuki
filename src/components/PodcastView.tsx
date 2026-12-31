import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Download,
  FastForward,
  Headphones,
  Layers,
  Loader2,
  Mic,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type {
  PaperItem,
  PodcastDialogueTurn,
  PodcastEngine,
  PodcastEpisode,
  WorkflowRun,
} from '../shared/types.ts';
import { copyTextReliable } from '../utils/formatting.ts';

interface VoiceOption {
  id: string;
  label: string;
}

interface PodcastViewProps {
  activeRun: WorkflowRun | null;
  onGoToRun: () => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getEmotionBadgeClass(emotion?: string): string {
  switch (emotion) {
    case 'excited':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'skeptical':
      return 'bg-purple-50 text-purple-800 border-purple-200';
    case 'astonished':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'urgent':
      return 'bg-red-50 text-red-800 border-red-200';
    case 'thoughtful':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

const PODCAST_TOPIC_CATEGORIES = [
  { id: 'All Topics', label: 'All Topics (Roundup)', match: () => true },
  {
    id: 'Machine Learning & LLMs',
    label: 'Machine Learning & LLMs',
    match: (d: string) => d.includes('machine') || d.includes('ai') || d.includes('llm'),
  },
  {
    id: 'Cybersecurity & Hacks',
    label: 'Cybersecurity & Hacks',
    match: (d: string) => d.includes('cyber') || d.includes('hack') || d.includes('vuln'),
  },
  {
    id: 'Networking & Infrastructure',
    label: 'Networking & Distributed Systems',
    match: (d: string) => d.includes('net'),
  },
  {
    id: 'Quantum Computing',
    label: 'Quantum Computing & PQC',
    match: (d: string) => d.includes('quant'),
  },
  {
    id: 'Data Breaches',
    label: 'Data Breaches & Incident Forensics',
    match: (d: string) => d.includes('breach'),
  },
  {
    id: 'Medical & Healthcare AI',
    label: 'Medical & Healthcare AI',
    match: (d: string) => d.includes('med') || d.includes('health') || d.includes('clinic') || d.includes('bio'),
  },
  {
    id: 'Robotics & Autonomous Systems',
    label: 'Robotics & Embodied AI',
    match: (d: string) => d.includes('robot') || d.includes('embodied') || d.includes('kinematic'),
  },
  {
    id: 'Privacy & Digital Rights',
    label: 'Privacy & Cryptography',
    match: (d: string) => d.includes('privac') || d.includes('spyware') || d.includes('tor'),
  },
  {
    id: 'Distributed Systems & IT',
    label: 'Distributed Systems & IT Architecture',
    match: (d: string) => d.includes('distribut') || d.includes('cloud') || d.includes('architecture') || d.includes('sre'),
  },
];

export function PodcastView({ activeRun, onGoToRun }: PodcastViewProps) {
  const [engine, setEngine] = useState<PodcastEngine>('kokoro');
  const [selectedTopic, setSelectedTopic] = useState('All Topics');
  const [alexVoice, setAlexVoice] = useState('am_michael');
  const [samVoice, setSamVoice] = useState('af_heart');
  const [voices, setVoices] = useState<{
    kokoro: { alex: VoiceOption[]; sam: VoiceOption[] };
    edge: { alex: VoiceOption[]; sam: VoiceOption[] };
  } | null>(null);

  const [generating, setGenerating] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generationStep, setGenerationStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [episode, setEpisode] = useState<PodcastEpisode | null>(null);
  const [allEpisodes, setAllEpisodes] = useState<PodcastEpisode[]>([]);

  // Audio Player State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [copiedShowNotes, setCopiedShowNotes] = useState(false);
  const [activeTab, setActiveTab] = useState<'transcript' | 'shownotes'>('transcript');

  // Load available voices
  useEffect(() => {
    fetch('/api/podcast/voices')
      .then((res) => res.json())
      .then((data) => {
        setVoices(data);
      })
      .catch((err) => console.error('Failed to load podcast voices:', err));
  }, []);

  // Fetch all existing episodes for this run
  const loadRunEpisodes = async () => {
    if (!activeRun) return;
    try {
      const res = await fetch(`/api/podcast/episodes/run/${activeRun.id}`);
      if (!res.ok) return;
      const data = (await res.json()) as { episodes: PodcastEpisode[] };
      const episodesList = data.episodes || [];
      setAllEpisodes(episodesList);

      // Find episode for selectedTopic
      const matched = episodesList.find(
        (ep) => (ep.topic || 'All Topics').toLowerCase() === selectedTopic.toLowerCase(),
      );
      if (matched) {
        setEpisode(matched);
        setDuration(matched.durationSeconds);
      } else if (episodesList.length > 0 && selectedTopic === 'All Topics') {
        setEpisode(episodesList[0]);
        setDuration(episodesList[0].durationSeconds);
      } else {
        setEpisode(null);
      }
    } catch (err) {
      console.error('Failed to load run episodes:', err);
    }
  };

  useEffect(() => {
    void loadRunEpisodes();
  }, [activeRun, selectedTopic]);

  // Update voice choices when engine changes
  useEffect(() => {
    if (engine === 'kokoro') {
      setAlexVoice('am_michael');
      setSamVoice('af_heart');
    } else {
      setAlexVoice('en-US-GuyNeural');
      setSamVoice('en-US-JennyNeural');
    }
  }, [engine]);

  // Compute paper counts per topic
  const topicCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const papers = activeRun?.papers || [];
    counts.set('All Topics', papers.length);

    for (const cat of PODCAST_TOPIC_CATEGORIES) {
      if (cat.id === 'All Topics') continue;
      const count = papers.filter((p) => cat.match(p.domain.toLowerCase())).length;
      counts.set(cat.id, count);
    }
    return counts;
  }, [activeRun]);

  const handleGenerateAll = async () => {
    if (!activeRun) return;
    setGeneratingAll(true);
    setError(null);
    setGenerationStep('Synthesizing podcast deep-dives for each domain (this may take a few minutes)...');

    try {
      const resp = await fetch('/api/podcast/generate-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runId: activeRun.id,
          engine,
          alexVoice,
          samVoice,
        }),
      });

      const text = await resp.text();
      let data: { episodes?: PodcastEpisode[]; error?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        // fallback
      }

      if (!resp.ok || !data.episodes) {
        throw new Error(data.error || 'Failed to generate podcast series.');
      }

      setAllEpisodes(data.episodes);
      if (data.episodes.length > 0) {
        setEpisode(data.episodes[0]);
        setSelectedTopic(data.episodes[0].topic || 'All Topics');
        setDuration(data.episodes[0].durationSeconds);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Podcast series generation failed.');
    } finally {
      setGeneratingAll(false);
      setGenerationStep(null);
    }
  };

  const handleGenerate = async () => {
    if (!activeRun) return;
    setGenerating(true);
    setError(null);
    const isDeepDive = selectedTopic !== 'All Topics';
    setGenerationStep(
      isDeepDive
        ? `Writing specialized "${selectedTopic}" debate script with Gemini 3.8 Flash...`
        : 'Writing 2-host executive debate script with Gemini 3.8 Flash...',
    );

    try {
      // Step timer hints for user feedback
      const timer1 = setTimeout(() => {
        setGenerationStep(
          `Synthesizing emotional vocal turns with ${engine === 'kokoro' ? 'Kokoro Local ONNX' : 'Microsoft Edge TTS'}...`,
        );
      }, 5000);

      const timer2 = setTimeout(() => {
        setGenerationStep('Injecting natural conversational pauses & normalizing levels with FFmpeg...');
      }, 18000);

      const resp = await fetch('/api/podcast/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runId: activeRun.id,
          topic: selectedTopic,
          engine,
          alexVoice,
          samVoice,
        }),
      });

      clearTimeout(timer1);
      clearTimeout(timer2);

      const text = await resp.text();
      let data: { episode?: PodcastEpisode; error?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        // fallback
      }

      if (!resp.ok || !data.episode) {
        throw new Error(data.error || 'Failed to generate podcast episode.');
      }

      setEpisode(data.episode);
      setDuration(data.episode.durationSeconds);
      setIsPlaying(false);
      setCurrentTime(0);
      void loadRunEpisodes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Podcast synthesis failed.');
    } finally {
      setGenerating(false);
      setGenerationStep(null);
    }
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      void audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (newTime: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleSkip = (deltaSeconds: number) => {
    if (!audioRef.current) return;
    const target = Math.max(0, Math.min(duration, audioRef.current.currentTime + deltaSeconds));
    audioRef.current.currentTime = target;
    setCurrentTime(target);
  };

  const changeRate = (rate: number) => {
    if (!audioRef.current) return;
    audioRef.current.playbackRate = rate;
    setPlaybackRate(rate);
  };

  const handleCopyShowNotes = async () => {
    if (!episode) return;
    const ok = await copyTextReliable(episode.showNotes);
    if (ok) {
      setCopiedShowNotes(true);
      setTimeout(() => setCopiedShowNotes(false), 2000);
    }
  };

  // Find currently speaking turn
  const currentTurn = episode?.dialogue.find(
    (t) => currentTime >= t.startTime && currentTime <= t.startTime + t.duration + 0.3,
  );

  if (!activeRun) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4 max-w-2xl mx-auto">
        <Headphones className="w-10 h-10 text-slate-400 mx-auto" />
        <h2 className="font-serif text-2xl font-semibold text-slate-900">No Research Run Selected</h2>
        <p className="text-sm text-slate-600">
          Run the parallel research scouts or select a saved run from the workspace to generate an autonomous two-host podcast debate.
        </p>
        <button
          type="button"
          onClick={onGoToRun}
          className="px-4 py-2 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Go to Workspace
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Studio Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-[#0A66C2]/10 text-[#0A66C2] rounded-lg">
                <Mic className="w-5 h-5" />
              </span>
              <h1 className="font-serif text-xl sm:text-2xl font-semibold text-slate-900">
                Tech Debate Podcast Studio
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Synthesize autonomous 2-host conversational debates with genuine technical friction and emotional expressiveness.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              disabled={generating || generatingAll}
              onClick={() => void handleGenerateAll()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0A66C2] hover:bg-[#004182] rounded-lg transition-colors cursor-pointer disabled:opacity-50 shadow-xs shrink-0"
            >
              {generatingAll ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Layers className="w-4 h-4 text-white" />
              )}
              <span>
                {generatingAll
                  ? 'Synthesizing All Topics...'
                  : 'Batch Generate Podcast for Each Topic'}
              </span>
            </button>

            <button
              type="button"
              disabled={generating || generatingAll}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shadow-xs shrink-0"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-400" />
              )}
              <span>
                {generating
                  ? 'Synthesizing Episode...'
                  : episode
                    ? `Regenerate "${selectedTopic}"`
                    : `Generate "${selectedTopic}"`}
              </span>
            </button>
          </div>
        </div>

        {/* Topic Selector Bar */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-700">
              Episode Scope / Research Topic
            </label>
            <span className="text-[11px] text-slate-500">
              Select a specialized domain for an 8–12 min deep-dive or &ldquo;All Topics&rdquo; for an executive roundup.
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {PODCAST_TOPIC_CATEGORIES.map((cat) => {
              const count = topicCounts.get(cat.id) || 0;
              const hasExisting = allEpisodes.some(
                (ep) => (ep.topic || 'All Topics').toLowerCase() === cat.id.toLowerCase(),
              );
              const isSelected = selectedTopic === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedTopic(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {hasExisting && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>}
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Engine & Voice Configurator */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* TTS Engine */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Voice Synthesis Engine
            </label>
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setEngine('kokoro')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer text-center ${
                  engine === 'kokoro'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kokoro (Local ONNX)
              </button>
              <button
                type="button"
                onClick={() => setEngine('edge-tts')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer text-center ${
                  engine === 'edge-tts'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Microsoft Edge TTS
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              {engine === 'kokoro'
                ? 'Runs 100% locally on device with dynamic speed inflection per emotional beat.'
                : 'High-speed broadcast neural voices with conversational rate modulation.'}
            </p>
          </div>

          {/* Alex Voice */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Alex (Systems Architect &amp; CTO)
            </label>
            <select
              value={alexVoice}
              onChange={(e) => setAlexVoice(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
            >
              {(engine === 'kokoro' ? voices?.kokoro.alex : voices?.edge.alex)?.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              )) || <option value={alexVoice}>{alexVoice}</option>}
            </select>
            <p className="text-[11px] text-slate-500">Skeptical, focused on latency, memory &amp; production tradeoffs.</p>
          </div>

          {/* Sam Voice */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Sam (Research Scientist)
            </label>
            <select
              value={samVoice}
              onChange={(e) => setSamVoice(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
            >
              {(engine === 'kokoro' ? voices?.kokoro.sam : voices?.edge.sam)?.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              )) || <option value={samVoice}>{samVoice}</option>}
            </select>
            <p className="text-[11px] text-slate-500">Passionate about math, algorithms, benchmarks &amp; frontiers.</p>
          </div>
        </div>

        {generating && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 text-amber-900 text-xs sm:text-sm animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-amber-600 shrink-0" />
            <div>
              <div className="font-semibold">Synthesizing Episode in Progress</div>
              <div className="text-amber-700 text-xs">{generationStep}</div>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center gap-3 text-rose-900 text-xs sm:text-sm">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Existing Episodes Series Carousel */}
      {allEpisodes.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Layers className="w-3.5 h-3.5 text-[#0A66C2]" />
            <span>Your Generated Episodes Library ({allEpisodes.length} Episodes)</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {allEpisodes.map((ep) => {
              const isActive = episode?.id === ep.id;
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => {
                    setSelectedTopic(ep.topic || 'All Topics');
                    setEpisode(ep);
                    setDuration(ep.durationSeconds);
                    setIsPlaying(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Headphones className="w-3.5 h-3.5 shrink-0" />
                  <div className="text-left">
                    <div className="font-semibold">{ep.topic || 'All Topics'}</div>
                    <div className={`text-[10px] ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                      {formatDuration(ep.durationSeconds)} · {ep.dialogue.length} turns
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Audio Player Card (when episode exists) */}
      {episode ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <audio
            ref={audioRef}
            src={episode.audioUrl}
            onTimeUpdate={() => {
              if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
            }}
            onLoadedMetadata={() => {
              if (audioRef.current) setDuration(audioRef.current.duration);
            }}
            onEnded={() => setIsPlaying(false)}
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full">
                  {episode.topic || 'All Topics'}
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-xs font-mono text-slate-500">
                  {formatDuration(duration || episode.durationSeconds)} duration
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-xs text-slate-500 capitalize">
                  {episode.engine} Engine
                </span>
              </div>
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-slate-900 leading-snug">
                {episode.title}
              </h2>
              <p className="text-xs text-slate-500 line-clamp-1">{episode.subtitle}</p>
            </div>

            <a
              href={episode.audioUrl}
              download={`${episode.id}.mp3`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer shrink-0 shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download MP3</span>
            </a>
          </div>

          {/* Interactive Player Controls */}
          <div className="space-y-3 pt-2">
            {/* Scrubber */}
            <div className="space-y-1">
              <input
                type="range"
                min="0"
                max={duration || 100}
                step="0.1"
                value={currentTime}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#0A66C2]"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span>{formatDuration(currentTime)}</span>
                <span>{formatDuration(duration)}</span>
              </div>
            </div>

            {/* Buttons Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSkip(-10)}
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                  title="Rewind 10s"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={togglePlay}
                  className="p-3 bg-slate-900 hover:bg-slate-800 text-white rounded-full transition-colors cursor-pointer shadow-xs"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleSkip(30)}
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                  title="Skip 30s"
                >
                  <FastForward className="w-4 h-4" />
                </button>
              </div>

              {/* Speed Multipliers */}
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs font-mono">
                {[1, 1.25, 1.5, 2].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => changeRate(r)}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                      playbackRate === r
                        ? 'bg-white text-slate-900 font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <Headphones className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="font-serif text-base font-semibold text-slate-900">
            No episode generated for &ldquo;{selectedTopic}&rdquo; yet
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &ldquo;Generate {selectedTopic} Debate&rdquo; above to synthesize an in-depth, multi-turn conversational debate with emotional inflection and natural conversational pauses.
          </p>
        </div>
      )}

      {/* Transcript & Show Notes Container */}
      {episode && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          {/* View Tabs */}
          <div className="px-6 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('transcript')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeTab === 'transcript'
                    ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Interactive Transcript ({episode.dialogue.length} turns)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('shownotes')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeTab === 'shownotes'
                    ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Show Notes (Markdown)
              </button>
            </div>

            {activeTab === 'shownotes' && (
              <button
                type="button"
                onClick={() => void handleCopyShowNotes()}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
              >
                {copiedShowNotes ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedShowNotes ? 'Copied Notes!' : 'Copy Show Notes'}</span>
              </button>
            )}
          </div>

          {activeTab === 'transcript' ? (
            <div className="p-6 divide-y divide-slate-100 space-y-4">
              <p className="text-xs text-slate-400 italic">
                Tip: Click on any timestamp or speaker turn below to seek the audio player to that exact moment.
              </p>
              {episode.dialogue.map((turn) => {
                const isCurrent = currentTurn?.id === turn.id;
                const isAlex = turn.speaker === 'Alex';

                return (
                  <div
                    key={turn.id}
                    onClick={() => handleSeek(turn.startTime)}
                    className={`pt-4 flex items-start gap-3.5 p-3 rounded-xl transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-[#0A66C2]/10 ring-1 ring-[#0A66C2]/30'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 text-white ${
                        isAlex ? 'bg-slate-800' : 'bg-emerald-600'
                      }`}
                    >
                      {isAlex ? 'AL' : 'SA'}
                    </div>

                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-slate-900">
                          {turn.speaker}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {isAlex ? 'Systems Architect' : 'Research Scientist'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <button
                          type="button"
                          className="text-[11px] font-mono text-[#0A66C2] hover:underline"
                        >
                          {formatDuration(turn.startTime)}
                        </button>
                        {turn.emotion && (
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-medium border rounded-md capitalize ${getEmotionBadgeClass(
                              turn.emotion,
                            )}`}
                          >
                            {turn.emotion}
                          </span>
                        )}
                        {turn.pacing && turn.pacing !== 'normal' && (
                          <span className="px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-500 rounded font-mono">
                            {turn.pacing === 'fast' ? '⚡ fast' : '⏳ slow'}
                          </span>
                        )}
                        {turn.paperRank && (
                          <span className="px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-600 rounded">
                            Paper #{turn.paperRank}
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-sans">
                        {turn.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6">
              <pre className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto">
                {episode.showNotes}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
