import React, { useEffect, useState } from 'react';
import { ArrowRight, Database, FlaskConical, Loader2, RefreshCw } from 'lucide-react';
import { isGrantOpen, sortGrants } from '../lib/dates';
import { postAi } from '../lib/api';
import { NextUpHero, RoomPlate, resourceTitle } from '../components/Schedule';
import { useAuth } from '../context/AuthContext';
import { POLISH_AND_EU_GRANTS } from '../data/academicCatalog';
import {
  listCircles,
  listPodcasts,
  listProjects,
  listPublications,
  listReservations,
  seedUniversityDemoData,
} from '../lib/firestoreService';
import type { AIRecommendation, ModuleId, ResearchProject, ResourceReservation } from '../types';
import { locale, t } from '../lib/i18n';

interface ResearcherDashboardProps {
  onNavigate: (module: ModuleId) => void;
}

export const ResearcherDashboard: React.FC<ResearcherDashboardProps> = ({ onNavigate }) => {
  const { user, profile, privatePii, isAdmin, refreshProfile } = useAuth();
  const [counts, setCounts] = useState({ circles: 0, projects: 0, publications: 0, podcasts: 0 });
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [reservations, setReservations] = useState<ResourceReservation[]>([]);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  const loadOverview = async () => {
    if (!user) return;
    const [circles, projs, pubs, pods, resList] = await Promise.all([
      listCircles(),
      listProjects(user.uid, isAdmin),
      listPublications(user.uid),
      listPodcasts(),
      listReservations(),
    ]);
    setCounts({
      circles: circles.length,
      projects: projs.length,
      publications: pubs.length,
      podcasts: pods.length,
    });
    setProjects(projs.slice(0, 4));
    setReservations(resList);
  };

  useEffect(() => {
    void loadOverview();
  }, [user?.uid, isAdmin]);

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
      await seedUniversityDemoData(user.uid, profile?.displayName || user.displayName || t('Badacz'), isAdmin);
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

  const totalBudget = projects.reduce((s, p) => s + p.totalBudget, 0);
  const nearestGrants = sortGrants(POLISH_AND_EU_GRANTS).slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Greeting & Quick Seed */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300 font-mono">
            {t(profile?.faculty || '') || t('Uczelnia Wyższa')}{' '}{t('· Indeks:')}{' '}{privatePii?.studentIndexNumber || t('nie podano')}{' '}{t('· Poziom')}{' '}{profile?.level || 1} ({profile?.xp || 0}{' '}{t('XP)')}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {t('Witaj,')}{' '}{(profile?.displayName || t('Badacz')).split(' ')[0]}
          </h1>
        </div>

        {counts.circles === 0 && counts.projects === 0 && (
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedStarterData()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
            {seeding ? t('Inicjalizowanie danych uczelni...') : t('Załaduj pakiet startowy danych uczelni')}
          </button>
        )}
      </div>

      <NextUpHero reservations={reservations.filter((r) => r.ownerId === user?.uid)} onOpen={() => onNavigate('reservations')} />

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('circles')}
          className="text-left bg-white dark:bg-card border-2 border-transparent hover:border-blue-400 rounded-xl p-5 space-y-1 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">{t('Aktywne koła naukowe')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {counts.circles}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('projects-budgets')}
          className="text-left bg-white dark:bg-card border-2 border-transparent hover:border-blue-400 rounded-xl p-5 space-y-1 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">{t('Projekty i portfel grantowy')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {counts.projects} · {totalBudget.toLocaleString(locale())}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('research-publications')}
          className="text-left bg-white dark:bg-card border-2 border-transparent hover:border-blue-400 rounded-xl p-5 space-y-1 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">{t('Publikacje i manuskrypty')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {counts.publications}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('podcasts')}
          className="text-left bg-white dark:bg-card border-2 border-transparent hover:border-blue-400 rounded-xl p-5 space-y-1 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">{t('Odcinki podcastów AI')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
            {counts.podcasts}
          </p>
        </button>
      </div>

      <button
        type="button"
        onClick={() => onNavigate('workspace')}
        className="w-full text-left bg-white dark:bg-card border-2 border-transparent hover:border-blue-400 rounded-xl p-5 flex items-center gap-4 transition-colors"
      >
        <span className="grid place-items-center w-11 h-11 rounded-[12px] bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-400 shrink-0">
          <FlaskConical className="w-5 h-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-slate-900 dark:text-white">{t('Zaprojektuj badanie')}</span>
          <span className="block text-xs text-slate-500 dark:text-slate-300 mt-0.5">
            {t('Publication Workspace prowadzi od pytania badawczego, przez liczebność próby i plan analizy, do gotowego protokołu.')}
          </span>
        </span>
        <ArrowRight className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
      </button>

      {/* AI Content Recommendations Engine */}
      <section className="bg-white dark:bg-card rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t('System Rekomendacji Treści Oparty na Sztucznej Inteligencji')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
              {t('Spersonalizowane sugestie grantów, szkoleń, publikacji i tematów podcastów dopasowane do Twojego wydziału i aktualnych projektów.')}
            </p>
          </div>
          <button
            type="button"
            disabled={loadingRecs}
            onClick={() => void fetchAIRecommendations()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loadingRecs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {loadingRecs ? t('Dopasowywanie...') : t('Wygeneruj rekomendacje AI')}
          </button>
        </div>

        {recError && (
          <div className="p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
            {recError}
          </div>
        )}

        {recommendations.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-300">
            {t('Kliknij „Wygeneruj rekomendacje AI”, aby otrzymać indywidualną listę 4 priorytetowych działań naukowych i grantowych.')}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {recommendations.map((rec, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400">{rec.type}</p>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {rec.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {rec.rationale}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(mapActionToModule(rec.actionModule))}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-white hover:text-blue-700 pt-1"
                >
                  {t('Otwórz moduł')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom 2-Column Split: Upcoming Grants & Reservations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="bg-white dark:bg-card rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {t('Najbliższe nabory grantowe (Polska i UE)')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('grants')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              {t('Wszystkie granty')}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {nearestGrants.map((g) => (
              <div key={g.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{t(g.title)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                    {t(g.agency)} · {t(g.scope)}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">{t(g.maxAmount)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">{isGrantOpen(g) ? g.deadline : t('zakończony {0}', g.deadline)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white dark:bg-card rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {t('Nadchodzące rezerwacje laboratoriów i sal')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reservations')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              {t('Harmonogram')}
            </button>
          </div>
          {reservations.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-300">
              {t('Brak nadchodzących rezerwacji. Zarezerwuj salę, studio podcastowe lub aparaturę.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reservations.slice(0, 4).map((r) => (
                <div key={r.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <RoomPlate name={r.resourceName} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{resourceTitle(r.resourceName)}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                      {r.circleName} · {r.purpose}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 shrink-0">
                    <p>{r.date}</p>
                    <p>{r.startTime}–{r.endTime}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
