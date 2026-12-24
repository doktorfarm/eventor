import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Receipt } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  addProjectExpense,
  createProject,
  listProjectExpenses,
  listProjects,
  updateExpenseStatus,
} from '../lib/firestoreService';
import { daysFromToday } from '../lib/dates';
import type { ProjectExpense, ResearchProject } from '../types';

const CATEGORY_LABELS: Record<ProjectExpense['category'], string> = {
  aparatura: 'Aparatura badawcza',
  wynagrodzenia: 'Wynagrodzenia i stypendia',
  materialy: 'Materiały i odczynniki',
  konferencje: 'Konferencje i publikacje OA',
  uslugi: 'Usługi obce i analizy',
};

export const ProjectsBudgetsModule: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<ResearchProject | null>(null);
  const [expenses, setExpenses] = useState<ProjectExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showProjectForm, setShowProjectForm] = useState(false);

  // Project form
  const [title, setTitle] = useState('');
  const [grantProgram, setGrantProgram] = useState('NCN PRELUDIUM 25');
  const [fundingSource, setFundingSource] = useState('Narodowe Centrum Nauki');
  const [currency, setCurrency] = useState<'PLN' | 'EUR'>('PLN');
  const [totalBudget, setTotalBudget] = useState('140000');
  const [startDate, setStartDate] = useState(() => daysFromToday(0));
  const [endDate, setEndDate] = useState(() => daysFromToday(365));
  const [summary, setSummary] = useState('');

  // Expense form
  const [expCategory, setExpCategory] = useState<ProjectExpense['category']>('aparatura');
  const [expTitle, setExpTitle] = useState('');
  const [expInvoice, setExpInvoice] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadProjects = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await listProjects(user.uid, isAdmin);
      setProjects(list);
      if (list.length > 0 && !selectedProject) {
        setSelectedProject(list[0]);
      } else if (selectedProject) {
        const updated = list.find((p) => p.id === selectedProject.id) || list[0] || null;
        setSelectedProject(updated);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProjects();
  }, [user?.uid, isAdmin]);

  useEffect(() => {
    if (!user || !selectedProject) {
      setExpenses([]);
      return;
    }
    void listProjectExpenses(selectedProject.id, user.uid, isAdmin).then(setExpenses);
  }, [selectedProject?.id, user?.uid, isAdmin]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSubmitting(true);
    try {
      await createProject(user.uid, {
        title,
        grantProgram,
        fundingSource,
        currency,
        totalBudget: Number(totalBudget) || 0,
        startDate,
        endDate,
        summary: summary.length >= 5 ? summary : `Projekt badawczy finansowany w programie ${grantProgram}.`,
      });
      setTitle('');
      setSummary('');
      setShowProjectForm(false);
      await loadProjects();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedProject || !expTitle.trim() || !expAmount) return;
    setSubmitting(true);
    try {
      await addProjectExpense(selectedProject.id, user.uid, {
        category: expCategory,
        title: expTitle,
        invoiceNumber: expInvoice || `FV/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`,
        amount: Number(expAmount),
      });
      setExpTitle('');
      setExpInvoice('');
      setExpAmount('');
      await loadProjects();
      const refreshed = await listProjectExpenses(selectedProject.id, user.uid, isAdmin);
      setExpenses(refreshed);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveExpense = async (expense: ProjectExpense, status: 'approved' | 'rejected') => {
    if (!selectedProject || !user) return;
    await updateExpenseStatus(selectedProject.id, expense, status);
    await loadProjects();
    const refreshed = await listProjectExpenses(selectedProject.id, user.uid, isAdmin);
    setExpenses(refreshed);
  };

  const chartData = useMemo(() => {
    const totals: Record<string, number> = {
      aparatura: 0,
      wynagrodzenia: 0,
      materialy: 0,
      konferencje: 0,
      uslugi: 0,
    };
    expenses.filter((exp) => exp.status !== 'rejected').forEach((exp) => {
      totals[exp.category] = (totals[exp.category] || 0) + exp.amount;
    });
    return Object.entries(totals).map(([key, value]) => ({
      name: CATEGORY_LABELS[key as ProjectExpense['category']].split(' ')[0],
      kwota: value,
    }));
  }, [expenses]);

  const totalPortfolioBudget = projects.reduce((sum, p) => sum + p.totalBudget, 0);
  const totalPortfolioSpent = projects.reduce((sum, p) => sum + p.spentBudget, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Projekty Naukowe, Budżety Grantowe i Rozliczenia
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Kontrola wydatkowania środków finansowych, księgowanie faktur w kategoriach kosztów oraz rozliczenia z kwesturą.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowProjectForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showProjectForm ? 'Ukryj formularz' : 'Nowy projekt grantowy'}
        </button>
      </div>

      {/* Portfolio KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Aktywne projekty badawcze</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {projects.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Łączny portfel finansowania</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {totalPortfolioBudget.toLocaleString('pl-PL')} PLN/EUR
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Zaksięgowane wydatki i faktury</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
            {totalPortfolioSpent.toLocaleString('pl-PL')} PLN/EUR
          </p>
        </div>
      </div>

      {/* New Project Form */}
      {showProjectForm && (
        <form
          onSubmit={handleCreateProject}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Rejestracja nowego projektu naukowego
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1.5 md:col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Tytuł projektu</span>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="np. System detekcji mikropęknięć kompozytów lotniczych"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Program grantowy</span>
              <input
                type="text"
                required
                value={grantProgram}
                onChange={(e) => setGrantProgram(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Instytucja finansująca</span>
              <input
                type="text"
                required
                value={fundingSource}
                onChange={(e) => setFundingSource(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Budżet całkowity</span>
              <input
                type="number"
                required
                min={0}
                value={totalBudget}
                onChange={(e) => setTotalBudget(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Waluta</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'PLN' | 'EUR')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="PLN">PLN</option>
                <option value="EUR">EUR</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Data rozpoczęcia</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Data zakończenia</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Streszczenie i kamienie milowe</span>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Główne zadania badawcze i oczekiwane rezultaty projektu..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowProjectForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-lg"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-blue-600 rounded-lg"
            >
              {submitting ? 'Zapisywanie...' : 'Utwórz projekt'}
            </button>
          </div>
        </form>
      )}

      {/* Projects Table + Selected Project Settlement Ledger */}
      {loading ? (
        <div className="h-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      ) : projects.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <Receipt className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Brak projektów badawczych w ewidencji
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Dodaj swój pierwszy projekt grantowy, aby rozliczać faktury i monitorować wydatkowanie budżetu.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Project List */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Lista projektów ({projects.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {projects.map((p) => {
                const pct = p.totalBudget > 0 ? Math.min(100, Math.round((p.spentBudget / p.totalBudget) * 100)) : 0;
                const active = selectedProject?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProject(p)}
                    className={`w-full text-left p-5 transition-colors space-y-2 ${
                      active
                        ? 'bg-blue-50/60 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {p.grantProgram} · {p.startDate} — {p.endDate}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                      {p.title}
                    </p>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      <span>
                        {p.spentBudget.toLocaleString('pl-PL')} / {p.totalBudget.toLocaleString('pl-PL')} {p.currency}
                      </span>
                      <span>{pct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Project Budget & Invoices */}
          {selectedProject && (
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedProject.fundingSource} · {selectedProject.grantProgram}
                  </p>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedProject.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                    {selectedProject.summary}
                  </p>
                </div>

                {/* Budget Distribution Chart */}
                <div className="pt-2">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-3">
                    Struktura zaksięgowanych kosztów wg kategorii ({selectedProject.currency})
                  </p>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#64748B" />
                        <YAxis tick={{ fontSize: 11 }} stroke="#64748B" />
                        <Tooltip />
                        <Bar dataKey="kwota" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Log New Expense / Invoice */}
                <form
                  onSubmit={handleAddExpense}
                  className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3"
                >
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Dodaj pozycję kosztową / fakturę do rozliczenia
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value as ProjectExpense['category'])}
                      className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="Nazwa wydatku (np. Kamera termowizyjna FLIR)"
                      className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      value={expInvoice}
                      onChange={(e) => setExpInvoice(e.target.value)}
                      placeholder="Nr faktury (np. FV/2026/0412)"
                      className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder={`Kwota (${selectedProject.currency})`}
                        className="flex-1 px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-blue-600 rounded-lg whitespace-nowrap"
                      >
                        Zaksięguj
                      </button>
                    </div>
                  </div>
                </form>

                {/* Expense Table */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                    Ewidencja faktur i rozliczeń ({expenses.length})
                  </h3>
                  {expenses.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Nie dodano jeszcze szczegółowych pozycji faktur dla tego projektu.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                            <th className="py-2 pr-3 font-medium">Pozycja i kategoria</th>
                            <th className="py-2 px-3 font-medium">Faktura</th>
                            <th className="py-2 px-3 font-medium text-right">Kwota</th>
                            <th className="py-2 pl-3 font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {expenses.map((exp) => (
                            <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                              <td className="py-2.5 pr-3">
                                <div className="font-medium text-slate-900 dark:text-white">{exp.title}</div>
                                <div className="text-xs text-slate-500">{CATEGORY_LABELS[exp.category]}</div>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                                {exp.invoiceNumber}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                                {exp.amount.toLocaleString('pl-PL')} {selectedProject.currency}
                              </td>
                              <td className="py-2.5 pl-3 text-right text-xs">
                                {isAdmin && exp.status === 'submitted' ? (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => void handleApproveExpense(exp, 'approved')}
                                      className="text-emerald-700 dark:text-emerald-400 font-medium hover:underline"
                                    >
                                      Zatwierdź
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleApproveExpense(exp, 'rejected')}
                                      className="text-red-600 dark:text-red-400 font-medium hover:underline"
                                    >
                                      Odrzuć
                                    </button>
                                  </div>
                                ) : (
                                  <span
                                    className={
                                      exp.status === 'approved'
                                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                        : exp.status === 'rejected'
                                          ? 'text-red-700 dark:text-red-400 font-medium'
                                          : 'text-amber-700 dark:text-amber-400 font-medium'
                                    }
                                  >
                                    {exp.status === 'approved'
                                      ? 'Rozliczona'
                                      : exp.status === 'rejected'
                                        ? 'Do korekty'
                                        : 'Złożona'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
