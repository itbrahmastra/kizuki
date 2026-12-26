import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Key,
  Link as LinkIcon,
  Loader2,
  Monitor,
  Moon,
  RefreshCw,
  Save,
  Server,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { AppSettings, SettingsUpdatePayload } from '../shared/types.ts';
import { copyTextReliable } from '../utils/formatting.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../utils/theme.ts';

interface SettingsViewProps {
  onSettingsSaved?: () => void;
}

export function SettingsView({ onSettingsSaved }: SettingsViewProps) {
  const [currentTheme, setCurrentTheme] = useState<ThemeMode>(getInitialTheme);

  const handleThemeChange = (mode: ThemeMode) => {
    setCurrentTheme(mode);
    applyTheme(mode);
  };
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [scoutModel, setScoutModel] = useState('gemini-3.8-flash');
  const [curatorModel, setCuratorModel] = useState('gemini-3.8-flash');
  const [drafterModel, setDrafterModel] = useState('gemini-3.8-flash');
  const [appUrl, setAppUrl] = useState('http://localhost:3000');
  const [linkedInClientId, setLinkedInClientId] = useState('');
  const [linkedInClientSecret, setLinkedInClientSecret] = useState('');
  const [showClientSecret, setShowClientSecret] = useState(false);

  // Test state
  const [testingApiKey, setTestingApiKey] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [copiedRedirectUri, setCopiedRedirectUri] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/settings');
      const text = await resp.text();
      let data: { settings?: AppSettings; availableModels?: string[]; error?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        // empty or non-json
      }
      if (!resp.ok || !data.settings) {
        throw new Error(data.error || `Failed to load settings (${resp.status}).`);
      }
      setSettings(data.settings);
      setAvailableModels(data.availableModels || []);
      setScoutModel(data.settings.scoutModel);
      setCuratorModel(data.settings.curatorModel);
      setDrafterModel(data.settings.drafterModel);
      setAppUrl(data.settings.appUrl);
      setLinkedInClientId(data.settings.linkedInClientId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaveSuccess(false);

    const payload: SettingsUpdatePayload = {
      scoutModel,
      curatorModel,
      drafterModel,
      appUrl,
      linkedInClientId,
    };

    if (geminiApiKey.trim()) {
      payload.geminiApiKey = geminiApiKey.trim();
    }
    if (linkedInClientSecret.trim()) {
      payload.linkedInClientSecret = linkedInClientSecret.trim();
    }

    try {
      const resp = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const text = await resp.text();
      let data: { settings?: AppSettings; error?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        // empty or non-json
      }

      if (!resp.ok || !data.settings) {
        throw new Error(data.error || `Failed to update settings (${resp.status}).`);
      }

      setSettings(data.settings);
      setGeminiApiKey('');
      setLinkedInClientSecret('');
      setSaveSuccess(true);
      onSettingsSaved?.();
      window.setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestApiKey = async () => {
    setTestingApiKey(true);
    setTestResult(null);
    try {
      const resp = await fetch('/api/settings/test-gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: geminiApiKey.trim() || undefined,
          model: scoutModel,
        }),
      });
      const text = await resp.text();
      let data: { ok?: boolean; error?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        // empty or non-json
      }
      if (data.ok) {
        setTestResult({ ok: true, message: 'Gemini API Key and Model verified successfully!' });
      } else {
        setTestResult({ ok: false, message: data.error || 'Connection failed.' });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Network test error.',
      });
    } finally {
      setTestingApiKey(false);
    }
  };

  const redirectUri = `${appUrl.replace(/\/+$/, '')}/auth/callback`;

  const handleCopyRedirectUri = async () => {
    const ok = await copyTextReliable(redirectUri);
    if (ok) {
      setCopiedRedirectUri(true);
      window.setTimeout(() => setCopiedRedirectUri(false), 1800);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#0A66C2] mx-auto" />
        <p className="text-sm text-slate-500">Loading system settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
          System Settings &amp; Environment
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Configure runtime API keys, Gemini model assignments, server hosting URLs, and LinkedIn
          OAuth credentials. Changes are written to <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">.env</span> and apply to runtime immediately.
        </p>
      </div>

      {saveSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-center gap-3 text-sm text-emerald-800">
          <Check className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>Settings saved and applied to live runtime environment successfully.</span>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 flex items-center gap-3 text-sm text-rose-800">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        {/* Gemini AI Configuration */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-slate-900">Gemini AI Engine</h2>
            </div>
            {settings?.geminiApiKeyConfigured ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Key Configured
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                Missing Key
              </span>
            )}
          </div>

          <div className="p-6 space-y-6">
            {/* Gemini API Key */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700">
                  Google GenAI API Key (GEMINI_API_KEY)
                </label>
                {settings?.geminiApiKeyConfigured && (
                  <span className="text-xs text-slate-400 font-mono">
                    Current: {settings.geminiApiKeyMasked}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder={
                    settings?.geminiApiKeyConfigured
                      ? '•••••••••••••••••••••••••••••••• (Leave blank to keep unchanged)'
                      : 'AIzaSy...'
                  }
                  className="w-full pl-3 pr-20 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center justify-between pt-1">
                <p className="text-xs text-slate-500">
                  Required for parallel research scouting with live Google Search Grounding and article drafting.
                </p>
                <button
                  type="button"
                  disabled={testingApiKey || (!geminiApiKey && !settings?.geminiApiKeyConfigured)}
                  onClick={() => void handleTestApiKey()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  {testingApiKey ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  Test Connection
                </button>
              </div>

              {testResult && (
                <div
                  className={`mt-2 p-3 rounded-lg text-xs flex items-center gap-2 border ${
                    testResult.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {testResult.ok ? (
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>

            {/* Model Selections */}
            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider mb-4">
                Model Assignments
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Scout Model */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Research Scouts Model
                  </label>
                  <input
                    type="text"
                    list="available-models"
                    value={scoutModel}
                    onChange={(e) => setScoutModel(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
                  />
                  <p className="text-[11px] text-slate-500">
                    Runs net/sec and AI/quantum parallel scouts with Google Search tool.
                  </p>
                </div>

                {/* Curator Model */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Top 10 Curator Model
                  </label>
                  <input
                    type="text"
                    list="available-models"
                    value={curatorModel}
                    onChange={(e) => setCuratorModel(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
                  />
                  <p className="text-[11px] text-slate-500">
                    Ranks breakthrough impact and strategic CTO relevance. Recommended: Pro model.
                  </p>
                </div>

                {/* Drafter Model */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    LinkedIn Drafter Model
                  </label>
                  <input
                    type="text"
                    list="available-models"
                    value={drafterModel}
                    onChange={(e) => setDrafterModel(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
                  />
                  <p className="text-[11px] text-slate-500">
                    Drafts LinkedIn feed post, Pulse article, and handles feedback revisions.
                  </p>
                </div>
              </div>

              <datalist id="available-models">
                {availableModels.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>

              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-slate-400">Quick presets:</span>
                {availableModels.slice(0, 4).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setScoutModel(m);
                      setCuratorModel(m);
                      setDrafterModel(m);
                    }}
                    className="text-[11px] text-slate-600 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded transition-colors cursor-pointer font-mono"
                  >
                    All {m}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Application & URL Settings */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2.5">
            <Server className="w-4 h-4 text-sky-600" />
            <h2 className="text-sm font-semibold text-slate-900">Application &amp; Hosting URL</h2>
          </div>

          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Application Base URL (APP_URL)
              </label>
              <input
                type="url"
                value={appUrl}
                onChange={(e) => setAppUrl(e.target.value)}
                placeholder="http://localhost:3000"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] font-mono"
              />
              <p className="text-xs text-slate-500">
                Used for constructing valid OAuth callback redirects, self-referential links, and CORS origin checks.
              </p>
            </div>
          </div>
        </section>

        {/* LinkedIn OAuth 2.0 Credentials */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Key className="w-4 h-4 text-[#0A66C2]" />
              <h2 className="text-sm font-semibold text-slate-900">LinkedIn OAuth 2.0 Credentials</h2>
            </div>
            {settings?.linkedInClientSecretConfigured && settings?.linkedInClientId ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Configured
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
                Optional
              </span>
            )}
          </div>

          <div className="p-6 space-y-5">
            <p className="text-xs text-slate-600 leading-relaxed">
              To publish or schedule posts directly to your LinkedIn account, create a Developer App on the{' '}
              <a
                href="https://www.linkedin.com/developers/apps"
                target="_blank"
                rel="noreferrer"
                className="text-[#0A66C2] underline font-medium inline-flex items-center gap-1"
              >
                LinkedIn Developer Portal
                <ExternalLink className="w-3 h-3" />
              </a>{' '}
              with the <span className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">Share on LinkedIn</span> and <span className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">Sign In with LinkedIn using OpenID Connect</span> products.
            </p>

            {/* Redirect URI Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
              <span className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                Authorized Redirect URL to register in LinkedIn App
              </span>
              <div className="flex items-center gap-2">
                <code className="text-xs text-slate-800 bg-white border border-slate-200 px-2.5 py-1.5 rounded-md flex-1 font-mono truncate">
                  {redirectUri}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyRedirectUri()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer shrink-0"
                >
                  {copiedRedirectUri ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedRedirectUri ? 'Copied' : 'Copy URL'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Client ID (LINKEDIN_CLIENT_ID)
                </label>
                <input
                  type="text"
                  value={linkedInClientId}
                  onChange={(e) => setLinkedInClientId(e.target.value)}
                  placeholder="77xxxxxxxxxxxx"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">
                    Client Secret (LINKEDIN_CLIENT_SECRET)
                  </label>
                  {settings?.linkedInClientSecretConfigured && (
                    <span className="text-xs text-slate-400 font-mono">
                      Current: {settings.linkedInClientSecretMasked}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showClientSecret ? 'text' : 'password'}
                    value={linkedInClientSecret}
                    onChange={(e) => setLinkedInClientSecret(e.target.value)}
                    placeholder={
                      settings?.linkedInClientSecretConfigured
                        ? '•••••••••••••••• (Leave blank to keep unchanged)'
                        : 'WPL_AP1...'
                    }
                    className="w-full pl-3 pr-10 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowClientSecret((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    {showClientSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Appearance & Color Theme */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2.5">
            <Sun className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900">Appearance &amp; Interface Theme</h2>
          </div>

          <div className="p-6 space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Color Theme Preference
            </label>
            <div className="grid grid-cols-3 gap-3 max-w-sm">
              <button
                type="button"
                onClick={() => handleThemeChange('light')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                  currentTheme === 'light'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span>Light</span>
              </button>

              <button
                type="button"
                onClick={() => handleThemeChange('dark')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                  currentTheme === 'dark'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5 text-slate-400" />
                <span>Dark</span>
              </button>

              <button
                type="button"
                onClick={() => handleThemeChange('system')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                  currentTheme === 'system'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <Monitor className="w-3.5 h-3.5 text-slate-400" />
                <span>System</span>
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Kizuki adapts cleanly to dark mode across all research tables, cards, preview editors, and podcast audio players.
            </p>
          </div>
        </section>

        {/* Submit Bar */}
        <div className="flex items-center justify-end gap-3 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving Changes...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
}
