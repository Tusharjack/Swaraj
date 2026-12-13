import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { api } from '../services/api';

/**
 * Installed app version.
 * Keep this in sync with android/app/build.gradle → versionName.
 */
export const APP_VERSION = '2.10';

const STORE_URL = 'https://play.google.com/store/apps/details?id=com.swaraj.realestate';

/** Compare dotted versions — returns true when `a` is older than `b`. */
function isOlder(a: string, b: string): boolean {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x < y) return true;
    if (x > y) return false;
  }
  return false;
}

/** Open the store link (works on web + Capacitor Android). */
function openStore(url: string) {
  try {
    const opened = window.open(url, '_system');
    if (!opened) window.location.href = url;
  } catch {
    window.location.href = url;
  }
}

interface Notice {
  url: string;
  message: string;
  version: string;
  force: boolean;
}

/**
 * Admin-controlled "update your app" prompt. Reads platform_settings and shows
 * either a dismissible banner or a blocking modal when the installed version is
 * behind the latest published version. Controlled from Admin → App Update.
 */
export const AppUpdateNotice: React.FC = () => {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const s = await api.getPlatformSettings();
        if (!alive || !s.app_update_enabled) return;

        const latest = (s.latest_app_version || '').trim();
        // If no version is set, treat it as a manual broadcast to everyone.
        const outdated = latest ? isOlder(APP_VERSION, latest) : true;
        if (!outdated) return;

        const force = Boolean(s.force_app_update);
        const key = `SWARAJ_APP_UPDATE_DISMISSED_${latest || 'all'}`;
        if (!force && localStorage.getItem(key) === 'true') return;

        setNotice({
          url: s.app_update_url || STORE_URL,
          message:
            s.app_update_message ||
            'A new version of IndoProperty is available. Please update to get the best experience.',
          version: latest,
          force,
        });
      } catch (e) {
        console.warn('[AppUpdate] failed to load update notice', e);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!notice || dismissed) return null;

  const handleUpdate = () => openStore(notice.url);

  const handleDismiss = () => {
    if (notice.force) return; // blocking — cannot dismiss
    localStorage.setItem(`SWARAJ_APP_UPDATE_DISMISSED_${notice.version || 'all'}`, 'true');
    setDismissed(true);
  };

  // ── Blocking modal (force update) ──
  if (notice.force) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
        <div className="w-full max-w-sm bg-white rounded-3xl p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center mx-auto shadow-lg shadow-purple-200">
            <Download className="w-8 h-8 text-white" />
          </div>
          <h3 className="mt-4 text-lg font-black text-slate-900">Update Required</h3>
          {notice.version && (
            <p className="text-[11px] font-bold text-purple-600 mt-0.5">Version {notice.version}</p>
          )}
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{notice.message}</p>
          <button
            onClick={handleUpdate}
            className="mt-5 w-full py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold text-sm shadow-lg shadow-purple-200 hover:opacity-95 active:scale-[0.99] transition flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" /> Update Now
          </button>
        </div>
      </div>
    );
  }

  // ── Dismissible banner ──
  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none">
      <div className="pointer-events-auto max-w-md mx-auto bg-slate-900 text-white rounded-2xl p-3.5 shadow-2xl border border-slate-700 flex items-center gap-3 animate-in slide-in-from-bottom duration-300 mb-16 md:mb-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shrink-0">
          <Download className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold leading-tight">
            {notice.version ? `Update available (v${notice.version})` : 'Update available'}
          </p>
          <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">{notice.message}</p>
        </div>
        <button
          onClick={handleUpdate}
          className="shrink-0 px-3.5 py-2 rounded-xl bg-white text-slate-900 font-bold text-xs hover:bg-slate-100 transition"
        >
          Update
        </button>
        <button
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-700 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
