import { useSyncExternalStore } from 'react';

/**
 * The interface is written in Polish, and the Polish text is the key: a text
 * without an English entry stays Polish instead of showing a code name.
 */
export type Lang = 'pl' | 'en';

const STORAGE_KEY = 'akademia_lang';
const listeners = new Set<() => void>();
let lang: Lang = 'pl';
let english: Record<string, string> = {};

export const getLang = () => lang;

/** Locale for dates and numbers. English uses the day-month order common in Poland. */
export const locale = () => (lang === 'en' ? 'en-GB' : 'pl-PL');

/** Text in the chosen language; `{0}`, `{1}` are replaced with the values. */
export function t(text: string, ...values: unknown[]): string {
  const found = lang === 'en' && Object.hasOwn(english, text) ? english[text] : text;
  return values.length === 0 ? found : found.replace(/\{(\d)\}/g, (_, i) => String(values[Number(i)] ?? ''));
}

export async function setLang(next: Lang) {
  // The English texts load only for people who use them.
  if (next === 'en') english = (await import('./en.ts')).en;
  lang = next;
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  listeners.forEach((notify) => notify());
}

export async function loadSavedLang() {
  try {
    if (localStorage.getItem(STORAGE_KEY) === 'en') await setLang('en');
  } catch {
    // No storage or no connection: Polish is always available.
  }
}

/** Re-renders the component, and what it draws, when the language changes. */
export function useLang(): Lang {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    getLang
  );
}
