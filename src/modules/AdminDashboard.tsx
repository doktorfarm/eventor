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
  updateCircleStatusOrRecruitment,
  updateUserRoleByAdmin,
} from '../lib/firestoreService';
import type {
  AuditLog,
  DeaneryReport,
  ResearchProject,
  ResourceReservation,
  ScientificCircle,
  UserProfile,
} from '../types';

export const AdminDashboard: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [circles, setCircles] = useState<ScientificCircle[]>([]);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [reports, setReports] = useState<DeaneryReport[]>([]);
  const [reservations, setReservations] = useState<ResourceReservation[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [adminIds, setAdminIds] = useState<string[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [c, p, rep, res, u, logs, admins] = await Promise.all([
        listCircles(),
        listProjects(user.uid, isAdmin),
        listDeaneryReports(user.uid, isAdmin),
        listReservations(),
        listLeaderboardUsers(),
        listAuditLogs(user.uid, isAdmin),
        isAdmin ? listAdminIds() : Promise.resolve([]),
      ]);
      setCircles(c);
      setProjects(p);
      setReports(rep);
      setReservations(res);
      setUsers(u);
      setAuditLogs(logs);
      setAdminIds(admins);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [user?.uid, isAdmin]);

  // A profile can say "admin" without being in the registry; show the real rights.
  const actualRole = (u: UserProfile): UserProfile['role'] => {
    if (adminIds.includes(u.id) || u.id === user?.uid) return 'admin';
    return u.role === 'admin' ? 'researcher' : u.role;
  };

  const handleRoleChange = async (target: UserProfile, role: UserProfile['role']) => {
    if (!user) return;
    if (
      role === 'admin' &&
      !window.confirm(
        `Nadać uprawnienia administratora użytkownikowi ${target.displayName}? Zobaczy prywatne dane wszystkich osób i będzie zatwierdzać budżety oraz raporty.`
      )
    ) {
      return;
    }
    await updateUserRoleByAdmin(user.uid, target.id, role);
    await loadAll();
  };

  if (!isAdmin) {
    return (
      <div className="bg-white dark:bg-card rounded-xl p-10 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Panel Administratora Dziekanatu wymaga uprawnień RBAC
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Dostęp do zatwierdzania budżetów, zarządzania rolami użytkowników oraz audytu RODO mają wyłącznie zweryfikowani administratorzy dziekanatu.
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
          Interaktywny Pulpit Administratora i Dziekanatu
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Centralny nadzór nad kołami naukowymi, realizacją budżetów, zatwierdzaniem sprawozdań, rolami RBAC oraz rejestrem zgodności RODO.
        </p>
      </div>

      {/* University KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">Zarejestrowane koła / projekty</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {circles.length} / {projects.length}
          </p>
        </div>
        <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">Budżet kół (wydano / limit)</p>
          <p className="font-mono text-lg font-semibold tabular-nums text-blue-700 dark:text-blue-400">
            {totalSpent.toLocaleString('pl-PL')} / {totalAllocated.toLocaleString('pl-PL')} PLN
          </p>
        </div>
        <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">Raporty oczekujące na akceptację</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {pendingReports.length}
          </p>
        </div>
        <div className="bg-white dark:bg-card rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">Aktywne rezerwacje / zdarzenia RODO</p>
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
                Wykonanie budżetów kół naukowych (PLN)
              </h2>
              {circleBudgetChart.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-300">Brak danych budżetowych kół do wykresu.</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={circleBudgetChart}>
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="var(--color-slate-400)" />
                      <YAxis tick={{ fontSize: 12 }} stroke="var(--color-slate-400)" />
                      <Tooltip />
                      <Bar dataKey="przyznany" name="Budżet roczny" fill="var(--color-blue-300)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="wydany" name="Wydatkowano" fill="var(--color-blue-600)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="lg:col-span-6 bg-white dark:bg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Kolejka akceptacji raportów dziekanatu ({pendingReports.length})
                </h2>
              </div>
              {pendingReports.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 dark:text-slate-300">
                  Wszystkie złożone sprawozdania dziekanatowe zostały rozpatrzone.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pendingReports.map((rep) => (
                    <div key={rep.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{rep.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-300">{rep.circleName} · {rep.academicYear}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void approveDeaneryReport(rep.id).then(loadAll)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-full shrink-0"
                      >
                        Zatwierdź raport
                      </button>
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
                  Statusy kół naukowych uczelni ({circles.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {circles.map((c) => (
                  <div key={c.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{c.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">{c.acronym} · {c.membersCount} członków</p>
                    </div>
                    <select
                      value={c.status}
                      onChange={(e) =>
                        void updateCircleStatusOrRecruitment(c.id, {
                          status: e.target.value as ScientificCircle['status'],
                        }).then(loadAll)
                      }
                      aria-label={`Status koła ${c.acronym}`}
                      className="px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="active">Aktywne</option>
                      <option value="pending">Oczekujące</option>
                      <option value="archived">Zarchiwizowane</option>
                    </select>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-6 bg-white dark:bg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Zarządzanie rolami użytkowników RBAC ({users.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <div key={u.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{u.displayName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-300 truncate">{u.faculty}</p>
                    </div>
                    <select
                      value={actualRole(u)}
                      disabled={u.id === user?.uid}
                      title={u.id === user?.uid ? 'Nie możesz zmienić własnej roli' : undefined}
                      onChange={(e) =>
                        void handleRoleChange(u, e.target.value as UserProfile['role'])
                      }
                      aria-label={`Rola użytkownika ${u.displayName}`}
                      className="px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="student">Student</option>
                      <option value="researcher">Naukowiec</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
