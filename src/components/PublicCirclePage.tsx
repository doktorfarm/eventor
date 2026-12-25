import React, { useEffect, useState } from 'react';
import { getCirclePage } from '../lib/firestoreService';
import type { CirclePage } from '../types';
import { StnLink } from './StnLink';
import { t, useLang } from '../lib/i18n';
import { CirclePageView } from './CirclePageView';
import { LanguageSwitch } from './LanguageSwitch';

/** `/kolo/{slug}`: a circle's page as visitors see it, without signing in. */
export const PublicCirclePage: React.FC<{ slug: string }> = ({ slug }) => {
  useLang();
  const [page, setPage] = useState<CirclePage | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading');

  useEffect(() => {
    getCirclePage(slug)
      .then((found) => {
        setPage(found);
        setState(found ? 'ready' : 'missing');
        if (found) document.title = `${found.name} · AkademiaOS`;
      })
      .catch(() => setState('failed'));
  }, [slug]);

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 shrink-0">
        <a href="/" className="font-display text-base font-bold">AkademiaOS</a>
        <LanguageSwitch />
      </div>
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6"><StnLink className="text-blue-800 dark:text-blue-300" /></div>
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pb-10">
        {state === 'loading' && <p className="text-sm text-slate-600 dark:text-slate-300">{t('Wczytywanie strony...')}</p>}
        {(state === 'missing' || state === 'failed') && (
          <div className="bg-white dark:bg-card rounded-xl p-8 sm:p-12 space-y-3">
            <h1 className="font-display text-2xl font-extrabold">
              {state === 'missing' ? t('Tej strony nie ma lub nie jest jeszcze opublikowana') : t('Nie udało się wczytać strony')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {state === 'missing' ? t('Sprawdź adres albo zapytaj koło o aktualny link.') : t('Sprawdź internet i odśwież stronę.')}
            </p>
          </div>
        )}
        {state === 'ready' && page && <CirclePageView page={page} applyHref={`/#/circles/${page.circleId}`} />}
      </main>
      <footer className="w-full max-w-6xl mx-auto px-4 sm:px-6 pb-8 text-sm text-slate-600 dark:text-slate-300">
        <a href="/#/circles" className="underline underline-offset-4">{t('Załóż konto swojego koła')}</a>
      </footer>
    </div>
  );
};
