import React, { useState } from 'react';
import { BookMarked, Check, Languages, Loader2 } from 'lucide-react';
import { postAi } from '../lib/api';
import { GRANT_KNOWLEDGE_BASE, LANGUAGE_FLASHCARDS } from '../data/academicCatalog';
import { t } from '../lib/i18n';

export const LanguagesAndGrantKBModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'languages' | 'grant-kb'>('languages');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [targetLanguage, setTargetLanguage] = useState('English (Academic C1)');
  const [taskType, setTaskType] = useState<'proofread' | 'vocab'>('proofread');
  const [userText, setUserText] = useState('');
  const [tutorOutput, setTutorOutput] = useState('');
  const [loadingTutor, setLoadingTutor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedKbId, setSelectedKbId] = useState(GRANT_KNOWLEDGE_BASE[0].id);

  const handleTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userText.trim()) return;
    setError(null);
    setLoadingTutor(true);
    try {
      const data = await postAi('language-tutor', { targetLanguage, taskType, userText });
      setTutorOutput(data.response || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Nie udało się uruchomić lektora językowego.'));
    } finally {
      setLoadingTutor(false);
    }
  };

  const activeKb = GRANT_KNOWLEDGE_BASE.find((k) => k.id === selectedKbId) || GRANT_KNOWLEDGE_BASE[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {t('Nauka Języków Obcych i Baza Wiedzy Grantowej')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('Akademicki lektor AI dla abstraktów i wystąpień w językach obcych oraz praktyczne szablony pisania wniosków NCN, MNiSW i Horyzont Europa.')}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-card ring-1 ring-slate-200 dark:ring-slate-800 rounded-full max-w-full shrink-0 overflow-x-auto self-start">
          <button
            type="button"
            onClick={() => setActiveTab('languages')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full whitespace-nowrap ${
              activeTab === 'languages'
                ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            {t('Moduł języków obcych')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('grant-kb')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full whitespace-nowrap ${
              activeTab === 'grant-kb'
                ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            {t('Baza wiedzy grantowej')}
          </button>
        </div>
      </div>

      {activeTab === 'languages' ? (
        <div className="space-y-8">
          {/* AI Language Tutor */}
          <section className="bg-white dark:bg-card rounded-xl p-6 space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t('Akademicki Lektor Językowy AI (Abstrakty, Granty, Konferencje)')}
            </h2>

            {error && (
              <div className="p-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleTutor} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Język docelowy')}</span>
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="English (Academic C1)">{t('Angielski akademicki (C1/C2)')}</option>
                    <option value="Deutsch (Wissenschaftssprache)">{t('Niemiecki naukowy (B2/C1)')}</option>
                    <option value="Français (Académique)">{t('Francuski akademicki')}</option>
                    <option value="Español (Académico)">{t('Hiszpański akademicki')}</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Tryb ćwiczenia')}</span>
                  <select
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value as 'proofread' | 'vocab')}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="proofread">{t('Korekta stylu naukowego i gramatyki')}</option>
                    <option value="vocab">{t('Zestaw akademickich kolokacji dla dziedziny')}</option>
                  </select>
                </label>
              </div>
              <textarea
                rows={3}
                required
                value={userText}
                onChange={(e) => setUserText(e.target.value)}
                placeholder={
                  taskType === 'proofread'
                    ? t('Wklej akapit abstraktu lub wniosku w języku obcym do korekty akademickiej...')
                    : t('Wpisz dziedzinę badań (np. robotyka medyczna, prawo AI, bioinformatyka)...')
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={loadingTutor}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60"
              >
                {loadingTutor && <Loader2 className="w-4 h-4 animate-spin" />}
                {loadingTutor ? t('Opracowywanie materiału...') : t('Uruchom lektora AI')}
              </button>
            </form>

            {tutorOutput && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                {tutorOutput}
              </div>
            )}
          </section>

          {/* Interactive Academic Flashcards */}
          <section className="space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t('Fiszki zwrotów akademickich i grantowych (kliknij, aby sprawdzić tłumaczenie)')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {LANGUAGE_FLASHCARDS.map((card) => {
                const open = Boolean(revealedIds[card.id]);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setRevealedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))}
                    className="text-left bg-white dark:bg-card border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 rounded-xl p-5 transition-colors flex flex-col justify-between gap-3 min-h-[168px]"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-500 dark:text-slate-300">{card.language}</p>
                      <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {card.term}
                      </p>
                    </div>
                    {open ? (
                      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                          {card.translation}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                          „{card.example}”
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">{t('Kliknij, aby odsłonić tłumaczenie i przykład')}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* KB List */}
          <div className="lg:col-span-5 bg-white dark:bg-card rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {GRANT_KNOWLEDGE_BASE.map((item) => {
              const active = item.id === activeKb.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedKbId(item.id)}
                  className={`w-full text-left p-5 transition-colors space-y-1 ${
                    active ? 'bg-blue-50/70 dark:bg-blue-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {t(item.category)} · {item.readTime}{' '}{t('czytania')}
                  </p>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {t(item.title)}
                  </h3>
                </button>
              );
            })}
          </div>

          {/* Active Guide */}
          <article className="lg:col-span-7 bg-white dark:bg-card rounded-xl p-6 space-y-5">
            <div className="space-y-1 pb-4 border-b border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-300">
                {t(activeKb.category)}{' '}{t('· Czas lektury:')}{' '}{activeKb.readTime}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {t(activeKb.title)}
              </h2>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {t(activeKb.summary)}
            </p>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {t('Lista kontrolna przed złożeniem wniosku')}
              </h3>
              <ul className="space-y-2.5">
                {activeKb.checklist.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                    <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{t(point)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      )}
    </div>
  );
};
