import { useEffect, useState } from 'react';

/* ------------------------------------------------------------------
 * Installable app (PWA) helpers
 * - captures the browser's install prompt (Chrome, Edge, Android…)
 * - detects iPhone/iPad, where installation is manual (Share → Add to Home Screen)
 * - asks the browser to keep the local database (persistent storage)
 * ------------------------------------------------------------------ */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

export const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    const mq = window.matchMedia('(display-mode: standalone)');
    mq.addEventListener?.('change', l);
    return () => {
      listeners.delete(l);
      mq.removeEventListener?.('change', l);
    };
  }, []);
  const installed = isStandalone();
  return {
    installed,
    canPrompt: !!deferred && !installed,
    ios: isIOS() && !installed,
    install: async () => {
      if (!deferred) return false;
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      notify();
      return outcome === 'accepted';
    },
  };
}

/** Asks the browser not to evict the plant database under storage pressure. */
export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export function useStorageStatus() {
  const [state, setState] = useState<{ persisted: boolean | null; usedMB: number | null }>({ persisted: null, usedMB: null });
  useEffect(() => {
    (async () => {
      try {
        const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
        const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
        setState({ persisted, usedMB: est?.usage != null ? Math.round((est.usage / 1048576) * 10) / 10 : null });
      } catch {
        /* ignore */
      }
    })();
  }, []);
  return state;
}
