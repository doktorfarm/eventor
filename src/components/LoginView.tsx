import React, { useEffect, useRef, useState } from 'react';
import { Check, GraduationCap, Pause, Play, University } from 'lucide-react';
import campusUrl from '../assets/campus.svg';
import { daysFromToday } from '../lib/dates';
import { formatDay, RoomPlate, resourceTitle } from './Schedule';
import { LanguageSwitch } from './LanguageSwitch';
import { PWAInstallButton } from './PWAComponents';
import { FloatingObjects, type FloatingObject } from './landing/FloatingObjects';
import { ModuleDirectory } from './landing/ModuleDirectory';
import { ProjectPath } from './landing/ProjectPath';
import { SampleSizeDemo } from './landing/SampleSizeDemo';
import { STN_SITE, StnLink } from './StnLink';
import { getLang, t } from '../lib/i18n';

const SAMPLE_DAY = [
  { start: '09:00', end: '11:00', room: 'Laboratorium Robotyki i Fotoniki (L-108)', what: 'Testy prototypu, koło robotyki' },
  { start: '11:30', end: '13:00', room: 'Sala Seminaryjna Koła Naukowego (B-204)', what: 'Spotkanie zespołu grantowego' },
  { start: '14:00', end: '15:30', room: 'Studio Podcastowe i Nagrań (C-012)', what: 'Nagranie z zaproszonym gościem' },
  { start: '16:00', end: '18:00', room: 'Stacja Obliczeniowa GPU (2x RTX 5090 / 192 GB RAM)', what: 'Trening modelu' },
];

/* Placed in the gaps around the text and the card. Phones show only the ones above the campus. */
const HERO_OBJECTS: FloatingObject[] = [
  { drawing: 'microscope', className: 'left-[5%] bottom-[17rem] w-16 lg:left-[25%] lg:bottom-[4%] lg:w-28', depth: 26, tilt: -6 },
  { drawing: 'flask', className: 'right-[6%] bottom-[20rem] w-16 lg:right-auto lg:left-[33%] lg:bottom-auto lg:top-[13%] lg:w-24', depth: 34, tilt: 10 },
  { drawing: 'cap', className: 'left-[25%] bottom-[20.5rem] w-14 lg:left-[56%] lg:bottom-auto lg:top-[11%] lg:w-28', depth: 18, tilt: -8 },
  { drawing: 'atom', className: 'hidden xl:block left-[8%] top-[13%] w-24', depth: 14, tilt: 12 },
  { drawing: 'dna', className: 'hidden lg:block lg:left-[87%] lg:top-[12%] lg:w-20', depth: 30, tilt: 18 },
  { drawing: 'book', className: 'hidden xl:block left-[6%] bottom-[7%] w-24', depth: 20, tilt: 6 },
  { drawing: 'capsule', className: 'hidden lg:block lg:left-[45%] lg:top-[20%] lg:w-16', depth: 40, tilt: 0 },
];

const CLOSING_OBJECTS: FloatingObject[] = [
  { drawing: 'mic', className: 'hidden sm:block left-[44%] top-[14%] w-20', depth: 24, tilt: -8 },
  { drawing: 'atom', className: 'right-[4%] top-[6%] w-16 sm:left-[62%] sm:right-auto sm:w-24', depth: 16, tilt: 10 },
  { drawing: 'cap', className: 'hidden sm:block left-[84%] top-[10%] w-24', depth: 30, tilt: 8 },
];

interface LoginViewProps {
  onLogin: () => Promise<void>;
  /** Signed-in people come here from the logo; they get a way back instead of a sign-in button. */
  signedIn: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin, signedIn }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [paused, setPaused] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const workspace = useRef<HTMLElement>(null);

  // Floating objects lean towards the pointer.
  useEffect(() => {
    if (paused || !window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    let frame = 0;
    const follow = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        page.current?.style.setProperty('--px', String((e.clientX / window.innerWidth - 0.5).toFixed(3)));
        page.current?.style.setProperty('--py', String((e.clientY / window.innerHeight - 0.5).toFixed(3)));
      });
    };
    window.addEventListener('pointermove', follow, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', follow);
    };
  }, [paused]);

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

  const primary = 'inline-flex items-center gap-2.5 px-6 py-3.5 font-semibold bg-white text-blue-800 hover:bg-blue-100 rounded-full';
  const signInButton = signedIn ? (
    <a href="#/researcher-dashboard" className={primary}>{t('Przejdź do pulpitu')}</a>
  ) : (
    <>
    <a href="#/rejestracja" className={primary}>{t('Zarejestruj się')}</a>
    <button
      type="button"
      onClick={handleSignIn}
      disabled={loading}
      className="inline-flex items-center gap-2.5 px-6 py-3 font-semibold border-2 border-white hover:bg-white/15 disabled:opacity-60 rounded-full"
    >
      <University className="w-5 h-5" />
      {loading ? t('Logowanie...') : t('Zaloguj się kontem Google')}
    </button>
    </>
  );
  const errorNote = error && (
    <div role="alert" className="p-3.5 text-sm text-red-800 bg-red-50 rounded-lg max-w-md">
      {error}
    </div>
  );

  return (
    <div ref={page} data-paused={paused} className="landing min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="intro relative isolate overflow-hidden text-white lg:min-h-[92vh] flex flex-col">
        <img
          src={campusUrl}
          alt=""
          className="absolute -z-10 bottom-0 right-0 w-[640px] lg:w-[58vw] max-w-none lg:max-w-[860px] translate-x-24 lg:translate-x-10 pointer-events-none"
        />
        <FloatingObjects items={HERO_OBJECTS} />
        <header className="w-full max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-2 sm:gap-4">
          <a href="#/start" onClick={() => window.scrollTo({ top: 0 })} className="flex items-center gap-2 sm:gap-2.5 font-display text-lg sm:text-xl font-bold whitespace-nowrap">
            <span className="grid place-items-center w-10 h-10 rounded-[12px] bg-white text-blue-700">
              <GraduationCap className="w-5 h-5" />
            </span>
            AkademiaOS
          </a>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitch onDark />
            <span className="hidden sm:inline-flex">
              <PWAInstallButton />
            </span>
            {!signedIn && <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="hidden min-[440px]:block px-5 py-2.5 text-sm font-semibold bg-white text-blue-800 hover:bg-blue-100 disabled:opacity-60 rounded-full whitespace-nowrap"
            >
              {loading ? t('Logowanie...') : t('Zaloguj się')}
            </button>}
          </div>
        </header>
        <div className="w-full max-w-7xl mx-auto px-5 sm:px-8"><StnLink /></div>

        <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 pt-10 lg:pt-32 pb-[26rem] lg:pb-28 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div className="space-y-6">
            <h1 className="text-[2rem] sm:text-5xl lg:text-[2.6rem] xl:text-[3.4rem] font-extrabold leading-[1.06]">
              {t('Twoje koło naukowe w jednym miejscu.')}
            </h1>
            <p className="text-lg text-blue-100 leading-relaxed max-w-md">
              {t('Szukaj grantów, projektuj badania, rezerwuj sale i sprzęt, a na koniec roku przygotuj raport dla dziekanatu.')}
            </p>
            {errorNote}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
              {signInButton}
              <button
                type="button"
                onClick={() => workspace.current?.scrollIntoView()}
                className="px-5 py-3.5 font-semibold rounded-full hover:bg-white/15"
              >
                {t('Wypróbuj kalkulator próby')}
              </button>
            </div>
          </div>

          <section className="relative bg-white dark:bg-card text-slate-900 dark:text-white rounded-[32px] p-5 sm:p-6" aria-label={t('Przykładowy plan dnia')}>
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
            <span className="note tone2 -bottom-6 right-6 sm:-right-5">
              <Check className="w-4 h-4" strokeWidth={3} />
              {t('Protokół badania gotowy')}
            </span>
          </section>
        </main>
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? t('Włącz animacje') : t('Zatrzymaj animacje')}
          title={paused ? t('Włącz animacje') : t('Zatrzymaj animacje')}
          className="motion-reduce:hidden absolute left-5 sm:left-8 bottom-5 grid place-items-center w-10 h-10 rounded-full bg-blue-900/60 hover:bg-blue-900"
        >
          {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
        </button>
      </div>

      <ProjectPath />

      <section ref={workspace} className="bg-blue-100 dark:bg-blue-950">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-28 grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div>
            <h2 className="text-3xl sm:text-[2.75rem] font-extrabold leading-[1.08]">
              {t('Zaprojektuj badanie, zanim zbierzesz dane')}
            </h2>
            <p className="mt-5 text-lg text-slate-700 dark:text-slate-200 leading-relaxed max-w-lg">
              {t('Publication Workspace to nowa część AkademiaOS. Prowadzi od pytania badawczego, przez typ badania i liczebność próby, do protokołu i wniosku do komisji bioetycznej.')}
            </p>
            <ul className="mt-7 space-y-4 max-w-lg">
              {[
                t('Kilka pytań wystarczy, żeby dobrać typ badania i wytyczne: STROBE, CARE lub PRISMA.'),
                t('Dokumenty pobierzesz do Worda, a szablon danych do Excela.'),
                t('Tytuł i autorów gotowej pracy przeniesiesz do swoich publikacji jednym przyciskiem.'),
                t('Projekty są zaszyfrowane i zostają w Twojej przeglądarce.'),
              ].map((text) => (
                <li key={text} className="flex gap-3 leading-relaxed">
                  <Check className="w-5 h-5 mt-0.5 shrink-0 text-blue-700 dark:text-blue-300" strokeWidth={2.5} />
                  {text}
                </li>
              ))}
            </ul>
            {getLang() === 'en' && (
              <p className="mt-6 text-sm text-slate-600 dark:text-slate-300">
                {t('Publication Workspace jest na razie dostępny tylko po polsku.')}
              </p>
            )}
          </div>
          <SampleSizeDemo />
        </div>
      </section>

      <ModuleDirectory />

      <section className="intro relative isolate overflow-hidden text-white">
        <img src={campusUrl} alt="" className="absolute -z-10 bottom-0 right-0 w-[560px] sm:w-[400px] lg:w-[560px] max-w-none translate-x-24 sm:translate-x-6 pointer-events-none" />
        <FloatingObjects items={CLOSING_OBJECTS} />
        <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-20 pb-[20rem] sm:py-28 space-y-7">
          <h2 className="text-3xl sm:text-5xl font-extrabold leading-[1.08] max-w-md sm:max-w-xl">{signedIn ? t('Wróć do swoich badań') : t('Załóż konto i zarezerwuj pierwszą salę')}</h2>
          {errorNote}
          <div className="flex flex-wrap items-center gap-3">{signInButton}</div>
          <p>
            <a href={STN_SITE} className="font-semibold underline underline-offset-4 hover:no-underline">
              {t('Strona Studenckiego Towarzystwa Naukowego GUMed')}
            </a>
          </p>
        </div>
      </section>
    </div>
  );
};
