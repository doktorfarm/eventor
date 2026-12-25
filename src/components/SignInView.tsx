import React, { useCallback, useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { sendConfirmation, sendPasswordReset } from '../lib/firebase';
import { completeEmail, isAllowedEmail } from '../lib/gumedEmail';
import { t } from '../lib/i18n';
import { LanguageSwitch } from './LanguageSwitch';
import { StnLink } from './StnLink';

/** Closing Google's window is a change of mind, not a failure. */
const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

const FIELD = 'w-full px-3.5 py-3 text-base rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950';
const PRIMARY = 'w-full inline-flex items-center justify-center px-6 py-3.5 font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-full';
const LINK = 'inline-block py-2 font-semibold text-blue-700 dark:text-blue-400 underline underline-offset-4 hover:no-underline';

const codeOf = (err: unknown) => (err as { code?: string }).code ?? '';

function explain(err: unknown): string {
  switch (codeOf(err)) {
    case 'app/not-gumed':
      return t('To konto nie ma adresu @gumed.edu.pl. Zaloguj się adresem uczelnianym.');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return t('Zły adres albo hasło. To hasło do AkademiaOS, nie do poczty ani Extranetu.');
    case 'auth/email-already-in-use':
      return t('Ten adres ma już konto. Zaloguj się albo ustaw nowe hasło.');
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return t('To hasło jest za słabe. Wybierz dłuższe.');
    case 'auth/too-many-requests':
      return t('Za dużo prób. Odczekaj kilka minut i spróbuj ponownie.');
    case 'auth/network-request-failed':
      return t('Brak połączenia z internetem. Spróbuj ponownie za chwilę.');
    default:
      return t('Coś poszło nie tak. Spróbuj ponownie za chwilę.');
  }
}

const Card: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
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
        <h1 className="mt-8 font-display text-3xl sm:text-4xl font-extrabold leading-tight">{title}</h1>
        {children}
      </div>
    </main>
  </div>
);

const Notes: React.FC<{ error: string | null; info: string | null }> = ({ error, info }) => (
  <>
    {error && <p role="alert" className="mt-5 p-3.5 text-sm text-red-800 bg-red-50 rounded-lg">{error}</p>}
    {info && <p role="status" className="mt-5 p-3.5 text-sm text-blue-900 bg-blue-50 rounded-lg">{info}</p>}
  </>
);

/**
 * All that signed-out people see: signing in (#/logowanie) or a new account (#/rejestracja).
 * The STN site is the home page and links here.
 */
export const SignInView: React.FC<{ newAccount: boolean }> = ({ newAccount }) => {
  const { login, loginWithGoogle, createAccount } = useAuth();
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      console.warn('Sign-in:', codeOf(err) || err);
      if (!CANCELLED.includes(codeOf(err))) setError(explain(err));
    } finally {
      setBusy(false);
    }
  };

  /** The full address, or null after telling the person what is wrong with it. */
  const gumedAddress = () => {
    const email = completeEmail(typed);
    if (isAllowedEmail(email)) return email;
    setInfo(null);
    setError(email ? t('Podaj adres kończący się na @gumed.edu.pl.') : t('Najpierw wpisz swój adres GUMed.'));
    return null;
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const email = gumedAddress();
    if (email) void run(() => (newAccount ? createAccount(email, password) : login(email, password)));
  };

  const forgot = () => {
    const email = gumedAddress();
    if (!email) return;
    void run(async () => {
      try {
        await sendPasswordReset(email);
      } catch (err) {
        // Do not reveal who has an account.
        if (codeOf(err) !== 'auth/user-not-found') throw err;
      }
      setInfo(t('Jeśli {0} ma konto, za chwilę przyjdzie tam link do ustawienia hasła. Sprawdź też spam.', email));
    });
  };

  return (
    <Card title={newAccount ? t('Zarejestruj się') : t('Zaloguj się')}>
      <p className="mt-3 text-slate-700 dark:text-slate-200 leading-relaxed">
        {newAccount
          ? t('Potrzebujesz tylko poczty GUMed. Wyślemy na nią link, który potwierdzi adres.')
          : t('Użyj adresu z poczty GUMed i hasła ustawionego w AkademiaOS.')}
      </p>
      <Notes error={error} info={info} />
      <form onSubmit={submit} className="mt-6 space-y-5">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">{t('Adres GUMed')}</span>
          <input type="text" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={128} placeholder="login@gumed.edu.pl" value={typed} onChange={(e) => setTyped(e.target.value)} className={FIELD} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">{newAccount ? t('Nowe hasło, co najmniej 8 znaków') : t('Hasło')}</span>
          <input type="password" autoComplete={newAccount ? 'new-password' : 'current-password'} required minLength={newAccount ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} className={FIELD} />
          {newAccount && (
            <span className="block text-sm text-slate-600 dark:text-slate-300">
              {t('Nie wpisuj tu hasła do poczty ani Extranetu.')}
            </span>
          )}
        </label>
        <button type="submit" disabled={busy} className={PRIMARY}>
          {newAccount ? (busy ? t('Zakładanie konta...') : t('Załóż konto')) : busy ? t('Logowanie...') : t('Zaloguj się')}
        </button>
      </form>
      {!newAccount && (
        <button type="button" onClick={forgot} disabled={busy} className={`mt-3 ${LINK}`}>
          {t('Nie pamiętam hasła')}
        </button>
      )}
      <p className="mt-3 text-slate-700 dark:text-slate-200">
        {newAccount ? t('Masz już konto?') : t('Nie masz konta?')}{' '}
        <a href={newAccount ? '#/logowanie' : '#/rejestracja'} className={LINK}>
          {newAccount ? t('Zaloguj się') : t('Zarejestruj się')}
        </a>
      </p>
      {!newAccount && (
        <p className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 text-sm">
          <button type="button" onClick={() => void run(loginWithGoogle)} disabled={busy} className="py-2 text-left text-slate-600 dark:text-slate-300 underline underline-offset-4 hover:no-underline">
            {t('Główny administrator: zaloguj się przez Google')}
          </button>
        </p>
      )}
    </Card>
  );
};

/** Shown until the person opens the link sent to their address. */
export const ConfirmEmailView: React.FC = () => {
  const { user, checkConfirmation, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // People open the link in another tab and come back here.
  useEffect(() => {
    const check = () => void checkConfirmation().catch((err) => console.warn('Confirmation:', err));
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, [checkConfirmation]);

  const run = useCallback(async (action: () => Promise<void>) => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      console.warn('Confirmation:', codeOf(err) || err);
      setError(explain(err));
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <Card title={t('Sprawdź pocztę')}>
      <p className="mt-3 text-slate-700 dark:text-slate-200 leading-relaxed">
        {t('Wysłaliśmy link na {0}. Otwórz go, a potem wróć tutaj. Jeśli go nie ma, zajrzyj do spamu.', user?.email)}
      </p>
      <Notes error={error} info={info} />
      <button
        type="button"
        disabled={busy}
        onClick={() => void run(async () => {
          if (!(await checkConfirmation())) setError(t('Adres nie jest jeszcze potwierdzony. Otwórz link z wiadomości.'));
        })}
        className={`mt-7 ${PRIMARY}`}
      >
        {t('Link otwarty, dalej')}
      </button>
      <div className="mt-4 flex flex-wrap gap-x-6">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(async () => {
            await sendConfirmation();
            setInfo(t('Wysłaliśmy nowy link.'));
          })}
          className={LINK}
        >
          {t('Wyślij link ponownie')}
        </button>
        <button type="button" disabled={busy} onClick={() => void run(logout)} className={LINK}>
          {t('Użyj innego adresu')}
        </button>
      </div>
    </Card>
  );
};
