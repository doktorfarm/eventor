import React, { useState } from 'react';
import { ExternalLink, Loader2, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { POLISH_AND_EU_GRANTS } from '../data/academicCatalog';
import { awardUserXP, createProject } from '../lib/firestoreService';
import type { GrantOpportunity, ModuleId } from '../types';

interface GrantsExplorerModuleProps {
  onNavigate: (module: ModuleId) => void;
}

export const GrantsExplorerModule: React.FC<GrantsExplorerModuleProps> = ({ onNavigate }) => {
  const { user, profile } = useAuth();
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | GrantOpportunity['scope']>('all');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | 'PLN' | 'EUR'>('all');

  // AI Grant Matcher & Proposal Reviewer
  const [advisorMode, setAdvisorMode] = useState<'match' | 'review'>('match');
  const [topic, setTopic] = useState('');
  const [budgetNeed, setBudgetNeed] = useState('do 200 000 PLN');
  const [aiResult, setAiResult] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [startedMsg, setStartedMsg] = useState<string | null>(null);

  const filteredGrants = POLISH_AND_EU_GRANTS.filter((g) => {
    const q = search.toLowerCase();
    const matchText =
      g.title.toLowerCase().includes(q) ||
      g.agency.toLowerCase().includes(q) ||
      g.discipline.toLowerCase().includes(q) ||
      g.targetAudience.toLowerCase().includes(q) ||
      g.summary.toLowerCase().includes(q);
    if (!matchText) return false;
    if (scopeFilter !== 'all' && g.scope !== scopeFilter) return false;
    if (currencyFilter !== 'all' && g.currency !== currencyFilter) return false;
    return true;
  });

  const handleRunAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setAiError(null);
    setLoadingAi(true);
    try {
      const res = await fetch('/api/ai/grant-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: advisorMode,
          topic,
          applicantRole: profile?.role === 'student' ? 'student / koło naukowe' : 'naukowiec / doktorant',
          budgetNeed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Błąd analizy grantowej.');
      setAiResult(data.advice || '');
      if (user) {
        await awardUserXP(user.uid, 35);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Nie udało się uruchomić doradcy grantowego.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleCreateProjectFromGrant = async (grant: GrantOpportunity) => {
    if (!user) return;
    const numericEstimate = parseInt(grant.maxAmount.replace(/\D/g, ''), 10) || 100000;
    await createProject(user.uid, {
      title: `Wniosek badawczy: ${grant.title}`,
      grantProgram: grant.title,
      fundingSource: grant.agency,
      currency: grant.currency,
      totalBudget: numericEstimate,
      startDate: '2026-10-01',
      endDate: '2028-09-30',
      summary: grant.summary,
    });
    setStartedMsg(`Utworzono roboczy projekt grantowy dla „${grant.title}”.`);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Wyszukiwarka Grantów — Polska, Unia Europejska i Świat
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Aktualny przegląd krajowych (NCN, NCBR, MNiSW, FNP, NAWA) oraz unijnych i międzynarodowych funduszy (Horyzont Europa, ERC, MSCA, COST, Erasmus+, DAAD, Fulbright) dla polskich uczelni.
        </p>
      </div>

      {/* AI Grant Matcher & Reviewer */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Asystent Dopasowania i Recenzji Wniosków Grantowych AI
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Dobierz optymalny konkurs pod swój temat lub sprawdź szkic wniosku względem kryteriów oceny panelowej.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setAdvisorMode('match')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                advisorMode === 'match'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Dobierz granty
            </button>
            <button
              type="button"
              onClick={() => setAdvisorMode('review')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                advisorMode === 'review'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Zrecenzuj szkic wniosku
            </button>
          </div>
        </div>

        {aiError && (
          <div className="p-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
            {aiError}
          </div>
        )}

        <form onSubmit={handleRunAdvisor} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <label className="block space-y-1.5 md:col-span-3">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {advisorMode === 'match'
                  ? 'Opisz temat badawczy, dyscyplinę i etap kariery'
                  : 'Wklej streszczenie lub fragment opisu skróconego wniosku'}
              </span>
              <textarea
                rows={3}
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={
                  advisorMode === 'match'
                    ? 'np. Jesteśmy kołem naukowym biotechnologii, chcemy opracować szybki biosensor elektrochemiczny do wykrywania metali ciężkich w wodzie...'
                    : 'Wklej hipotezę badawczą, cele projektu i zarys metodologii...'
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <div className="space-y-3 flex flex-col justify-between">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Zakres budżetu
                </span>
                <input
                  type="text"
                  value={budgetNeed}
                  onChange={(e) => setBudgetNeed(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <button
                type="submit"
                disabled={loadingAi}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
              >
                {loadingAi && <Loader2 className="w-4 h-4 animate-spin" />}
                {loadingAi ? 'Analizowanie...' : advisorMode === 'match' ? 'Znajdź dopasowanie' : 'Oceń wniosek'}
              </button>
            </div>
          </div>
        </form>

        {aiResult && (
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            {aiResult}
          </div>
        )}
      </section>

      {startedMsg && (
        <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-4">
          <span className="text-sm text-emerald-800 dark:text-emerald-300">{startedMsg}</span>
          <button
            type="button"
            onClick={() => onNavigate('projects-budgets')}
            className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 underline whitespace-nowrap"
          >
            Przejdź do Projektów i Budżetów
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj programu (NCN, ERC, MNiSW, MSCA, NAWA, COST...)"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {(['all', 'Krajowy (Polska)', 'Unia Europejska', 'Międzynarodowy'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setScopeFilter(sc)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  scopeFilter === sc
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {sc === 'all' ? 'Wszystkie zasięgi' : sc}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {(['all', 'PLN', 'EUR'] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrencyFilter(cur)}
                className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-md ${
                  currencyFilter === cur
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {cur === 'all' ? 'PLN/EUR' : cur}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grants Catalog Table/List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
        {filteredGrants.map((grant) => (
          <article key={grant.id} className="p-6 space-y-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {grant.scope} · {grant.agency} · {grant.discipline}
                </p>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {grant.title}
                </h3>
              </div>
              <div className="md:text-right shrink-0 space-y-0.5">
                <p className="font-mono text-sm font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                  {grant.maxAmount}
                </p>
                <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  Nabór do: {grant.deadline}
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
              {grant.summary}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adresaci: {grant.targetAudience} · Kwalifikowalność: {grant.eligibility}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => void handleCreateProjectFromGrant(grant)}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 rounded-lg whitespace-nowrap"
              >
                Rozpocznij projekt z tego grantu
              </button>
              <a
                href={grant.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Strona konkursu
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
