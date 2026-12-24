import React, { useEffect, useState } from 'react';
import { BookOpen, Download, FlaskConical, Mic, Plus, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createPublication, listPublications } from '../lib/firestoreService';
import type { ModuleId, Publication, PublicationDraft } from '../types';
import { t } from '../lib/i18n';

interface ResearchPublicationsModuleProps {
  onSendToPodcast: (articleTitle: string, abstractText: string) => void;
  onNavigate: (module: ModuleId) => void;
  /** Opens the form with these fields, sent from Publication Workspace. */
  draft?: PublicationDraft;
}

export const ResearchPublicationsModule: React.FC<ResearchPublicationsModuleProps> = ({
  onSendToPodcast,
  onNavigate,
  draft,
}) => {
  const { user, profile } = useAuth();
  const [publications, setPublications] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(Boolean(draft));
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Create fields
  const [title, setTitle] = useState(draft?.title ?? '');
  const [authors, setAuthors] = useState(draft?.authors || profile?.displayName || '');
  const [journal, setJournal] = useState(draft?.journal ?? '');
  const [year, setYear] = useState('2026');
  const [doi, setDoi] = useState('');
  const [type, setType] = useState<Publication['type']>('article');
  const [status, setStatus] = useState<Publication['status']>('draft');
  const [abstractText, setAbstractText] = useState('');
  const [openAccess, setOpenAccess] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await listPublications(user.uid);
      setPublications(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [user?.uid]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSubmitting(true);
    try {
      await createPublication(user.uid, {
        title,
        authors: authors || profile?.displayName || t('Autor'),
        journal: journal || t('Czasopismo Uczelniane'),
        year: Number(year) || 2026,
        doi,
        type,
        status,
        abstractText: abstractText.length >= 5 ? abstractText : t('Abstrakt pracy badawczej: {0}.', title),
        openAccess,
      });
      setTitle('');
      setJournal('');
      setDoi('');
      setAbstractText('');
      setShowCreate(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  // Bridge for importing external research/publications (JSON or BibTeX)
  const handleExternalImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !importText.trim()) return;
    setImportFeedback(null);

    try {
      let importedCount = 0;
      const trimmed = importText.trim();
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const parsed = JSON.parse(trimmed);
        const items = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of items.slice(0, 5)) {
          if (item.title) {
            await createPublication(user.uid, {
              title: String(item.title),
              authors: String(item.authors || profile?.displayName || t('Zespół badawczy')),
              journal: String(item.journal || t('System zewnętrzny')),
              year: Number(item.year) || 2026,
              doi: String(item.doi || ''),
              type: 'article',
              status: 'draft',
              abstractText: String(item.abstractText || item.abstract || t('Zaimportowano z zewnętrznego systemu publikacji.')),
              openAccess: Boolean(item.openAccess ?? true),
            });
            importedCount++;
          }
        }
      } else {
        // Basic BibTeX parser
        const titleMatch = trimmed.match(/title\s*=\s*[{"]([^}"]+)[}"]/i);
        const authorMatch = trimmed.match(/author\s*=\s*[{"]([^}"]+)[}"]/i);
        const journalMatch = trimmed.match(/(?:journal|booktitle)\s*=\s*[{"]([^}"]+)[}"]/i);
        const yearMatch = trimmed.match(/year\s*=\s*[{"]?(\d{4})[}"]?/i);
        const doiMatch = trimmed.match(/doi\s*=\s*[{"]([^}"]+)[}"]/i);
        if (!titleMatch) {
          throw new Error(t('Nie rozpoznano pola title w formacie BibTeX ani JSON.'));
        }
        await createPublication(user.uid, {
          title: titleMatch[1],
          authors: authorMatch?.[1] || profile?.displayName || t('Autor'),
          journal: journalMatch?.[1] || t('Import BibTeX'),
          year: Number(yearMatch?.[1]) || 2026,
          doi: doiMatch?.[1] || '',
          type: 'article',
          status: 'draft',
          abstractText: t('Rekord zaimportowany bezpośrednio w formacie BibTeX.'),
          openAccess: true,
        });
        importedCount = 1;
      }

      setImportText('');
      setShowImport(false);
      setImportFeedback(t('Zaimportowano pomyślnie {0} rekord(y) z zewnętrznego systemu badań.', importedCount));
      await loadData();
    } catch (err) {
      setImportFeedback(
        err instanceof Error ? err.message : t('Błąd formatu danych. Użyj JSON lub BibTeX.')
      );
    }
  };

  const exportBibTeX = () => {
    const bib = publications
      .map(
        (p, idx) =>
          `@article{akademia_${p.year}_${idx + 1},\n  title={${p.title}},\n  author={${p.authors}},\n  journal={${p.journal}},\n  year={${p.year}}${p.doi ? `,\n  doi={${p.doi}}` : ''}\n}`
      )
      .join('\n\n');
    const blob = new Blob([bib], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'akademiaos-publikacje.bib';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {t('Badania i Publikacje Naukowe')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('Repozytorium manuskryptów, zbiorów danych i publikacji Open Access z konektorem BibTeX/JSON do podłączenia własnego systemu badawczego.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full whitespace-nowrap"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            {t('Zaprojektuj badanie')}
          </button>
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            {t('Import BibTeX / JSON')}
          </button>
          <button
            type="button"
            onClick={exportBibTeX}
            disabled={publications.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {t('Eksport .bib')}
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('Nowa publikacja')}
          </button>
        </div>
      </div>

      {importFeedback && (
        <div className="p-3.5 text-sm text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-lg">
          {importFeedback}
        </div>
      )}

      {/* External Research System Connector (BibTeX / JSON) */}
      {showImport && (
        <form
          onSubmit={handleExternalImport}
          className="bg-white dark:bg-card rounded-xl p-6 space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t('Konektor zewnętrznego systemu badań i publikacji (BibTeX / JSON)')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
              {t('Wklej wpis BibTeX lub tablicę JSON z Twojego systemu tworzenia badań, aby zsynchronizować dorobek z AkademiaOS, raportami dziekanatu i Studiem Podcastów AI.')}
            </p>
          </div>
          <textarea
            rows={5}
            required
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={'@article{kowalski2026,\n  title={Deep Learning in Photonic Biosensors},\n  author={J. Kowalski, A. Nowak},\n  journal={Nature Photonics},\n  year={2026},\n  doi={10.1038/s41566-026-0001}\n}'}
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              {t('Anuluj')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-full"
            >
              {t('Importuj do repozytorium')}
            </button>
          </div>
        </form>
      )}

      {/* Create Manuscript Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-card rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t('Dodaj badanie lub publikację')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1.5 md:col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Tytuł pracy')}</span>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Rok')}</span>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Autorzy')}</span>
              <input
                type="text"
                required
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Czasopismo / Konferencja')}</span>
              <input
                type="text"
                required
                value={journal}
                onChange={(e) => setJournal(e.target.value)}
                placeholder={t('np. IEEE Transactions, Nature, Springer')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('DOI (opcjonalnie)')}</span>
              <input
                type="text"
                value={doi}
                onChange={(e) => setDoi(e.target.value)}
                placeholder={t('10.1000/xyz123')}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Typ')}</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as Publication['type'])}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="article">{t('Artykuł naukowy')}</option>
                <option value="conference">{t('Referat konferencyjny')}</option>
                <option value="monograph">{t('Monografia / rozdział')}</option>
                <option value="dataset">{t('Zbiór danych (FAIR)')}</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Publication['status'])}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="draft">{t('Szkic / w przygotowaniu')}</option>
                <option value="review">{t('W recenzji (Peer Review)')}</option>
                <option value="published">{t('Opublikowany')}</option>
              </select>
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={openAccess}
                onChange={(e) => setOpenAccess(e.target.checked)}
                className="rounded border-slate-300"
              />
              {t('Publikacja Open Access')}
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Abstrakt / główne wnioski')}</span>
            <textarea
              rows={4}
              required
              minLength={5}
              value={abstractText}
              onChange={(e) => setAbstractText(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300"
            >
              {t('Anuluj')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-full"
            >
              {submitting ? t('Zapisywanie...') : t('Zapisz publikację')}
            </button>
          </div>
        </form>
      )}

      {/* Publications List */}
      {loading ? (
        <div className="h-40 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-card animate-pulse" />
      ) : publications.length === 0 ? (
        <div className="bg-white dark:bg-card rounded-xl p-10 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t('Repozytorium publikacji jest puste')}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('Dodaj swoją pierwszą publikację lub zaimportuj dorobek z pliku BibTeX / JSON.')}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-card rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {publications.map((pub) => (
            <article key={pub.id} className="p-6 space-y-3">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-300 font-mono">
                    {pub.year} · {pub.journal} {pub.doi ? `· DOI: ${pub.doi}` : ''} {pub.openAccess ? '· Open Access' : ''}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {pub.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{pub.authors}</p>
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    pub.status === 'published'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : pub.status === 'review'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-500'
                  }`}
                >
                  {pub.status === 'published'
                    ? t('Opublikowany')
                    : pub.status === 'review'
                      ? t('W recenzji')
                      : t('Szkic roboczy')}
                </span>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
                {pub.abstractText}
              </p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onSendToPodcast(pub.title, pub.abstractText)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <Mic className="w-3.5 h-3.5" />
                  {t('Zamień artykuł w podcast naukowy AI')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
