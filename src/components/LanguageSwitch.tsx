import React from 'react';
import { setLang, t, useLang, type Lang } from '../lib/i18n';

const LANGUAGES: { id: Lang; name: string }[] = [
  { id: 'pl', name: 'Polski' },
  { id: 'en', name: 'English' },
];

/** PL / EN switch. `onDark` is for the blue sign-in screen. */
export const LanguageSwitch: React.FC<{ onDark?: boolean }> = ({ onDark }) => {
  const lang = useLang();
  return (
    <div
      role="group"
      aria-label={t('Język interfejsu')}
      className={`inline-flex p-0.5 rounded-full shrink-0 ${onDark ? 'ring-1 ring-white/50' : 'bg-white dark:bg-card'}`}
    >
      {LANGUAGES.map(({ id, name }) => {
        const active = id === lang;
        const colours = onDark
          ? active ? 'bg-white text-blue-700' : 'text-white hover:bg-white/15'
          : active ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white';
        return (
          <button
            key={id}
            type="button"
            lang={id}
            title={name}
            aria-label={name}
            aria-pressed={active}
            onClick={() => void setLang(id)}
            className={`min-w-9 px-2.5 py-1.5 text-xs font-semibold rounded-full uppercase ${colours}`}
          >
            {id}
          </button>
        );
      })}
    </div>
  );
};
