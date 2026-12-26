import { describe, expect, it } from 'vitest';
import { KOKORO_VOICES, EDGE_VOICES, getEpisodeById, listEpisodesForRun } from '../server/podcastService.ts';

describe('podcastService', () => {
  it('exposes Kokoro and Edge-TTS voice options', () => {
    expect(KOKORO_VOICES.alex.length).toBeGreaterThan(0);
    expect(KOKORO_VOICES.sam.length).toBeGreaterThan(0);
    expect(EDGE_VOICES.alex.length).toBeGreaterThan(0);
    expect(EDGE_VOICES.sam.length).toBeGreaterThan(0);
  });

  it('contains expected default voices', () => {
    expect(KOKORO_VOICES.alex.some((v) => v.id === 'am_michael')).toBe(true);
    expect(KOKORO_VOICES.sam.some((v) => v.id === 'af_heart')).toBe(true);
    expect(EDGE_VOICES.alex.some((v) => v.id === 'en-US-GuyNeural')).toBe(true);
    expect(EDGE_VOICES.sam.some((v) => v.id === 'en-US-JennyNeural')).toBe(true);
  });

  it('returns null for non-existent episode', () => {
    const episode = getEpisodeById('non_existent_id');
    expect(episode).toBeNull();
  });

  it('returns empty array for non-existent run episodes', () => {
    const episodes = listEpisodesForRun('non_existent_run_id');
    expect(Array.isArray(episodes)).toBe(true);
    expect(episodes.length).toBe(0);
  });
});
