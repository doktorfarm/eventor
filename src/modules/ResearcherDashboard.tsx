import React, { useEffect, useState } from 'react';
import { ArrowRight, CalendarPlus, Database, FlaskConical, Loader2, Receipt, Sparkles } from 'lucide-react';
import { DateLeaf, fullDate, inDays } from '../components/DateLeaf';
import { daysFromToday, isGrantOpen, sortGrants } from '../lib/dates';
import { postAi } from '../lib/api';
import { formatDay, NextUpHero } from '../components/Schedule';
import { useAuth } from '../context/AuthContext';
import { POLISH_AND_EU_GRANTS } from '../data/academicCatalog';
import {
  listCircles,
  listPodcasts,
  listProjects,
  listReservations,
  seedUniversityDemoData,
} from '../lib/firestoreService';
import { eventsByDay, kindOf } from '../lib/events';
import type { AIRecommendation, ModuleId, PodcastEpisode, ResearchProject, ResourceReservation } from '../types';
import { locale, t } from '../lib/i18n';

interface ResearcherDashboardProps {
  onNavigate: (module: ModuleId) => void;
}

export const ResearcherDashboard: React.FC<ResearcherDashboardProps> = ({ onNavigate }) => {
  const { user, profile, canApproveCircle, refreshProfile } = useAuth();
  const [podcasts, setPodcasts] = useState<PodcastEpisode[]>([]);
  // Offered only once we know that there is nothing yet.
  const [isEmpty, setIsEmpty] = useState(false);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [reservations, setReservations] = useState<ResourceReservation[]>([]);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  const loadOverview = async () => {
    if (!user) return;
    const [circles, projs, pods, resList] = await Promise.all([
      listCircles(),
      listProjects(user.uid, false),
      listPodcasts(),
      listReservations(),
    ]);
    setIsEmpty(circles.length === 0 && projs.length === 0);
    setPodcasts(pods);
    setProjects(projs);
    setReservations(resList);
  };

  useEffect(() => {
    void loadOverview();
  }, [user?.uid]);

  const fetchAIRecommendations = async () => {
    setRecError(null);
    setLoadingRecs(true);
    try {
      const interests = projects.map((p) => p.title).join('; ') || 'granty NCN, robotyka, publikacje Open Access, podcasty naukowe';
      const data = await postAi('recommendations', {
          faculty: profile?.faculty,
          role: profile?.role,
          interests,
        });
      setRecommendations(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : t('Błąd silnika rekomendacji AI.'));
    } finally {
      setLoadingRecs(false);
    }
  };

  const handleSeedStarterData = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedUniversityDemoData(user.uid, profile?.displayName || user.displayName || t('Badacz'), canApproveCircle(user.uid));
      await refreshProfile();
      await loadOverview();
    } finally {
      setSeeding(false);
    }
  };

  const mapActionToModule = (actionModule: string): ModuleId => {
    const lower = actionModule.toLowerCase();
    if (lower.includes('grant')) return 'grants';
    if (lower.includes('podcast')) return 'podcasts';
    if (lower.includes('pub') || lower.includes('badan')) return 'research-publications';
    if (lower.includes('prezent') || lower.includes('present')) return 'presentations';
    if (lower.includes('język') || lower.includes('wiedz') || lower.includes('lang') || lower.includes('knowledge')) return 'languages-kb';
    if (lower.includes('koł') || lower.includes('circle')) return 'circles';
    return 'grants';
  };

  const today = daysFromToday(0);
  // The leaf shows no year, so dates further off belong in the calendar.
  const horizon = daysFromToday(120);
  const openGrants = sortGrants(POLISH_AND_EU_GRANTS).filter((g) => isGrantOpen(g)).slice(0, 4);
  const upcoming = [...eventsByDay({ reservations, projects, podcasts })]
    .filter(([date]) => date >= today && date <= horizon)
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([, events]) => events)
    .slice(0, 6);
  const shownProjects = projects.filter((p) => p.status !== 'completed').slice(0, 4);

  const panel = 'bg-white dark:bg-card rounded-xl p-5 sm:p-6';
  const panelTitle = 'text-lg font-bold text-slate-900 dark:text-white';
  const more = 'text-sm font-semibold text-blue-700 dark:text-blue-300 hover:underline whitespace-nowrap';

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{formatDay(today)}</p>
          <h1 className="text-[1.75rem] sm:text-4xl font-extrabold leading-tight text-slate-900 dark:text-white">
            {t('Witaj,')}{' '}{(profile?.displayName || t('Badacz')).split(' ')[0]}
          </h1>
        </div>
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2">
          {([
            ['reservations', CalendarPlus, t('Zarezerwuj termin')],
            ['workspace', FlaskConical, t('Zaprojektuj badanie')],
            ['projects-budgets', Receipt, t('Rozlicz wydatek')],
          ] as const).map(([module, Icon, label]) => (
            <button
              key={module}
              type="button"
              onClick={() => onNavigate(module)}
              className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-3 sm:py-0 sm:h-11 text-sm font-semibold leading-tight text-center rounded-lg sm:rounded-full bg-white dark:bg-card text-slate-900 dark:text-white hover:bg-blue-100 dark:hover:bg-slate-800"
            >
              <Icon className="w-5 h-5 sm:w-[18px] sm:h-[18px] shrink-0 text-blue-700 dark:text-blue-300" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {isEmpty && (
        <section className={`${panel} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
          <div>
            <h2 className={panelTitle}>{t('Zacznij od przykładowych danych')}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{t('Dodamy koła, projekty i rezerwację, żeby było widać, jak to działa.')}</p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedStarterData()}
            className="inline-flex items-center justify-center gap-2 px-5 h-11 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            {seeding ? t('Inicjalizowanie danych uczelni...') : t('Załaduj pakiet startowy danych uczelni')}
          </button>
        </section>
      )}

      <NextUpHero reservations={reservations.filter((r) => r.ownerId === user?.uid)} onOpen={() => onNavigate('reservations')} />

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6 min-w-0">
          <section className={panel}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={panelTitle}>{t('Twoje projekty')}</h2>
              <button type="button" onClick={() => onNavigate('projects-budgets')} className={more}>{t('Wszystkie projekty')}</button>
            </div>
            {shownProjects.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                {t('Nie masz jeszcze projektu. Dodaj go, a zobaczysz tu, ile zostało z budżetu.')}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                {shownProjects.map((p) => {
                  const pct = p.totalBudget > 0 ? Math.min(100, Math.round((p.spentBudget / p.totalBudget) * 100)) : 0;
                  return (
                    <li key={p.id} className="py-4 last:pb-0">
                      <h3 className="font-semibold leading-snug text-slate-900 dark:text-white">{p.title}</h3>
                      <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{p.grantProgram}, {t('do {0}', fullDate(p.endDate))}</p>
                      <div className="meter tone0 mt-3"><span style={{ width: `${pct}%` }} /></div>
                      <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-sm">
                        <span className="text-slate-600 dark:text-slate-300">{t('Wydano {0}%', pct)}</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {t('Zostało {0}', `${(p.totalBudget - p.spentBudget).toLocaleString(locale())} ${p.currency}`)}
                        </span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={panel}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={panelTitle}>{t('Otwarte nabory')}</h2>
              <button type="button" onClick={() => onNavigate('grants')} className={more}>{t('Wszystkie granty')}</button>
            </div>
            {openGrants.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{t('Teraz żaden nabór z naszej bazy nie jest otwarty.')}</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                {openGrants.map((g) => (
                  <li key={g.id} className="py-3.5 last:pb-0 flex items-center gap-4">
                    <DateLeaf date={g.deadline} tone="tone3" />
                    <div className="min-w-0">
                      <h3 className="font-semibold leading-snug text-slate-900 dark:text-white">{t(g.title)}</h3>
                      <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{t(g.maxAmount)}, {t('koniec {0}', inDays(g.deadline))}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${panel} space-y-4`}>
            <div>
              <h2 className={panelTitle}>{t('Co dalej?')}</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {t('AI podpowie granty, publikacje i tematy podcastów pasujące do Twojego wydziału i projektów.')}
              </p>
            </div>
            {recError && (
              <p role="alert" className="p-3 text-sm text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/40 rounded-lg">{recError}</p>
            )}
            {recommendations.length > 0 && (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {recommendations.map((rec, idx) => (
                  <li key={idx} className="py-3 first:pt-0">
                    <h3 className="font-semibold leading-snug text-slate-900 dark:text-white">{rec.title}</h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{rec.rationale}</p>
                    <button type="button" onClick={() => onNavigate(mapActionToModule(rec.actionModule))} className={`${more} mt-1.5 inline-flex items-center gap-1`}>
                      {t('Otwórz moduł')}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              disabled={loadingRecs}
              onClick={() => void fetchAIRecommendations()}
              className="inline-flex items-center gap-2 px-4 h-11 text-sm font-semibold text-blue-800 dark:text-blue-200 bg-blue-100 dark:bg-slate-800 hover:bg-blue-200 dark:hover:bg-slate-700 rounded-full disabled:opacity-60"
            >
              {loadingRecs ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loadingRecs ? t('Dopasowywanie...') : t('Podpowiedz mi')}
            </button>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6 min-w-0">
          <section className={panel}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={panelTitle}>{t('Najbliższe terminy')}</h2>
              <button type="button" onClick={() => onNavigate('calendar')} className={more}>{t('Kalendarz')}</button>
            </div>
            {upcoming.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{t('Nic nie jest zaplanowane.')}</p>
            ) : (
              <ul className="mt-3 space-y-1">
                {upcoming.map((e) => {
                  const kind = kindOf(e.kind);
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => onNavigate(kind.module)}
                        className="w-full -mx-2 px-2 py-2 box-content flex items-center gap-4 text-left rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800"
                      >
                        <DateLeaf date={e.date} tone={kind.tone} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold leading-snug line-clamp-2 text-slate-900 dark:text-white">{e.title}</span>
                          <span className="block text-sm text-slate-600 dark:text-slate-300 truncate">{e.time ?? e.detail}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
