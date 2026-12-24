import React, { useEffect, useState } from 'react';
import { Download, FileCheck2, FileText, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  approveDeaneryReport,
  createDeaneryReport,
  listCircles,
  listDeaneryReports,
  listProjects,
  listPublications,
} from '../lib/firestoreService';
import type { DeaneryReport } from '../types';

export const DeaneryReportsModule: React.FC = () => {
  const { user, profile, isAdmin } = useAuth();
  const [reports, setReports] = useState<DeaneryReport[]>([]);
  const [circleName, setCircleName] = useState('Koło Naukowe Sztucznej Inteligencji i Robotyki');
  const [academicYear, setAcademicYear] = useState('2025/2026');
  const [highlights, setHighlights] = useState('');
  const [generatedText, setGeneratedText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metricsSnapshot, setMetricsSnapshot] = useState('');

  const loadReportsAndStats = async () => {
    if (!user) return;
    const [repList, circles, projects, pubs] = await Promise.all([
      listDeaneryReports(user.uid, isAdmin),
      listCircles(),
      listProjects(user.uid, isAdmin),
      listPublications(user.uid),
    ]);
    setReports(repList);
    const totalBudget = projects.reduce((acc, p) => acc + p.totalBudget, 0);
    const totalSpent = projects.reduce((acc, p) => acc + p.spentBudget, 0);
    setMetricsSnapshot(
      `Aktywne koła w systemie: ${circles.length}; Projekty badawcze: ${projects.length}; Portfel budżetowy: ${totalBudget.toLocaleString('pl-PL')} PLN; Wykorzystanie: ${totalSpent.toLocaleString('pl-PL')} PLN; Publikacje naukowe: ${pubs.length}.`
    );
  };

  useEffect(() => {
    void loadReportsAndStats();
  }, [user?.uid, isAdmin]);

  const handleGenerateAIReport = async () => {
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch('/api/ai/deanery-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          circleName,
          academicYear,
          faculty: profile?.faculty,
          metricsSummary: metricsSnapshot,
          highlights,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Błąd generowania raportu.');
      setGeneratedText(data.reportText || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się wygenerować raportu.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveReport = async (status: 'draft' | 'submitted') => {
    if (!user || !generatedText.trim()) return;
    setSaving(true);
    try {
      await createDeaneryReport(user.uid, {
        title: `Sprawozdanie roczne ${academicYear} — ${circleName}`,
        circleName,
        academicYear,
        summaryText: generatedText,
        status,
      });
      setGeneratedText('');
      await loadReportsAndStats();
    } finally {
      setSaving(false);
    }
  };

  const exportMarkdown = (title: string, text: string) => {
    const blob = new Blob([`# ${title}\n\n${text}`], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Automatyczne Raporty z Działalności dla Dziekanatu
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Synteza danych z projektów, rozliczeń budżetowych i dorobku publikacyjnego w gotowy dokument sprawozdawczy do złożenia w dziekanacie.
        </p>
      </div>

      {/* Generator Panel */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Generator sprawozdania dziekanatowego
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
              Dane źródłowe z bazy: {metricsSnapshot || 'Wczytywanie wskaźników...'}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block space-y-1.5 md:col-span-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Koło naukowe / jednostka</span>
            <input
              type="text"
              value={circleName}
              onChange={(e) => setCircleName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Rok akademicki</span>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Dodatkowe osiągnięcia, nagrody konferencyjne i wydarzenia do uwzględnienia
          </span>
          <textarea
            rows={3}
            value={highlights}
            onChange={(e) => setHighlights(e.target.value)}
            placeholder="np. I miejsce na Ogólnopolskiej Konferencji Robotyki, 3 warsztaty otwarte dla 120 studentów, złożony wniosek NCN PRELUDIUM..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleGenerateAIReport()}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            {generating ? 'Syntetyzowanie sprawozdania...' : 'Wygeneruj raport dla dziekanatu'}
          </button>
        </div>

        {generatedText && (
          <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Podgląd i edycja wygenerowanego raportu
              </span>
              <textarea
                rows={12}
                value={generatedText}
                onChange={(e) => setGeneratedText(e.target.value)}
                className="w-full px-4 py-3 text-sm leading-relaxed rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-sans"
              />
            </label>
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => exportMarkdown(`Raport_${academicYear}_${circleName}`, generatedText)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Pobierz Markdown
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveReport('draft')}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg"
              >
                Zapisz jako szkic
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveReport('submitted')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 rounded-lg"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                Przekaż do Dziekanatu
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Archive Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Archiwum sprawozdań dziekanatowych ({reports.length})
          </h2>
        </div>
        {reports.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nie zapisano jeszcze żadnego sprawozdania rocznego.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {reports.map((rep) => (
              <div key={rep.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 font-mono">
                    {rep.academicYear} · {rep.circleName}
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{rep.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 max-w-2xl">
                    {rep.summaryText}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span
                    className={`text-xs font-medium ${
                      rep.status === 'approved'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : rep.status === 'submitted'
                          ? 'text-blue-700 dark:text-blue-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {rep.status === 'approved'
                      ? 'Zatwierdzony przez Dziekanat'
                      : rep.status === 'submitted'
                        ? 'Złożony do weryfikacji'
                        : 'Szkic'}
                  </span>
                  <button
                    type="button"
                    onClick={() => exportMarkdown(rep.title, rep.summaryText)}
                    className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:underline"
                  >
                    Eksportuj
                  </button>
                  {isAdmin && rep.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => void approveDeaneryReport(rep.id).then(loadReportsAndStats)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
                    >
                      Zatwierdź
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
