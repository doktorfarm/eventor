import React, { useEffect, useMemo, useState } from 'react';
import { fullDate } from '../components/DateLeaf';
import { PageHeader } from '../components/PageHeader';
import { Segmented } from '../components/Segmented';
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
import { locale, t } from '../lib/i18n';

const CATEGORY_LABELS: Record<ProjectExpense['category'], string> = {
  aparatura: 'Aparatura badawcza',
  wynagrodzenia: 'Wynagrodzenia i stypendia',
  materialy: 'Materiały i odczynniki',
  konferencje: 'Konferencje i publikacje OA',
  uslugi: 'Usługi obce i analizy',
};

export const ProjectsBudgetsModule: React.FC = () => {
  const { user, isAdmin, canDecideFor } = useAuth();
  // Admins do their own research too, so they start with it and can switch to everyone's.
  const [showAll, setShowAll] = useState(false);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<ResearchProject | null>(null);
  const [expenses, setExpenses] = useState<ProjectExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showProjectForm, setShowProjectForm] = useState(false);

  // Project form
  const [title, setTitle] = useState('');
  const [grantProgram, setGrantProgram] = useState('NCN PRELUDIUM 25');
  const [fundingSource, setFundingSource] = useState(t('Narodowe Centrum Nauki'));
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
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadProjects = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await listProjects(user.uid, isAdmin && showAll);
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
  }, [user?.uid, isAdmin, showAll]);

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
        summary: summary.length >= 5 ? summary : t('Projekt badawczy finansowany w programie {0}.', grantProgram),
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
      setShowExpenseForm(false);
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

  /** Largest category first; rejected invoices do not count. */
  const byCategory = useMemo(() => {
    const totals = new Map<ProjectExpense['category'], number>();
    for (const exp of expenses) {
      if (exp.status !== 'rejected') totals.set(exp.category, (totals.get(exp.category) ?? 0) + exp.amount);
    }
    return [...totals].sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  // Amounts in different currencies cannot be added up, so each one has its own line.
  const portfolio = (['PLN', 'EUR'] as const)
    .map((cur) => {
      const own = projects.filter((p) => p.currency === cur);
      const total = own.reduce((sum, p) => sum + p.totalBudget, 0);
      const spent = own.reduce((sum, p) => sum + p.spentBudget, 0);
      return { cur, count: own.length, total, spent, pct: total > 0 ? Math.min(100, Math.round((spent / total) * 100)) : 0 };
    })
    .filter((row) => row.count > 0);
  const money = (amount: number, cur: string) => `${amount.toLocaleString(locale())} ${cur}`;

  return (
    <div className="space-y-8">
      <PageHeader module="projects-budgets">
        <button
          type="button"
          onClick={() => setShowProjectForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showProjectForm ? t('Ukryj formularz') : t('Nowy projekt grantowy')}
        </button>
      </PageHeader>

      {isAdmin && (
        <Segmented
          label={t('Czyje projekty pokazać')}
          value={showAll ? 'all' : 'mine'}
          onChange={(id) => setShowAll(id === 'all')}
          options={[
            { id: 'mine', label: t('Moje badania') },
            { id: 'all', label: t('Wszystkie projekty') },
          ]}
        />
      )}

      {/* What is left, per currency */}
      {portfolio.length > 0 && (
        <section aria-label={t('Budżet łącznie')} className="tone0 rounded-xl bg-blue-700 text-white px-6 sm:px-8 py-6 grid gap-6">
          {portfolio.map(({ cur, total, spent, pct }) => (
            <div key={cur} className="grid md:grid-cols-[auto_1fr] items-end gap-x-10 gap-y-3">
              <p>
                <span className="block text-sm text-blue-100">{t('Zostało do wydania')}</span>
                <span className="block text-3xl sm:text-4xl font-extrabold tracking-tight" style={{ fontStretch: '112%' }}>{money(total - spent, cur)}</span>
              </p>
              <div className="pb-1">
                <div className="h-2.5 rounded-full bg-white/25 overflow-hidden">
                  <span className="block h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 flex flex-wrap justify-between gap-x-6 text-sm">
                  <span>{t('Wydano {0}', `${money(spent, cur)} (${pct}%)`)}</span>
                  <span>{t('Przyznano {0}', money(total, cur))}</span>
                </p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* New Project Form */}
      {showProjectForm && (
        <form
          onSubmit={handleCreateProject}
          className="bg-white dark:bg-card rounded-xl p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {t('Nowy projekt')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1.5 md:col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Tytuł projektu')}</span>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('np. System detekcji mikropęknięć kompozytów lotniczych')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Program grantowy')}</span>
              <input
                type="text"
                required
                value={grantProgram}
                onChange={(e) => setGrantProgram(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Instytucja finansująca')}</span>
              <input
                type="text"
                required
                value={fundingSource}
                onChange={(e) => setFundingSource(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Budżet całkowity')}</span>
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
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Waluta')}</span>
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
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Data rozpoczęcia')}</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Data zakończenia')}</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Streszczenie i kamienie milowe')}</span>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={t('Główne zadania badawcze i oczekiwane rezultaty projektu...')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowProjectForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-full"
            >
              {t('Anuluj')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-full"
            >
              {submitting ? t('Zapisywanie...') : t('Utwórz projekt')}
            </button>
          </div>
        </form>
      )}

      {/* Projects Table + Selected Project Settlement Ledger */}
      {loading ? (
        <div className="h-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-card animate-pulse" />
      ) : projects.length === 0 ? (
        <div className="bg-white dark:bg-card rounded-xl p-10 text-center space-y-3">
          <Receipt className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t('Brak projektów badawczych w ewidencji')}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('Dodaj swój pierwszy projekt grantowy, aby rozliczać faktury i monitorować wydatkowanie budżetu.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Project List */}
          <div className="lg:col-span-5 bg-white dark:bg-card rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {t('Projekty')} {projects.length}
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
                    aria-current={active || undefined}
                    className={`w-full text-left px-5 py-4 transition-colors ${
                      active
                        ? 'bg-blue-100 dark:bg-slate-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="block font-semibold leading-snug text-slate-900 dark:text-white">{p.title}</span>
                    <span className="block mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                      {p.grantProgram}{showAll && p.ownerId === user?.uid && `, ${t('Twój projekt')}`}
                    </span>
                    <span className={`meter tone0 block mt-3 ${active ? 'bg-white! dark:bg-slate-900!' : ''}`}><span style={{ width: `${pct}%` }} /></span>
                    <span className="mt-1.5 flex justify-between gap-3 text-sm text-slate-600 dark:text-slate-300">
                      <span>{t('Wydano {0}%', pct)}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{t('Zostało {0}', money(p.totalBudget - p.spentBudget, p.currency))}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Project Budget & Invoices */}
          {selectedProject && (
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white dark:bg-card rounded-xl p-6 space-y-5">
                <div>
                  <h2 className="text-xl font-bold leading-snug text-slate-900 dark:text-white">{selectedProject.title}</h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{selectedProject.summary}</p>
                  <dl className="mt-4 grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                    <div>
                      <dt className="text-slate-600 dark:text-slate-300">{t('Finansowanie')}</dt>
                      <dd className="font-semibold text-slate-900 dark:text-white">{selectedProject.fundingSource}, {selectedProject.grantProgram}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-600 dark:text-slate-300">{t('Czas trwania')}</dt>
                      <dd className="font-semibold text-slate-900 dark:text-white">{fullDate(selectedProject.startDate)} – {fullDate(selectedProject.endDate)}</dd>
                    </div>
                  </dl>
                </div>

                {byCategory.length > 0 && (
                  <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
                    <h3 className="font-bold text-slate-900 dark:text-white">{t('Na co idą pieniądze')}</h3>
                    <ul className="mt-3 space-y-3">
                      {byCategory.map(([category, amount]) => (
                        <li key={category}>
                          <p className="flex justify-between gap-4 text-sm">
                            <span>{t(CATEGORY_LABELS[category])}</span>
                            <span className="font-semibold whitespace-nowrap">{money(amount, selectedProject.currency)}</span>
                          </p>
                          <div className="meter tone2 mt-1.5"><span style={{ width: `${(amount / byCategory[0][1]) * 100}%` }} /></div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Expense Table */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <h3 className="font-bold text-slate-900 dark:text-white">{t('Faktury')} {expenses.length > 0 && expenses.length}</h3>
                    <button
                      type="button"
                      aria-expanded={showExpenseForm}
                      onClick={() => setShowExpenseForm((v) => !v)}
                      className="px-4 h-10 text-sm font-semibold rounded-full text-blue-800 dark:text-blue-200 bg-blue-100 dark:bg-slate-800 hover:bg-blue-200 dark:hover:bg-slate-700"
                    >
                      {showExpenseForm ? t('Ukryj formularz') : t('Dodaj fakturę')}
                    </button>
                  </div>
                  {showExpenseForm && (
                <form onSubmit={handleAddExpense} className="mb-5 p-4 rounded-lg bg-slate-100 dark:bg-slate-950">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value as ProjectExpense['category'])}
                      className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {t(label)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder={t('Nazwa wydatku (np. Kamera termowizyjna FLIR)')}
                      className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      value={expInvoice}
                      onChange={(e) => setExpInvoice(e.target.value)}
                      placeholder={t('Nr faktury (np. FV/2026/0412)')}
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
                        placeholder={t('Kwota ({0})', selectedProject.currency)}
                        className="flex-1 min-w-0 px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-full whitespace-nowrap"
                      >
                        {t('Zaksięguj')}
                      </button>
                    </div>
                  </div>
                </form>
                  )}
                  {expenses.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-300">
                      {t('Nie dodano jeszcze szczegółowych pozycji faktur dla tego projektu.')}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-xs text-slate-500 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                            <th className="py-2 pr-3 font-medium">{t('Pozycja i kategoria')}</th>
                            <th className="py-2 px-3 font-medium">{t('Faktura')}</th>
                            <th className="py-2 px-3 font-medium text-right">{t('Kwota')}</th>
                            <th className="py-2 pl-3 font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {expenses.map((exp) => (
                            <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                              <td className="py-2.5 pr-3">
                                <div className="font-medium text-slate-900 dark:text-white">{exp.title}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-300">{t(CATEGORY_LABELS[exp.category])}</div>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                                {exp.invoiceNumber}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                                {exp.amount.toLocaleString(locale())} {selectedProject.currency}
                              </td>
                              <td className="py-2.5 pl-3 text-right text-xs">
                                {canDecideFor(exp.ownerId) && exp.status === 'submitted' ? (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => void handleApproveExpense(exp, 'approved')}
                                      className="text-emerald-700 dark:text-emerald-400 font-medium hover:underline"
                                    >
                                      {t('Zatwierdź')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleApproveExpense(exp, 'rejected')}
                                      className="text-red-600 dark:text-red-400 font-medium hover:underline"
                                    >
                                      {t('Odrzuć')}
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
                                      ? t('Rozliczona')
                                      : exp.status === 'rejected'
                                        ? t('Do korekty')
                                        : t('Złożona')}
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
