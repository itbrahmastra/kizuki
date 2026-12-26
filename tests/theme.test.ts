import { describe, expect, it } from 'vitest';
import { getInitialTheme, applyTheme, type ThemeMode } from '../src/utils/theme.ts';

describe('theme utils', () => {
  it('returns valid initial theme', () => {
    const theme = getInitialTheme();
    expect(['light', 'dark', 'system']).toContain(theme);
  });

  it('runs applyTheme without throwing in test environment', () => {
    expect(() => applyTheme('light')).not.toThrow();
    expect(() => applyTheme('dark')).not.toThrow();
    expect(() => applyTheme('system')).not.toThrow();
  });
});
