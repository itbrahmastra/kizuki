import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, LogOut, User } from 'lucide-react';
import type { AuthorProfile, LinkedInAuthStatus } from '../shared/types.ts';
import { isTrustedOAuthOrigin, safeHref } from '../utils/formatting.ts';

interface LinkedInAccountBarProps {
  authStatus: LinkedInAuthStatus | null;
  authorProfile: AuthorProfile;
  onUpdateAuthor: (patch: Partial<AuthorProfile>) => void;
  onRefreshAuth: () => Promise<void>;
}

export function LinkedInAccountBar({
  authStatus,
  authorProfile,
  onUpdateAuthor,
  onRefreshAuth,
}: LinkedInAccountBarProps) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        void onRefreshAuth();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(typeof event.data.error === 'string' ? event.data.error : 'Connection failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onRefreshAuth]);

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);
    try {
      const resp = await fetch('/api/auth/linkedin/url', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'LinkedIn OAuth is not yet configured.');
      }
      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setConnecting(false);
        setError('Please allow popups for this site to connect your LinkedIn account.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        void onRefreshAuth();
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'Unable to start LinkedIn OAuth.');
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    try {
      await fetch('/api/auth/linkedin/logout', {
        method: 'POST',
        credentials: 'include',
      });
      await onRefreshAuth();
    } catch {
      setError('Failed to disconnect LinkedIn session.');
    }
  };

  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback`
      : authStatus?.redirectUri || '/auth/callback';

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedUri(true);
      window.setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          {safeHref(authorProfile.avatarUrl) || authorProfile.avatarUrl.startsWith('/src/') ? (
            <img
              src={authorProfile.avatarUrl}
              alt={authorProfile.name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover bg-slate-200 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
              <User className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {authorProfile.name}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {authStatus?.connected
                ? `Connected via LinkedIn OAuth${authStatus.profile?.email ? ` · ${authStatus.profile.email}` : ''}`
                : 'Preview author · OAuth not connected'}
            </div>
          </div>
        </div>

        {authStatus?.connected ? (
          <button
            type="button"
            onClick={() => void handleDisconnect()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Disconnect
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleConnect()}
            disabled={connecting || !authStatus?.configured}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0A66C2] hover:bg-[#004182] disabled:bg-slate-300 disabled:text-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            {connecting ? 'Connecting…' : 'Connect LinkedIn'}
          </button>
        )}
      </div>

      {!authStatus?.connected && authStatus && !authStatus.configured && (
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <p className="text-xs text-slate-600 leading-relaxed">
            To publish directly via API, add{' '}
            <code className="font-mono text-[11px] text-slate-800 bg-slate-100 px-1 py-0.5 rounded">
              LINKEDIN_CLIENT_ID
            </code>{' '}
            and{' '}
            <code className="font-mono text-[11px] text-slate-800 bg-slate-100 px-1 py-0.5 rounded">
              LINKEDIN_CLIENT_SECRET
            </code>{' '}
            in <span className="font-medium text-slate-800">Settings &gt; Secrets</span>. Until then,
            approved drafts queue cleanly for one-click copy or export.
          </p>
          <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5">
            <span className="font-mono text-[11px] text-slate-600 truncate">{callbackUrl}</span>
            <button
              type="button"
              onClick={() => void handleCopyCallback()}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0A66C2] hover:text-[#004182] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedUri ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copiedUri ? 'Copied' : 'Copy URI'}
            </button>
          </div>
          <a
            href="https://www.linkedin.com/developers/apps"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0A66C2] transition-colors"
          >
            Open LinkedIn Developer Portal
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-2">
          {error}
        </p>
      )}

      <div className="pt-1">
        <button
          type="button"
          onClick={() => setEditingProfile((v) => !v)}
          className="text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
        >
          {editingProfile ? 'Done editing preview profile' : 'Customize preview header'}
        </button>
        {editingProfile && (
          <div className="mt-2.5 space-y-2 pt-2.5 border-t border-slate-100">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Display name</span>
              <input
                type="text"
                value={authorProfile.name}
                onChange={(e) => onUpdateAuthor({ name: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Headline</span>
              <input
                type="text"
                value={authorProfile.headline}
                onChange={(e) => onUpdateAuthor({ headline: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">
                Followers / audience label
              </span>
              <input
                type="text"
                value={authorProfile.followersLabel}
                onChange={(e) => onUpdateAuthor({ followersLabel: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2]"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
