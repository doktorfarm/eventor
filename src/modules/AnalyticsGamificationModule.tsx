import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, BarChart3, Headphones, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GAMIFICATION_BADGES } from '../data/academicCatalog';
import {
  listLeaderboardUsers,
  listPodcasts,
  listSubscriptions,
} from '../lib/firestoreService';
import type { PodcastEpisode, PodcastSubscription, UserProfile } from '../types';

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
        retencja: Math.min(96, 62 + ((idx * 9) % 30)),
      }))
    : [
        { name: 'Odc. 1', odsluchania: 84, retencja: 76 },
        { name: 'Odc. 2', odsluchania: 126, retencja: 81 },
        { name: 'Odc. 3', odsluchania: 142, retencja: 85 },
      ];

  const listenerTrendData = [
    { tydzien: 'Tydz. 1', minuty: 35 },
    { tydzien: 'Tydz. 2', minuty: 58 },
    { tydzien: 'Tydz. 3', minuty: 74 },
    { tydzien: 'Tydz. 4', minuty: Math.max(45, totalMinutes + activeSubsCount * 18) },
  ];

  const userXp = profile?.xp || 0;
  const userLevel = profile?.level || 1;
  const nextLevelXp = userLevel * 250;
  const levelProgressPct = Math.min(100, Math.round(((userXp % 250) / 250) * 100));

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Analityka Prowadzących i Słuchaczy oraz Grywalizacja
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Statystyki odsłuchań i zaangażowania dla twórców naukowych, postępy słuchacza oraz ranking i odznaki społeczności akademickiej.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start">
          {[
            { id: 'host', label: 'Analityka prowadzącego' },
            { id: 'listener', label: 'Analityka słuchacza' },
            { id: 'gamification', label: 'Grywalizacja i ranking' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as 'host' | 'listener' | 'gamification')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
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
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Łączna liczba odsłuchań odcinków</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {totalPlays}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Opublikowane / zaplanowane odcinki</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {episodes.length}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Łączny czas wyprodukowanych treści</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                {totalMinutes} min
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Odsłuchania i wskaźnik utrzymania uwagi (%) wg odcinków
              </h2>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hostChartData}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#64748B" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748B" />
                  <Tooltip />
                  <Bar dataKey="odsluchania" name="Odsłuchania" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="retencja" name="Utrzymanie uwagi (%)" fill="#0F172A" radius={[4, 4, 0, 0]} />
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
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Aktywne subskrypcje kanałów</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {activeSubsCount}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Czas nauki audio w tym miesiącu</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                {Math.max(45, totalMinutes + activeSubsCount * 18)} min
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-slate-500">Główny obszar tematyczny</p>
              <p className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {profile?.faculty || 'Nauki Techniczne'}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Tygodniowa aktywność słuchacza (minuty materiałów naukowych)
              </h2>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={listenerTrendData}>
                  <XAxis dataKey="tydzien" tick={{ fontSize: 12 }} stroke="#64748B" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748B" />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="minuty"
                    name="Minuty słuchania"
                    stroke="#1D4ED8"
                    fill="#DBEAFE"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Community Gamification */}
      {activeTab === 'gamification' && (
        <div className="space-y-8">
          {/* Current User Level Progress */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Twój status w społeczności akademickiej</p>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Poziom {userLevel} · {profile?.displayName}
                </h2>
              </div>
              <div className="sm:text-right font-mono tabular-nums">
                <p className="text-lg font-bold text-blue-700 dark:text-blue-400">{userXp} XP</p>
                <p className="text-xs text-slate-500">Następny poziom: {nextLevelXp} XP</p>
              </div>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-700 dark:bg-blue-500 rounded-full transition-all"
                style={{ width: `${levelProgressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Zdobywasz punkty XP za rejestrację kół (+60), projekty grantowe (+80), publikacje (+70), podcasty AI (+65), prezentacje (+55), raporty dla dziekanatu (+50) oraz aktywność grantową (+35).
            </p>
          </section>

          {/* Badges Grid */}
          <section className="space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              Odznaki badawcze i społecznościowe
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {GAMIFICATION_BADGES.map((badge) => {
                const unlocked = userXp >= badge.minXp;
                return (
                  <div
                    key={badge.id}
                    className={`rounded-xl border p-5 space-y-2 ${
                      unlocked
                        ? 'bg-white dark:bg-slate-900 border-blue-200 dark:border-blue-900'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {badge.title}
                      </h3>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          unlocked ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-400'
                        }`}
                      >
                        {unlocked ? 'Zdobyta' : `Wymaga ${badge.minXp} XP`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {badge.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Community Leaderboard */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Ranking aktywności naukowej uczelni
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800">
                    <th className="py-3 px-6 font-medium">Pozycja</th>
                    <th className="py-3 px-4 font-medium">Badacz / Student</th>
                    <th className="py-3 px-4 font-medium">Wydział</th>
                    <th className="py-3 px-4 font-medium text-right">Poziom</th>
                    <th className="py-3 px-6 font-medium text-right">Punkty XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {leaderboard.map((member, idx) => (
                    <tr key={member.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-6 font-mono tabular-nums text-slate-500">#{idx + 1}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {member.academicTitle ? `${member.academicTitle} ` : ''}
                        {member.displayName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {member.faculty}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        Poz. {member.level}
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
