import React, { useState } from 'react';
import { DateLeaf, fullDate, inDays } from '../components/DateLeaf';
import { PageHeader } from '../components/PageHeader';
import { Segmented } from '../components/Segmented';
import { ChevronRight, ExternalLink, Loader2, Search } from 'lucide-react';
import { daysFromToday, firstAmount, isGrantOpen, sortGrants } from '../lib/dates';
import { postAi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { POLISH_AND_EU_GRANTS } from '../data/academicCatalog';
import { awardUserXP, createProject } from '../lib/firestoreService';
import type { GrantOpportunity, ModuleId } from '../types';
import { t } from '../lib/i18n';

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

  const filteredGrants = sortGrants(POLISH_AND_EU_GRANTS).filter((g) => {
    const q = search.toLowerCase();
    const matchText =
      t(g.title).toLowerCase().includes(q) ||
      t(g.agency).toLowerCase().includes(q) ||
      t(g.discipline).toLowerCase().includes(q) ||
      t(g.targetAudience).toLowerCase().includes(q) ||
      t(g.summary).toLowerCase().includes(q);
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
      const data = await postAi('grant-advisor', {
          mode: advisorMode,
          topic,
          applicantRole: profile?.role === 'student' ? 'student / koło naukowe' : 'naukowiec / doktorant',
          budgetNeed,
        });
      setAiResult(data.advice || '');
      if (user) {
        await awardUserXP(user.uid, 35);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : t('Nie udało się uruchomić doradcy grantowego.'));
    } finally {
      setLoadingAi(false);
    }
  };

  const handleCreateProjectFromGrant = async (grant: GrantOpportunity) => {
    if (!user) return;
    const numericEstimate = firstAmount(grant.maxAmount) ?? 100000;
    await createProject(user.uid, {
      title: t('Wniosek badawczy: {0}', t(grant.title)),
      grantProgram: t(grant.title),
      fundingSource: t(grant.agency),
      currency: grant.currency,
      totalBudget: numericEstimate,
      startDate: daysFromToday(0),
      endDate: daysFromToday(730),
      summary: t(grant.summary),
    });
    setStartedMsg(t('Utworzono roboczy projekt grantowy dla „{0}”.', t(grant.title)));
  };

  const openGrants = filteredGrants.filter((g) => isGrantOpen(g));
  const closedGrants = filteredGrants.filter((g) => !isGrantOpen(g));

  const renderGrant = (grant: GrantOpportunity) => {
    const open = isGrantOpen(grant);
    return (
      <article key={grant.id} className="p-5 sm:p-6 flex flex-col sm:flex-row gap-x-5 gap-y-3">
        <DateLeaf date={grant.deadline} tone={open ? 'tone3' : 'toneNone'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-x-6 gap-y-1">
            <div>
              <h3 className="text-lg font-bold leading-snug text-slate-900 dark:text-white">{t(grant.title)}</h3>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{t(grant.agency)}</p>
            </div>
            <div className="md:text-right md:max-w-[16rem] shrink-0">
              <p className="font-bold text-slate-900 dark:text-white">{t(grant.maxAmount)}</p>
              <p className={`text-sm ${open ? 'font-semibold text-orange-800 dark:text-orange-300' : 'text-slate-600 dark:text-slate-300'}`}>
                {open ? t('Koniec {0}', inDays(grant.deadline)) : t('Zakończony {0}', fullDate(grant.deadline))}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed max-w-3xl">{t(grant.summary)}</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
            <b className="font-semibold">{t('Dla kogo:')}</b> {t(grant.targetAudience)}. {t(grant.eligibility)}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            {open && (
              <button
                type="button"
                onClick={() => void handleCreateProjectFromGrant(grant)}
                className="px-4 h-10 text-sm font-semibold text-blue-800 dark:text-blue-200 bg-blue-100 dark:bg-slate-800 hover:bg-blue-200 dark:hover:bg-slate-700 rounded-full"
              >
                {t('Rozpocznij projekt z tego grantu')}
              </button>
            )}
            <a
              href={grant.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-300 hover:underline"
            >
              {t('Strona konkursu')}
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader module="grants" />

      {startedMsg && (
        <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-4">
          <span className="text-sm text-emerald-800 dark:text-emerald-300">{startedMsg}</span>
          <button
            type="button"
            onClick={() => onNavigate('projects-budgets')}
            className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 underline whitespace-nowrap"
          >
            {t('Przejdź do Projektów i Budżetów')}
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative basis-full sm:basis-80 grow max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Szukaj programu (NCN, ERC, MNiSW, MSCA, NAWA, COST...)')}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-card"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 min-w-0 max-w-full">
          <Segmented
            label={t('Zasięg')}
            value={scopeFilter}
            onChange={setScopeFilter}
            options={(['all', 'Krajowy (Polska)', 'Unia Europejska', 'Międzynarodowy'] as const).map((id) => ({ id, label: id === 'all' ? t('Wszystkie zasięgi') : t(id) }))}
          />
          <Segmented
            label={t('Waluta')}
            value={currencyFilter}
            onChange={setCurrencyFilter}
            options={(['all', 'PLN', 'EUR'] as const).map((id) => ({ id, label: id === 'all' ? 'PLN/EUR' : id }))}
          />
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('Otwarte nabory')}</h2>
        {openGrants.length > 0 ? (
          <div className="bg-white dark:bg-card rounded-xl divide-y divide-slate-200 dark:divide-slate-800">{openGrants.map(renderGrant)}</div>
        ) : (
          <p className="bg-white dark:bg-card rounded-xl p-6 text-sm text-slate-600 dark:text-slate-300">
            {t('Żaden otwarty nabór nie pasuje do filtrów. Zakończone konkursy zwykle wracają co roku, więc zajrzyj też niżej.')}
          </p>
        )}
      </section>

      {/* AI Grant Matcher & Reviewer */}
      <section className="bg-white dark:bg-card rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {t('Asystent grantowy AI')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
              {t('Dobierz optymalny konkurs pod swój temat lub sprawdź szkic wniosku względem kryteriów oceny panelowej.')}
            </p>
          </div>
          <Segmented
            label={t('Zadanie dla asystenta')}
            value={advisorMode}
            onChange={setAdvisorMode}
            options={[
              { id: 'match', label: t('Dobierz granty') },
              { id: 'review', label: t('Zrecenzuj szkic wniosku') },
            ]}
          />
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
                  ? t('Opisz temat badawczy, dyscyplinę i etap kariery')
                  : t('Wklej streszczenie lub fragment opisu skróconego wniosku')}
              </span>
              <textarea
                rows={3}
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={
                  advisorMode === 'match'
                    ? t('np. Jesteśmy kołem naukowym biotechnologii, chcemy opracować szybki biosensor elektrochemiczny do wykrywania metali ciężkich w wodzie...')
                    : t('Wklej hipotezę badawczą, cele projektu i zarys metodologii...')
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <div className="space-y-3 flex flex-col justify-between">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t('Zakres budżetu')}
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60"
              >
                {loadingAi && <Loader2 className="w-4 h-4 animate-spin" />}
                {loadingAi ? t('Analizowanie...') : advisorMode === 'match' ? t('Znajdź dopasowanie') : t('Oceń wniosek')}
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

      {closedGrants.length > 0 && (
        <details open={openGrants.length === 0 || search !== ''} className="group">
          <summary className="inline-flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white list-none [&::-webkit-details-marker]:hidden">
            <ChevronRight className="w-5 h-5 transition-transform group-open:rotate-90" />
            {t('Zakończone nabory')} {closedGrants.length}
          </summary>
          <div className="mt-3 bg-white dark:bg-card rounded-xl divide-y divide-slate-200 dark:divide-slate-800">{closedGrants.map(renderGrant)}</div>
        </details>
      )}
    </div>
  );
};
