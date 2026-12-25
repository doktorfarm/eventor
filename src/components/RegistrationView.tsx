import React, { useState } from 'react';
import { GraduationCap, University } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  CIRCLE_ROLES,
  circleRoleHint,
  circleRoleLabel,
  functionHint,
  functionLabel,
  GUMED_CIRCLES,
  invitedCircle,
  needsCircle,
  STN_ROLES,
  stnRoleLabel,
  USER_FUNCTIONS,
} from '../data/registration';
import { StnLink } from './StnLink';
import { t } from '../lib/i18n';
import type { CircleRole, StnRole, UserFunction } from '../types';
import { FacultySelect } from './FacultySelect';
import { LanguageSwitch } from './LanguageSwitch';

const FIELD = 'w-full px-3.5 py-2.5 text-base rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950';

/** Sign-up form. The account is created only when it is sent, also after a first Google sign-in. */
export const RegistrationView: React.FC = () => {
  const { user, register, login, logout, registrationDraft } = useAuth();
  const [displayName, setDisplayName] = useState(registrationDraft?.displayName ?? user?.displayName ?? '');
  const [faculty, setFaculty] = useState(registrationDraft?.faculty ?? '');
  const [department, setDepartment] = useState(registrationDraft?.department ?? '');
  const [invited] = useState(() => invitedCircle(window.location.hash));
  const [userFunction, setUserFunction] = useState<UserFunction | null>(registrationDraft?.userFunction ?? (invited ? 'circle_member' : null));
  const [circleName, setCircleName] = useState(registrationDraft?.circleName ?? invited);
  const [circleRole, setCircleRole] = useState<CircleRole | ''>(registrationDraft?.circleRole ?? '');
  const [stnRole, setStnRole] = useState<StnRole | ''>(registrationDraft?.stnRole ?? '');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setFailed(false);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      console.warn('Registration:', err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userFunction || !consent) return;
    void run(() =>
      register({
        displayName: displayName.trim(),
        faculty,
        department: department.trim(),
        userFunction,
        circleName: needsCircle(userFunction) ? circleName.trim() : '',
        ...(userFunction === 'circle_member' && circleRole && { circleRole }),
        ...(userFunction === 'stn' && stnRole && { stnRole }),
      })
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="max-w-2xl mx-auto px-5 h-20 flex items-center justify-between gap-4">
        <a href="#/start" className="flex items-center gap-2.5 font-display text-lg font-bold">
          <span className="grid place-items-center w-10 h-10 rounded-[12px] bg-blue-700 text-white">
            <GraduationCap className="w-5 h-5" />
          </span>
          AkademiaOS
        </a>
        <LanguageSwitch />
      </header>

      <div className="max-w-2xl mx-auto px-5"><StnLink className="text-blue-800 dark:text-blue-300" /></div>

      <main className="max-w-2xl mx-auto px-5 pt-6 pb-20 space-y-8">
        <div className="space-y-3">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight">
            {user ? t('Dokończ rejestrację') : t('Zarejestruj się')}
          </h1>
          <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
            {user
              ? t('Logujesz się jako {0}. Nie masz jeszcze konta, więc uzupełnij te dane.', user.email)
              : t('Wypełnij formularz i potwierdź go kontem Google. Nie potrzebujesz nowego hasła.')}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(user ? logout : login)}
            className="font-semibold text-blue-700 dark:text-blue-400 underline underline-offset-4 hover:no-underline"
          >
            {user ? t('Użyj innego konta Google') : t('Masz już konto? Zaloguj się')}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="bg-white dark:bg-card rounded-xl p-5 sm:p-8 space-y-7">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">{t('Imię i nazwisko')}</span>
            <input type="text" required minLength={2} maxLength={100} autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={FIELD} />
          </label>

          <div className="grid sm:grid-cols-2 gap-5">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">{t('Wydział')}</span>
              <FacultySelect value={faculty} onChange={setFaculty} className={FIELD} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">{t('Kierunek i rok albo jednostka')}</span>
              <input type="text" maxLength={120} value={department} onChange={(e) => setDepartment(e.target.value)} placeholder={t('np. lekarski, 3. rok')} className={FIELD} />
            </label>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">{t('Co robisz w nauce na uczelni?')}</legend>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t('Wybierz to, co opisuje Cię najlepiej. Sam wybór nie daje uprawnień: rolę w kole akceptuje przewodniczący, a dostęp administratora nadaje STN.')}
            </p>
            {USER_FUNCTIONS.map((value) => (
              <label
                key={value}
                className={`flex gap-3 p-4 rounded-lg border-2 cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-700 ${
                  userFunction === value
                    ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-700 hover:border-blue-400'
                }`}
              >
                <input type="radio" name="function" required value={value} checked={userFunction === value} onChange={() => setUserFunction(value)} className="mt-1 accent-blue-700" />
                <span>
                  <span className="block font-semibold">{functionLabel(value)}</span>
                  <span className="block text-sm text-slate-600 dark:text-slate-300">{functionHint(value)}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {userFunction && needsCircle(userFunction) && (
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">{t('Koło naukowe')}</span>
              <input type="text" required minLength={2} maxLength={140} list="kola" value={circleName} onChange={(e) => setCircleName(e.target.value)} placeholder={t('Zacznij pisać nazwę koła')} className={FIELD} />
              <datalist id="kola">
                {GUMED_CIRCLES.map((name) => <option key={name} value={name} />)}
              </datalist>
            </label>
          )}

          {userFunction === 'circle_member' && (
            <div className="space-y-1.5">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">{t('Twoja rola w kole')}</span>
                <select required value={circleRole} onChange={(e) => setCircleRole(e.target.value as CircleRole)} className={FIELD}>
                  <option value="" disabled>{t('Wybierz')}</option>
                  {CIRCLE_ROLES.map((value) => <option key={value} value={value}>{circleRoleLabel(value)}</option>)}
                </select>
              </label>
              {circleRole && <p className="text-sm text-slate-600 dark:text-slate-300">{circleRoleHint(circleRole)}</p>}
            </div>
          )}

          {userFunction === 'stn' && (
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">{t('Twoja funkcja w STN')}</span>
              <select required value={stnRole} onChange={(e) => setStnRole(e.target.value as StnRole)} className={FIELD}>
                <option value="" disabled>{t('Wybierz')}</option>
                {STN_ROLES.map((value) => <option key={value} value={value}>{stnRoleLabel(value)}</option>)}
              </select>
            </label>
          )}

          <label className="flex gap-3 text-sm leading-relaxed">
            <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 accent-blue-700" />
            <span>
              {t('Zgadzam się na przetwarzanie danych z formularza i adresu e-mail w celu prowadzenia konta. Imię, wydział i funkcję zobaczą inni zalogowani, a e-mail tylko główny administrator. Jeśli działasz w STN, Twój e-mail zobaczą też członkowie STN. Konto mogę usunąć w Centrum RODO.')}
            </span>
          </label>

          {failed && (
            <p role="alert" className="p-3.5 text-sm text-red-800 bg-red-50 rounded-lg">
              {t('Nie udało się dokończyć logowania kontem Google. Spróbuj ponownie.')}
            </p>
          )}
          <button type="submit" disabled={busy} className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-full">
            <University className="w-5 h-5" />
            {busy ? t('Zakładanie konta...') : user ? t('Załóż konto') : t('Zarejestruj się kontem Google')}
          </button>
        </form>
      </main>
    </div>
  );
};
