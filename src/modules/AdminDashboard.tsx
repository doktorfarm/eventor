import React, { useEffect, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ShieldAlert, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  approveDeaneryReport,
  listAdminIds,
  listAuditLogs,
  listCircles,
  listDeaneryReports,
  listLeaderboardUsers,
  listProjects,
  listReservations,
  listStnMembers,
  setCircleStatus,
  updateUserRoleByAdmin,
} from '../lib/firestoreService';
import type {
  AuditLog,
  DeaneryReport,
  ResearchProject,
  ResourceReservation,
  ScientificCircle,
  StnMember,
  UserProfile,
} from '../types';
import { locale, t } from '../lib/i18n';
import { functionLabel } from '../data/registration';
import { StnMembersPanel } from './StnMembersPanel';

export const AdminDashboard: React.FC = () => {
  const { user, isAdmin, isChiefAdmin, canDecideFor } = useAuth();
  const [circles, setCircles] = useState<ScientificCircle[]>([]);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [reports, setReports] = useState<DeaneryReport[]>([]);
  const [reservations, setReservations] = useState<ResourceReservation[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [adminIds, setAdminIds] = useState<string[]>([]);
  const [stnMembers, setStnMembers] = useState<StnMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [c, p, rep, res, u, logs, admins, members] = await Promise.all([
        listCircles(),
        listProjects(user.uid, isAdmin),
        listDeaneryReports(user.uid, isAdmin),
        listReservations(),
        listLeaderboardUsers(300),
        listAuditLogs(user.uid, isAdmin),
        isAdmin ? listAdminIds() : Promise.resolve([]),
        isAdmin ? listStnMembers() : Promise.resolve([]),
      ]);
      setCircles(c);
      setProjects(p);
      setReports(rep);
      setReservations(res);
      setUsers(u);
      setAuditLogs(logs);
      setAdminIds(admins);
      setStnMembers(members);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [user?.uid, isAdmin]);

  // A profile can say "admin" without being in the registry; show the real rights.
  const actualRole = (u: UserProfile): UserProfile['role'] => {
    if (adminIds.includes(u.id) || (u.id === user?.uid && isChiefAdmin)) return 'admin';
    return u.role === 'admin' ? 'researcher' : u.role;
  };

  const handleRoleChange = async (target: UserProfile, role: UserProfile['role']) => {
    if (!user) return;
    if (
      role === 'admin' &&
      !window.confirm(
        t('Nadać uprawnienia administratora użytkownikowi {0}? Zobaczy prywatne dane wszystkich osób i będzie zatwierdzać budżety oraz raporty.', target.displayName)
      )
    ) {
      return;
    }
    await updateUserRoleByAdmin(user.uid, target.id, role);
    await loadAll();
  };

  const handleCircleStatus = async (circle: ScientificCircle, status: ScientificCircle['status']) => {
    if (!user) return;
    await setCircleStatus(user.uid, circle, status);
    await loadAll();
  };

  if (!isAdmin) {
    return (
      <div className="bg-white dark:bg-card rounded-xl p-10 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          {t('Panel Administratora Dziekanatu wymaga uprawnień RBAC')}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          {t('Dostęp do zatwierdzania budżetów, zarządzania rolami użytkowników oraz audytu RODO mają wyłącznie zweryfikowani administratorzy dziekanatu.')}
        </p>
      </div>
    );
  }

  const totalAllocated = circles.reduce((s, c) => s + c.annualBudgetPln, 0);
  const totalSpent = circles.reduce((s, c) => s + c.spentPln, 0);
  const pendingReports = reports.filter((r) => r.status !== 'approved');

  const circleBudgetChart = circles.map((c) => ({
    name: c.acronym,
    przyznany: c.annualBudgetPln,
    wydany: c.spentPln,
  }));

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {t('Interaktywny Pulpit Administratora i Dziekanatu')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {t('Centralny nadzór nad kołami naukowymi, realizacją budżetów, zatwierdzaniem sprawozdań, rolami RBAC oraz rejestrem zgodności RODO.')}
        </p>
      </div>

      {/* University KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">{t('Zarejestrowane koła / projekty')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {circles.length} / {projects.length}
          </p>
        </div>
        <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">{t('Budżet kół (wydano / limit)')}</p>
          <p className="font-mono text-lg font-semibold tabular-nums text-blue-700 dark:text-blue-400">
            {totalSpent.toLocaleString(locale())} / {totalAllocated.toLocaleString(locale())} PLN
          </p>
        </div>
        <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">{t('Raporty oczekujące na akceptację')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {pendingReports.length}
          </p>
        </div>
        <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">{t('Aktywne rezerwacje / zdarzenia RODO')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {reservations.length} / {auditLogs.length}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="h-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-card animate-pulse" />
      ) : (
        <>
          {/* Budget Chart + Pending Deanery Approvals */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <section className="lg:col-span-6 bg-white dark:bg-card rounded-xl p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {t('Wykonanie budżetów kół naukowych (PLN)')}
              </h2>
              {circleBudgetChart.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-300">{t('Brak danych budżetowych kół do wykresu.')}</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={circleBudgetChart}>
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#8390b3" />
                      <YAxis tick={{ fontSize: 12 }} stroke="#8390b3" />
                      <Tooltip />
                      <Bar dataKey="przyznany" name={t('Budżet roczny')} fill="#b3c0ff" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="wydany" name={t('Wydatkowano')} fill="#2b45e6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="lg:col-span-6 bg-white dark:bg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {t('Kolejka akceptacji raportów dziekanatu (')}{pendingReports.length})
                </h2>
              </div>
              {pendingReports.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 dark:text-slate-300">
                  {t('Wszystkie złożone sprawozdania dziekanatowe zostały rozpatrzone.')}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pendingReports.map((rep) => (
                    <div key={rep.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{rep.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-300">{rep.circleName} · {rep.academicYear}</p>
                      </div>
                      {canDecideFor(rep.ownerId) ? (
                        <button
                          type="button"
                          onClick={() => void approveDeaneryReport(rep.id).then(loadAll)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-full shrink-0"
                        >
                          {t('Zatwierdź raport')}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-300 text-right">
                          {t('Twój raport zatwierdzi inna osoba')}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Circles Governance & RBAC Users */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <section className="lg:col-span-6 bg-white dark:bg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {t('Statusy kół naukowych uczelni (')}{circles.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...circles].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending')).map((c) => (
                  <div key={c.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{c.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">{c.acronym} · {c.membersCount}{' '}{t('członków')}</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {c.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleCircleStatus(c, 'active')}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-full whitespace-nowrap"
                        >
                          {t('Zatwierdź konto')}
                        </button>
                      )}
                      <select
                        value={c.status}
                        onChange={(e) => void handleCircleStatus(c, e.target.value as ScientificCircle['status'])}
                        aria-label={t('Status koła {0}', c.acronym)}
                        className="px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="active">{t('Aktywne')}</option>
                        <option value="pending">{t('Oczekujące')}</option>
                        <option value="archived">{t('Zarchiwizowane')}</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-6 bg-white dark:bg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {t('Zarządzanie rolami użytkowników RBAC (')}{users.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <div key={u.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{u.displayName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-300 truncate">{t(u.faculty)}</p>
                      {u.userFunction && (
                        <p className="text-xs text-slate-500 dark:text-slate-300">
                          {t('Deklaracja:')}{' '}{functionLabel(u.userFunction)}{u.circleName && ` (${u.circleName})`}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {stnMembers.some((m) => m.uid === u.id) && (
                        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                          {t('Administrator STN')}
                        </span>
                      )}
                      <select
                        value={actualRole(u)}
                        disabled={u.id === user?.uid || !isChiefAdmin}
                        title={
                          u.id === user?.uid
                            ? t('Nie możesz zmienić własnej roli')
                            : isChiefAdmin
                              ? undefined
                              : t('Role zmienia tylko główny administrator')
                        }
                        onChange={(e) =>
                          void handleRoleChange(u, e.target.value as UserProfile['role'])
                        }
                        aria-label={t('Rola użytkownika {0}', u.displayName)}
                        className="px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="student">Student</option>
                        <option value="researcher">{t('Naukowiec')}</option>
                        <option value="admin">{t('Główny administrator')}</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      {/* Outside the loading switch, so its form keeps what was typed */}
      <StnMembersPanel members={stnMembers} users={users} onChange={loadAll} />
    </div>
  );
};
