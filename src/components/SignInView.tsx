import React, { useState } from 'react';
import { GraduationCap, University } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { t } from '../lib/i18n';
import { LanguageSwitch } from './LanguageSwitch';
import { StnLink } from './StnLink';

/** Closing Google's window is a change of mind, not a failure. */
const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

/**
 * All that signed-out people see. The STN site is the home page and links here (#/logowanie).
 * Google's window needs a click on this page, browsers block it when it opens by itself.
 */
export const SignInView: React.FC = () => {
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const signIn = async () => {
    setFailed(false);
    setBusy(true);
    try {
      await login();
    } catch (err) {
      console.warn('Sign-in:', err);
      setFailed(!CANCELLED.includes((err as { code?: string }).code ?? ''));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="intro min-h-screen text-white flex flex-col">
      <header className="w-full max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-4">
        <StnLink />
        <LanguageSwitch onDark />
      </header>
      <main className="flex-1 grid place-items-center px-5 pt-6 pb-24">
        <div className="w-full max-w-md bg-white dark:bg-card text-slate-900 dark:text-white rounded-[32px] p-7 sm:p-10">
          <p className="flex items-center gap-2.5 font-display text-lg font-bold">
            <span className="grid place-items-center w-10 h-10 rounded-[12px] bg-blue-700 text-white">
              <GraduationCap className="w-5 h-5" />
            </span>
            AkademiaOS
          </p>
          <h1 className="mt-8 font-display text-3xl sm:text-4xl font-extrabold leading-tight">{t('Zaloguj się')}</h1>
          <p className="mt-3 text-slate-700 dark:text-slate-200 leading-relaxed">
            {t('Użyj swojego konta Google. Nie potrzebujesz osobnego hasła.')}
          </p>
          {failed && (
            <p role="alert" className="mt-5 p-3.5 text-sm text-red-800 bg-red-50 rounded-lg">
              {t('Nie udało się dokończyć logowania kontem Google. Spróbuj ponownie.')}
            </p>
          )}
          <button
            type="button"
            onClick={() => void signIn()}
            disabled={busy}
            className="mt-7 w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-full"
          >
            <University className="w-5 h-5" />
            {busy ? t('Logowanie...') : t('Zaloguj się kontem Google')}
          </button>
          <p className="mt-6 text-slate-700 dark:text-slate-200">
            {t('Nie masz konta?')}{' '}
            <a href="#/rejestracja" className="inline-block py-2 font-semibold text-blue-700 dark:text-blue-400 underline underline-offset-4 hover:no-underline">
              {t('Zarejestruj się')}
            </a>
          </p>
        </div>
      </main>
    </div>
  );
};
