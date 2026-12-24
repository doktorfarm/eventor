import { useSyncExternalStore } from 'react';

/**
 * The service worker answers from its cache, so the first visit after a
 * publication would show the previous version. This module loads the new one as
 * soon as it is ready: at once if nobody has touched the page yet, otherwise
 * after a click, so that no half-filled form is lost.
 */
const CHECK_EVERY = 60 * 60 * 1000;
const RELOAD_KEY = 'akademia_reloaded_at';

let ready = false;
let touched = false;
const listeners = new Set<() => void>();

const inUse = () => touched || document.activeElement instanceof HTMLIFrameElement;

/** Reload after a missing file, but never in a loop. */
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) ?? 0) < 30_000) return;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return;
  }
  window.location.reload();
}

export function watchForUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  for (const type of ['pointerdown', 'keydown', 'input']) {
    window.addEventListener(type, () => (touched = true), { capture: true, once: true, passive: true });
  }

  // On the very first visit a worker takes over too, but nothing is out of date.
  let hadWorker = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadWorker) {
      hadWorker = true;
      return;
    }
    if (!inUse()) return window.location.reload();
    ready = true;
    listeners.forEach((notify) => notify());
  });

  // A module file of the previous version is gone from the server after a publication.
  window.addEventListener('vite:preloadError', () => {
    if (navigator.onLine) reloadOnce();
  });

  const start = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      let checked = Date.now();
      const check = () => {
        checked = Date.now();
        registration.update().catch(() => undefined); // Offline: the next check will do.
      };
      window.setInterval(check, CHECK_EVERY);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - checked > 60_000) check();
      });
    } catch {
      // Without a worker the page always comes straight from the server.
    }
  };
  if (document.readyState === 'complete') void start();
  else window.addEventListener('load', () => void start(), { once: true });
}

/** True when a new version waits for the person to reload the page. */
export const useUpdateReady = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => ready
  );
