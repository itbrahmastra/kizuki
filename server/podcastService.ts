import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  LinkedInDraft,
  PaperItem,
  PodcastDialogueTurn,
  PodcastEngine,
  PodcastEpisode,
} from '../src/shared/types.ts';
import { runPodcastScriptWriter } from './gemini.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PODCASTS_DIR = path.join(DATA_DIR, 'podcasts');
const EPISODES_FILE = path.join(PODCASTS_DIR, 'episodes.json');

export const KOKORO_VOICES = {
  alex: [
    { id: 'am_michael', label: 'Michael (Pragmatic & Confident)' },
    { id: 'am_adam', label: 'Adam (Direct & Focused)' },
    { id: 'am_fenrir', label: 'Fenrir (Deep Resonant CTO)' },
    { id: 'bm_george', label: 'George (British Architect)' },
  ],
  sam: [
    { id: 'af_heart', label: 'Heart (Natural, Expressive)' },
    { id: 'af_bella', label: 'Bella (Incisive & Clear)' },
    { id: 'af_sarah', label: 'Sarah (Energetic & Sharp)' },
    { id: 'bf_emma', label: 'Emma (British Specialist)' },
  ],
};

export const EDGE_VOICES = {
  alex: [
    { id: 'en-US-GuyNeural', label: 'Guy (US Broadcaster)' },
    { id: 'en-US-AndrewNeural', label: 'Andrew (US Conversational)' },
    { id: 'en-GB-RyanNeural', label: 'Ryan (British Tech Host)' },
  ],
  sam: [
    { id: 'en-US-JennyNeural', label: 'Jenny (US Analytical)' },
    { id: 'en-US-AvaNeural', label: 'Ava (US Expressive)' },
    { id: 'en-GB-SoniaNeural', label: 'Sonia (British Research Specialist)' },
  ],
};

export const TOPIC_DEFINITIONS = [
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
    label: 'Medical & Healthcare AI Breakthroughs',
    match: (d: string) => d.includes('med') || d.includes('health') || d.includes('clinic') || d.includes('bio'),
  },
];

export function getTopicsForPapers(papers: PaperItem[]): Array<{ id: string; label: string; count: number }> {
  const result: Array<{ id: string; label: string; count: number }> = [];
  result.push({ id: 'All Topics', label: 'All Topics (Roundup)', count: papers.length });

  for (const def of TOPIC_DEFINITIONS) {
    const matching = papers.filter((p) => def.match(p.domain.toLowerCase()));
    if (matching.length > 0) {
      result.push({ id: def.id, label: def.label, count: matching.length });
    }
  }
  return result;
}

function ensurePodcastDirs(): void {
  if (!fs.existsSync(PODCASTS_DIR)) {
    fs.mkdirSync(PODCASTS_DIR, { recursive: true });
  }
}

function loadEpisodesMap(): Record<string, PodcastEpisode> {
  ensurePodcastDirs();
  if (fs.existsSync(EPISODES_FILE)) {
    try {
      const content = fs.readFileSync(EPISODES_FILE, 'utf8');
      return JSON.parse(content) as Record<string, PodcastEpisode>;
    } catch (err) {
      console.error('Failed to read episodes.json:', err);
    }
  }
  return {};
}

function saveEpisode(episode: PodcastEpisode): void {
  ensurePodcastDirs();
  const episodes = loadEpisodesMap();
  episodes[episode.id] = episode;
  const topicKey = (episode.topic || 'All Topics').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
  episodes[`run_${episode.runId}_${topicKey}`] = episode;
  episodes[`run_${episode.runId}`] = episode;
  const tmp = `${EPISODES_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(episodes, null, 2), 'utf8');
  fs.renameSync(tmp, EPISODES_FILE);
}

export function getEpisodeById(id: string): PodcastEpisode | null {
  const episodes = loadEpisodesMap();
  return episodes[id] || episodes[`run_${id}`] || null;
}

export function listEpisodesForRun(runId: string): PodcastEpisode[] {
  const episodes = loadEpisodesMap();
  const seen = new Set<string>();
  const list: PodcastEpisode[] = [];
  for (const ep of Object.values(episodes)) {
    if (ep.runId === runId && !seen.has(ep.id)) {
      seen.add(ep.id);
      list.push(ep);
    }
  }
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getEpisodeAudioPath(id: string): string | null {
  const episode = getEpisodeById(id);
  if (!episode) return null;
  const filePath = path.join(PODCASTS_DIR, `${episode.id}.mp3`);
  return fs.existsSync(filePath) ? filePath : null;
}

let kokoroInstance: any = null;

async function getKokoroInstance() {
  if (!kokoroInstance) {
    const { KokoroTTS } = await import('kokoro-js');
    kokoroInstance = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
      dtype: 'q8',
      device: 'cpu',
    });
  }
  return kokoroInstance;
}

function getAudioDuration(filePath: string): number {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-i', filePath, '-show_entries', 'format=duration', '-v', 'quiet', '-of', 'csv=p=0'],
      { encoding: 'utf8' },
    ).trim();
    const dur = parseFloat(out);
    return Number.isFinite(dur) ? dur : 0;
  } catch (err) {
    console.error(`Failed to probe duration for ${filePath}:`, err);
    return 0;
  }
}

export async function generatePodcastEpisode(options: {
  runId: string;
  draft: LinkedInDraft;
  papers: PaperItem[];
  topic?: string;
  engine?: PodcastEngine;
  alexVoice?: string;
  samVoice?: string;
}): Promise<PodcastEpisode> {
  ensurePodcastDirs();
  const engine: PodcastEngine = options.engine || 'kokoro';
  const topic = options.topic || 'All Topics';
  const episodeId = `pod_${crypto.randomUUID()}`;
  const tmpDir = path.join(PODCASTS_DIR, `tmp_${episodeId}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  const defaultAlexVoice = engine === 'kokoro' ? 'am_michael' : 'en-US-GuyNeural';
  const defaultSamVoice = engine === 'kokoro' ? 'af_heart' : 'en-US-JennyNeural';
  const alexVoice = options.alexVoice || defaultAlexVoice;
  const samVoice = options.samVoice || defaultSamVoice;

  // Step 1: Write deep-dive conversational script with Gemini
  const script = await runPodcastScriptWriter(options.draft, options.papers, topic);

  // Step 2: Generate 3 natural pause files for emotional rhythm
  const silenceFast = path.join(tmpDir, 'silence_fast.wav');
  const silenceNorm = path.join(tmpDir, 'silence_norm.wav');
  const silenceSlow = path.join(tmpDir, 'silence_slow.wav');

  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.08', '-acodec', 'pcm_s16le', silenceFast]);
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.18', '-acodec', 'pcm_s16le', silenceNorm]);
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.40', '-acodec', 'pcm_s16le', silenceSlow]);

  // Step 3: Synthesize dialogue turns
  const processedDialogue: PodcastDialogueTurn[] = [];
  const concatListLines: string[] = [];
  let currentTime = 0;

  let kokoroTts: any = null;
  if (engine === 'kokoro') {
    kokoroTts = await getKokoroInstance();
  }

  for (let i = 0; i < script.dialogue.length; i++) {
    const turn = script.dialogue[i];
    const speakerVoice = turn.speaker === 'Alex' ? alexVoice : samVoice;
    const turnId = `turn_${String(i).padStart(3, '0')}`;
    const turnExt = engine === 'kokoro' ? 'wav' : 'mp3';
    const turnFile = path.join(tmpDir, `${turnId}.${turnExt}`);

    // Modulate speed based on emotion and pacing
    const isFast = turn.pacing === 'fast' || turn.emotion === 'excited' || turn.emotion === 'urgent';
    const isSlow = turn.pacing === 'slow' || turn.emotion === 'thoughtful' || turn.emotion === 'skeptical';
    const speed = isFast ? 1.10 : isSlow ? 0.92 : 1.0;
    const edgeRate = isFast ? '+10%' : isSlow ? '-8%' : '+0%';

    if (engine === 'kokoro') {
      try {
        const audio = await kokoroTts.generate(turn.text, { voice: speakerVoice, speed });
        audio.save(turnFile);
      } catch (err) {
        console.warn(`Kokoro failed on turn ${i}, falling back to EdgeTTS:`, err);
        const { EdgeTTS } = await import('node-edge-tts');
        const fallbackVoice = turn.speaker === 'Alex' ? 'en-US-GuyNeural' : 'en-US-JennyNeural';
        const edge = new EdgeTTS({ voice: fallbackVoice, rate: edgeRate });
        await edge.ttsPromise(turn.text, turnFile);
      }
    } else {
      const { EdgeTTS } = await import('node-edge-tts');
      const edge = new EdgeTTS({ voice: speakerVoice, rate: edgeRate });
      await edge.ttsPromise(turn.text, turnFile);
    }

    const duration = getAudioDuration(turnFile);
    processedDialogue.push({
      id: `${episodeId}_${i}`,
      speaker: turn.speaker,
      text: turn.text,
      voice: speakerVoice,
      paperRank: turn.paperRank,
      emotion: turn.emotion,
      pacing: turn.pacing,
      startTime: Math.round(currentTime * 100) / 100,
      duration: Math.round(duration * 100) / 100,
    });

    concatListLines.push(`file '${turnFile}'`);

    // Choose rhythm-responsive pause between speakers
    let pauseFile = silenceNorm;
    let pauseSeconds = 0.18;
    if (turn.text.endsWith('?') || turn.emotion === 'thoughtful') {
      pauseFile = silenceSlow;
      pauseSeconds = 0.40;
    } else if (turn.text.endsWith('—') || turn.text.endsWith('-') || isFast) {
      pauseFile = silenceFast;
      pauseSeconds = 0.08;
    }

    concatListLines.push(`file '${pauseFile}'`);
    currentTime += duration + pauseSeconds;
  }

  // Step 4: Stitch together into final MP3 with ffmpeg
  const concatManifest = path.join(tmpDir, 'manifest.txt');
  fs.writeFileSync(concatManifest, concatListLines.join('\n'), 'utf8');

  const finalMp3Path = path.join(PODCASTS_DIR, `${episodeId}.mp3`);
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatManifest,
    '-c:a',
    'libmp3lame',
    '-b:a',
    '192k',
    '-ar',
    '44100',
    finalMp3Path,
  ]);

  const totalDuration = Math.round(currentTime);

  // Clean up tmp files
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch (err) {
    console.error('Failed to clean up podcast tmp dir:', err);
  }

  const episode: PodcastEpisode = {
    id: episodeId,
    runId: options.runId,
    topic,
    title: script.title,
    subtitle: script.subtitle,
    audioUrl: `/api/podcast/${episodeId}/audio`,
    durationSeconds: totalDuration,
    engine,
    alexVoice,
    samVoice,
    createdAt: new Date().toISOString(),
    dialogue: processedDialogue,
    showNotes: script.showNotes,
  };

  saveEpisode(episode);
  return episode;
}

export async function generateAllTopicPodcasts(options: {
  runId: string;
  draft: LinkedInDraft;
  papers: PaperItem[];
  engine?: PodcastEngine;
  alexVoice?: string;
  samVoice?: string;
}): Promise<PodcastEpisode[]> {
  const topics = getTopicsForPapers(options.papers);
  const created: PodcastEpisode[] = [];

  // Generate deep-dive episodes for each specific topic first
  const deepDiveTopics = topics.filter((t) => t.id !== 'All Topics');
  for (const t of deepDiveTopics) {
    try {
      const ep = await generatePodcastEpisode({
        ...options,
        topic: t.id,
      });
      created.push(ep);
    } catch (err) {
      console.error(`Failed to generate episode for topic "${t.id}":`, err);
    }
  }

  // Then generate the executive all-topics roundup
  try {
    const roundupEp = await generatePodcastEpisode({
      ...options,
      topic: 'All Topics',
    });
    created.unshift(roundupEp);
  } catch (err) {
    console.error('Failed to generate roundup episode:', err);
  }

  return created;
}
