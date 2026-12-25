import { describe, expect, it } from 'vitest';
import { AVAILABLE_GEMINI_MODELS, getSettings, updateSettings } from '../server/config.ts';

describe('server/config', () => {
  it('exposes available Gemini models', () => {
    expect(AVAILABLE_GEMINI_MODELS).toContain('gemini-3.8-flash');
    expect(AVAILABLE_GEMINI_MODELS).toContain('gemini-2.5-flash');
  });

  it('masks sensitive secrets in getSettings', () => {
    process.env['GEMINI_API_KEY'] = 'AIzaSy1234567890abcdefghijklmnopqr';
    const settings = getSettings();
    expect(settings.geminiApiKeyConfigured).toBe(true);
    expect(settings.geminiApiKeyMasked).toContain('••••');
    expect(settings.geminiApiKeyMasked).not.toBe('AIzaSy1234567890abcdefghijklmnopqr');
  });

  it('defaults models to gemini-3.8-flash', () => {
    delete process.env['GEMINI_SCOUT_MODEL'];
    delete process.env['GEMINI_CURATOR_MODEL'];
    delete process.env['GEMINI_DRAFTER_MODEL'];
    const settings = getSettings();
    expect(settings.scoutModel).toBe('gemini-3.8-flash');
    expect(settings.curatorModel).toBe('gemini-3.8-flash');
    expect(settings.drafterModel).toBe('gemini-3.8-flash');
  });

  it('updates in-memory environment variables safely', () => {
    updateSettings({
      scoutModel: 'gemini-3.8-flash',
      curatorModel: 'gemini-3.8-flash',
      drafterModel: 'gemini-3.8-flash',
    });
    expect(process.env['GEMINI_SCOUT_MODEL']).toBe('gemini-3.8-flash');
    expect(process.env['GEMINI_CURATOR_MODEL']).toBe('gemini-3.8-flash');
    expect(process.env['GEMINI_DRAFTER_MODEL']).toBe('gemini-3.8-flash');
  });
});
