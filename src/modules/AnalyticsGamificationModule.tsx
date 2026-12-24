import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, BarChart3, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GAMIFICATION_BADGES } from '../data/academicCatalog';
import {
  listLeaderboardUsers,
  listPodcasts,
  listSubscriptions,
} from '../lib/firestoreService';
import type { PodcastEpisode, PodcastSubscription, UserProfile } from '../types';
import { t } from '../lib/i18n';

export const AnalyticsGamificationModule: React.FC = () => {
  const { user, profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'host' | 'listener' | 'gamification'>('host');
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [subscriptions, setSubscriptions] = useState<PodcastSubscription[]>([]);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (!user) return;
    void Promise.all([
      listPodcasts(),
      listSubscriptions(user.uid),
      listLeaderboardUsers(),
    ]).then(([eps, subs, leaders]) => {
      setEpisodes(eps);
      setSubscriptions(subs);
      setLeaderboard(leaders);
    });
  }, [user?.uid]);

  const totalPlays = episodes.reduce((s, e) => s + (e.playsCount || 0), 0);
  const totalMinutes = episodes.reduce((s, e) => s + (e.durationMinutes || 0), 0);
  const activeSubsCount = subscriptions.filter((s) => s.active).length;

  const hostChartData = episodes.length > 0
    ? episodes.slice(0, 6).map((ep, idx) => ({
        name: `Odc. ${idx + 1}`,
        odsluchania: ep.playsCount,
      }))
    : [];

  const userXp = profile?.xp || 0;
  const userLevel = profile?.level || 1;
  const nextLevelXp = userLevel * 250;
  const levelProgressPct = Math.min(100, Math.round(((userXp % 250) / 250) * 100));

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {t('Analityka Prowadzących i Słuchaczy oraz Grywalizacja')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('Statystyki odsłuchań i zaangażowania dla twórców naukowych, postępy słuchacza oraz ranking i odznaki społeczności akademickiej.')}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-card ring-1 ring-slate-200 dark:ring-slate-800 rounded-full max-w-full shrink-0 overflow-x-auto self-start">
          {[
            { id: 'host', label: t('Analityka prowadzącego') },
            { id: 'listener', label: t('Analityka słuchacza') },
            { id: 'gamification', label: t('Grywalizacja i ranking') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as 'host' | 'listener' | 'gamification')}
              className={`px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Host Analytics */}
      {activeTab === 'host' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-300">{t('Łączna liczba odsłuchań odcinków')}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {totalPlays}
              </p>
            </div>
            <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-300">{t('Opublikowane / zaplanowane odcinki')}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {episodes.length}
              </p>
            </div>
            <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-300">{t('Łączny czas wyprodukowanych treści')}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                {totalMinutes} min
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-card rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {t('Odsłuchania wg odcinków')}
              </h2>
            </div>
            {hostChartData.length === 0 && (
              <p className="text-sm text-slate-500 dark:text-slate-300">{t('Wykres pojawi się po dodaniu pierwszego odcinka.')}</p>
            )}
            <div className={hostChartData.length === 0 ? 'hidden' : 'h-64 w-full'}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hostChartData}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#8390b3" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#8390b3" />
                  <Tooltip />
                  <Bar dataKey="odsluchania" name={t('Odsłuchania')} fill="#2b45e6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Listener Analytics */}
      {activeTab === 'listener' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-300">{t('Aktywne subskrypcje kanałów')}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {activeSubsCount}
              </p>
            </div>
            <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-300">{t('Dostępne materiały audio')}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                {totalMinutes} min
              </p>
            </div>
            <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-300">{t('Główny obszar tematyczny')}</p>
              <p className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {t(profile?.faculty || '') || t('Nauki Techniczne')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Community Gamification */}
      {activeTab === 'gamification' && (
        <div className="space-y-8">
          {/* Current User Level Progress */}
          <section className="bg-white dark:bg-card rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-300">{t('Twój status w społeczności akademickiej')}</p>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {t('Poziom')}{' '}{userLevel} · {profile?.displayName}
                </h2>
              </div>
              <div className="sm:text-right font-mono tabular-nums">
                <p className="text-lg font-bold text-blue-700 dark:text-blue-400">{userXp} XP</p>
                <p className="text-xs text-slate-500 dark:text-slate-300">{t('Następny poziom:')}{' '}{nextLevelXp} XP</p>
              </div>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-700 dark:bg-blue-500 rounded-full transition-all"
                style={{ width: `${levelProgressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              {t('Zdobywasz punkty XP za rejestrację kół (+60), projekty grantowe (+80), publikacje (+70), podcasty AI (+65), prezentacje (+55), raporty dla dziekanatu (+50) oraz aktywność grantową (+35).')}
            </p>
          </section>

          {/* Badges Grid */}
          <section className="space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              {t('Odznaki badawcze i społecznościowe')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {GAMIFICATION_BADGES.map((badge) => {
                const unlocked = userXp >= badge.minXp;
                return (
                  <div
                    key={badge.id}
                    className={`rounded-xl border p-5 space-y-2 ${
                      unlocked
                        ? 'bg-white dark:bg-card border-blue-200 dark:border-blue-900'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {t(badge.title)}
                      </h3>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          unlocked ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-400'
                        }`}
                      >
                        {unlocked ? t('Zdobyta') : t('Wymaga {0} XP', badge.minXp)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t(badge.description)}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Community Leaderboard */}
          <section className="bg-white dark:bg-card rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {t('Ranking aktywności naukowej uczelni')}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800">
                    <th className="py-3 px-6 font-medium">{t('Pozycja')}</th>
                    <th className="py-3 px-4 font-medium">{t('Badacz / Student')}</th>
                    <th className="py-3 px-4 font-medium">{t('Wydział')}</th>
                    <th className="py-3 px-4 font-medium text-right">{t('Poziom')}</th>
                    <th className="py-3 px-6 font-medium text-right">{t('Punkty XP')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {leaderboard.map((member, idx) => (
                    <tr key={member.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-6 font-mono tabular-nums text-slate-500 dark:text-slate-300">#{idx + 1}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {member.academicTitle ? `${member.academicTitle} ` : ''}
                        {member.displayName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {t(member.faculty)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {t('Poz.')}{' '}{member.level}
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                        {member.xp} XP
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
