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
    { id: 'am_echo', label: 'Echo (Clear & Articulate)' },
    { id: 'am_eric', label: 'Eric (Conversational Tech Host)' },
    { id: 'am_liam', label: 'Liam (Smooth Systems Lead)' },
    { id: 'am_onyx', label: 'Onyx (Deep & Authoritative)' },
    { id: 'am_puck', label: 'Puck (Dynamic & Fast-Paced)' },
    { id: 'bm_george', label: 'George (British Principal Architect)' },
    { id: 'bm_daniel', label: 'Daniel (British Classic Broadcaster)' },
    { id: 'bm_lewis', label: 'Lewis (British Academic Specialist)' },
  ],
  sam: [
    { id: 'af_heart', label: 'Heart (Natural, Expressive)' },
    { id: 'af_bella', label: 'Bella (Incisive & Clear)' },
    { id: 'af_sarah', label: 'Sarah (Energetic & Sharp)' },
    { id: 'af_nicole', label: 'Nicole (Confident & Polished)' },
    { id: 'af_sky', label: 'Sky (Bright & Analytical)' },
    { id: 'af_alloy', label: 'Alloy (Modern & Direct)' },
    { id: 'af_nova', label: 'Nova (Deep Research Fellow)' },
    { id: 'af_jessica', label: 'Jessica (Measured & Professional)' },
    { id: 'bf_emma', label: 'Emma (British Research Specialist)' },
    { id: 'bf_isabella', label: 'Isabella (British Analytical Precision)' },
    { id: 'bf_alice', label: 'Alice (British Academic Fellow)' },
    { id: 'bf_lily', label: 'Lily (British Warm & Engaging)' },
  ],
};

export const EDGE_VOICES = {
  alex: [
    { id: 'en-US-GuyNeural', label: 'Guy (US Broadcast Host)' },
    { id: 'en-US-AndrewNeural', label: 'Andrew (US Conversational & Natural)' },
    { id: 'en-US-ChristopherNeural', label: 'Christopher (Authoritative CTO)' },
    { id: 'en-US-EricNeural', label: 'Eric (Casual Tech Lead)' },
    { id: 'en-US-RogerNeural', label: 'Roger (Deep Resonant Engineer)' },
    { id: 'en-US-BrianNeural', label: 'Brian (Crisp Technical Speaker)' },
    { id: 'en-GB-RyanNeural', label: 'Ryan (British Tech Host)' },
    { id: 'en-GB-ThomasNeural', label: 'Thomas (British Principal Architect)' },
    { id: 'en-CA-LiamNeural', label: 'Liam (Canadian Systems Lead)' },
    { id: 'en-AU-WilliamNeural', label: 'William (Australian Infrastructure Lead)' },
    { id: 'en-IN-PrabhatNeural', label: 'Prabhat (Global Enterprise Architect)' },
  ],
  sam: [
    { id: 'en-US-JennyNeural', label: 'Jenny (US Analytical & Crisp)' },
    { id: 'en-US-AvaNeural', label: 'Ava (US Expressive & Engaging)' },
    { id: 'en-US-EmmaNeural', label: 'Emma (US Deep Research Host)' },
    { id: 'en-US-AnaNeural', label: 'Ana (US Fast-Paced & Sharp)' },
    { id: 'en-US-MichelleNeural', label: 'Michelle (US Technical Interviewer)' },
    { id: 'en-GB-SoniaNeural', label: 'Sonia (British Research Specialist)' },
    { id: 'en-GB-LibbyNeural', label: 'Libby (British Warm & Analytical)' },
    { id: 'en-GB-MaisieNeural', label: 'Maisie (British Tech Journalist)' },
    { id: 'en-CA-ClaraNeural', label: 'Clara (Canadian Data Scientist)' },
    { id: 'en-AU-NatashaNeural', label: 'Natasha (Australian Quantum Specialist)' },
    { id: 'en-IN-NeerjaNeural', label: 'Neerja (Global AI Researcher)' },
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

  // Step 2: Generate natural stereo pause files for rhythm transitions
  const silenceFast = path.join(tmpDir, 'silence_fast.wav');
  const silenceNorm = path.join(tmpDir, 'silence_norm.wav');
  const silenceSlow = path.join(tmpDir, 'silence_slow.wav');

  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', '0.04', '-acodec', 'pcm_s16le', silenceFast]);
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', '0.16', '-acodec', 'pcm_s16le', silenceNorm]);
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', '0.36', '-acodec', 'pcm_s16le', silenceSlow]);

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
    const turnRaw = path.join(tmpDir, `${turnId}_raw.${turnExt}`);
    const turnStaged = path.join(tmpDir, `${turnId}_staged.wav`);

    // Modulate speed based on emotion and pacing
    const isFast = turn.pacing === 'fast' || turn.emotion === 'excited' || turn.emotion === 'urgent';
    const isSlow = turn.pacing === 'slow' || turn.emotion === 'thoughtful' || turn.emotion === 'skeptical';
    const speed = isFast ? 1.10 : isSlow ? 0.92 : 1.0;
    const edgeRate = isFast ? '+10%' : isSlow ? '-8%' : '+0%';

    if (engine === 'kokoro') {
      try {
        const audio = await kokoroTts.generate(turn.text, { voice: speakerVoice, speed });
        audio.save(turnRaw);
      } catch (err) {
        console.warn(`Kokoro failed on turn ${i}, falling back to EdgeTTS:`, err);
        const { EdgeTTS } = await import('node-edge-tts');
        const fallbackVoice = turn.speaker === 'Alex' ? 'en-US-GuyNeural' : 'en-US-JennyNeural';
        const edge = new EdgeTTS({ voice: fallbackVoice, rate: edgeRate });
        await edge.ttsPromise(turn.text, turnRaw);
      }
    } else {
      const { EdgeTTS } = await import('node-edge-tts');
      const edge = new EdgeTTS({ voice: speakerVoice, rate: edgeRate });
      await edge.ttsPromise(turn.text, turnRaw);
    }

    const rawDuration = getAudioDuration(turnRaw);

    // Spatial soundstage placement:
    // Alex sitting on Left (-12%), Sam sitting on Right (+12%)
    // Apply micro-fades at edges to eliminate digital clicks
    const panFilter =
      turn.speaker === 'Alex'
        ? 'pan=stereo|c0=0.88*c0|c1=0.68*c0'
        : 'pan=stereo|c0=0.68*c0|c1=0.88*c0';

    const safeFadeOutStart = Math.max(0, rawDuration - 0.025);
    const audioFilters = `${panFilter},afade=t=in:ss=0:d=0.015,afade=t=out:st=${safeFadeOutStart.toFixed(3)}:d=0.025`;

    execFileSync('ffmpeg', [
      '-y',
      '-i', turnRaw,
      '-af', audioFilters,
      '-ar', '44100',
      '-ac', '2',
      turnStaged,
    ]);

    const duration = getAudioDuration(turnStaged);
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

    concatListLines.push(`file '${turnStaged}'`);

    // Choose rhythm-responsive pause between speakers:
    // Snappy 0.04s cut-in for interruptions / staccato volleys
    // Contemplative 0.36s pause for questions or thoughtful scrutiny
    // Crisp 0.16s for normal conversational turns
    let pauseFile = silenceNorm;
    let pauseSeconds = 0.16;
    if (turn.text.endsWith('?') || turn.emotion === 'thoughtful' || turn.emotion === 'skeptical') {
      pauseFile = silenceSlow;
      pauseSeconds = 0.36;
    } else if (
      turn.text.endsWith('—') ||
      turn.text.endsWith('-') ||
      isFast ||
      turn.text.startsWith('Wait') ||
      turn.text.startsWith('No') ||
      turn.text.startsWith('Exactly')
    ) {
      pauseFile = silenceFast;
      pauseSeconds = 0.04;
    }

    concatListLines.push(`file '${pauseFile}'`);
    currentTime += duration + pauseSeconds;
  }

  // Step 4: Stitch dialogue turns, mix subtle analog studio room tone bed, and run Broadcast Mastering Chain
  const concatManifest = path.join(tmpDir, 'manifest.txt');
  fs.writeFileSync(concatManifest, concatListLines.join('\n'), 'utf8');

  const speechRaw = path.join(tmpDir, 'speech_raw.wav');
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatManifest,
    '-c:a',
    'pcm_s16le',
    '-ar',
    '44100',
    '-ac',
    '2',
    speechRaw,
  ]);

  const speechDuration = getAudioDuration(speechRaw);
  const totalSecs = Math.max(1, Math.ceil(speechDuration) + 1);

  // Generate subtle continuous pink-noise room tone bed (-54dB) to eliminate eerie digital zero silence
  const roomToneFile = path.join(tmpDir, 'room_tone.wav');
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    `anoisesrc=d=${totalSecs}:color=pink:amplitude=0.0008,lowpass=f=2200,volume=-54dB`,
    '-ar',
    '44100',
    '-ac',
    '2',
    roomToneFile,
  ]);

  // Master via FFmpeg complex filter:
  // 1. Layer room tone under dialogue
  // 2. High-pass filter at 75Hz (removes synthetic rumble/clicks)
  // 3. Gentle compressor for podcast vocal warmth
  // 4. EBU R128 international broadcast standard loudness normalization (-16 LUFS)
  const finalMp3Path = path.join(PODCASTS_DIR, `${episodeId}.mp3`);
  const masteringFilter = [
    '[0:a][1:a]amix=inputs=2:duration=first:weights=1.0 0.12[mixed]',
    '[mixed]highpass=f=75,lowpass=f=16500,acompressor=threshold=-20dB:ratio=2.5:attack=15:release=120:makeup=2dB,loudnorm=I=-16:TP=-1.5:LRA=11[mastered]',
  ].join(';');

  execFileSync('ffmpeg', [
    '-y',
    '-i',
    speechRaw,
    '-i',
    roomToneFile,
    '-filter_complex',
    masteringFilter,
    '-map',
    '[mastered]',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '192k',
    '-ar',
    '44100',
    finalMp3Path,
  ]);

  const totalDuration = Math.round(speechDuration);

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
