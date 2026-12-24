import React, { useState } from 'react';
import { FileText, GraduationCap, Mic, Search, ShieldCheck, University } from 'lucide-react';
import campusUrl from '../assets/campus.svg';
import { daysFromToday } from '../lib/dates';
import { formatDay, RoomPlate, resourceTitle } from './Schedule';
import { LanguageSwitch } from './LanguageSwitch';
import { PWAInstallButton } from './PWAComponents';
import { t } from '../lib/i18n';

const SAMPLE_DAY = [
  { start: '09:00', end: '11:00', room: 'Laboratorium Robotyki i Fotoniki (L-108)', what: 'Testy prototypu, koło robotyki' },
  { start: '11:30', end: '13:00', room: 'Sala Seminaryjna Koła Naukowego (B-204)', what: 'Spotkanie zespołu grantowego' },
  { start: '14:00', end: '15:30', room: 'Studio Podcastowe i Nagrań (C-012)', what: 'Nagranie z zaproszonym gościem' },
  { start: '16:00', end: '18:00', room: 'Stacja Obliczeniowa GPU (2x RTX 5090 / 192 GB RAM)', what: 'Trening modelu' },
];

const FEATURES = [
  { icon: Search, title: 'Koła i granty', text: 'Nabór członków, budżety projektów i wyszukiwarka grantów z Polski i UE.' },
  { icon: Mic, title: 'Studio AI', text: 'Podcasty z artykułów, prezentacje, transkrypcja i tłumaczenia.' },
  { icon: FileText, title: 'Raporty', text: 'Roczne sprawozdania dla dziekanatu przygotowane z danych koła.' },
  { icon: ShieldCheck, title: 'Prywatność', text: 'Dane osobowe są oddzielone od profilu, a o zgodach decydujesz Ty.' },
];

interface LoginViewProps {
  onLogin: () => Promise<void>;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await onLogin();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Nie udało się uwierzytelnić przez konto uczelniane / Google SSO.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="intro relative isolate overflow-hidden text-white lg:min-h-[92vh] flex flex-col">
        <img
          src={campusUrl}
          alt=""
          className="absolute -z-10 bottom-0 right-0 w-[860px] max-w-none translate-x-10 pointer-events-none"
        />
        <header className="w-full max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-4">
          <span className="flex items-center gap-2.5 font-display text-xl font-bold whitespace-nowrap">
            <span className="grid place-items-center w-10 h-10 rounded-[12px] bg-white text-blue-700">
              <GraduationCap className="w-5 h-5" />
            </span>
            AkademiaOS
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <LanguageSwitch onDark />
            <span className="hidden sm:inline-flex">
              <PWAInstallButton />
            </span>
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="px-5 py-2.5 text-sm font-semibold bg-white text-blue-800 hover:bg-blue-100 disabled:opacity-60 rounded-full whitespace-nowrap"
            >
              {loading ? t('Logowanie...') : t('Zaloguj się')}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-10 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div className="space-y-6">
            <h1 className="text-[2rem] sm:text-5xl lg:text-[3.4rem] font-extrabold leading-[1.06]">
              {t('Twoje koło naukowe w jednym miejscu.')}
            </h1>
            <p className="text-lg text-blue-100 leading-relaxed max-w-md">
              {t('Rezerwuj sale i sprzęt, prowadź projekty i budżety, szukaj grantów i przygotuj raport dla dziekanatu.')}
            </p>
            {error && (
              <div role="alert" className="p-3.5 text-sm text-red-800 bg-red-50 rounded-lg max-w-md">
                {error}
              </div>
            )}
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 font-semibold bg-white text-blue-800 hover:bg-blue-100 disabled:opacity-60 rounded-full"
            >
              <University className="w-5 h-5" />
              {loading ? t('Logowanie...') : t('Zaloguj się kontem Google')}
            </button>
          </div>

          <section className="bg-white dark:bg-card text-slate-900 dark:text-white rounded-[32px] p-5 sm:p-6" aria-label={t('Przykładowy plan dnia')}>
            <div className="flex items-center justify-between gap-3 pb-3">
              <h2 className="text-lg font-bold">{formatDay(daysFromToday(0))}</h2>
              <span className="px-3 py-1 text-xs font-semibold rounded-full bg-blue-100 dark:bg-slate-800 text-blue-800 dark:text-blue-300">
                {t('Przykład')}
              </span>
            </div>
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {SAMPLE_DAY.map((s) => (
                <li key={s.start} className="py-3.5 flex items-center gap-3.5">
                  <span className="w-12 shrink-0 tabular-nums leading-tight">
                    {s.start}
                    <span className="block text-xs text-slate-500 dark:text-slate-300">{s.end}</span>
                  </span>
                  <RoomPlate name={s.room} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{resourceTitle(s.room).split(' (')[0]}</span>
                    <span className="block text-sm text-slate-500 dark:text-slate-300 truncate">{t(s.what)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </main>
      </div>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="bg-white dark:bg-card rounded-xl p-6 space-y-2">
            <Icon className="w-5 h-5 text-blue-700 dark:text-blue-300" />
            <h2 className="text-base font-bold">{t(title)}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{t(text)}</p>
          </div>
        ))}
      </section>
    </div>
  );
};
