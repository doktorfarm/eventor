import React from 'react';
import { useUpdateReady } from '../lib/appUpdate';
import { t, useLang } from '../lib/i18n';

export const UpdateNotice: React.FC = () => {
  useLang();
  const ready = useUpdateReady();
  return (
    <div role="status" className="fixed inset-x-4 bottom-[calc(1rem+var(--tabs))] z-[60] flex justify-center pointer-events-none">
      {ready && (
        <div className="pointer-events-auto flex items-center gap-4 rounded-full bg-slate-900 dark:bg-blue-100 py-2 pl-5 pr-2 text-sm text-white dark:text-slate-900 shadow-lg">
          {t('Jest nowa wersja aplikacji.')}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 font-semibold rounded-full bg-white dark:bg-slate-900 text-slate-900 dark:text-white whitespace-nowrap"
          >
            {t('Odśwież stronę')}
          </button>
        </div>
      )}
    </div>
  );
};
