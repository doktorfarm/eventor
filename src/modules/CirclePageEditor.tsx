import React, { useEffect, useId, useState } from 'react';
import { ArrowLeft, Copy, ExternalLink, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CirclePageView } from '../components/CirclePageView';
import {
  circleFacts,
  circlePagePath,
  isEmail,
  isValidSlug,
  newPageContent,
  PAGE_LIMITS,
  PAGE_LINKS,
  PAGE_TONES,
  safeUrl,
  slugify,
  suggestSlug,
  tidyContent,
} from '../lib/circlePage';
import { getCirclePage, isPageAddressTaken, saveCirclePage } from '../lib/firestoreService';
import { shrinkImage } from '../lib/image';
import { CircleDetails } from './CircleDetails';
import type { CirclePageContent, ScientificCircle } from '../types';
import { t } from '../lib/i18n';

const input =
  'w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';
const label = 'text-xs font-medium text-slate-700 dark:text-slate-300';
const section = 'bg-white dark:bg-card rounded-xl p-6 space-y-4';
const sectionTitle = 'font-display text-base font-semibold text-slate-900 dark:text-white';
const quietButton =
  'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full transition-colors whitespace-nowrap disabled:opacity-60';

const LINK_LABELS = { website: 'Strona WWW', facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn' };

interface Props {
  circle: ScientificCircle;
  onClose: () => void;
  /** Called after each save, so the list of circles knows the new address. */
  onSaved: () => Promise<void>;
}

const PictureField: React.FC<{
  title: string;
  hint: string;
  value: string;
  kind: 'logo' | 'cover';
  onChange: (value: string) => void;
}> = ({ title, hint, value, kind, onChange }) => {
  const [error, setError] = useState(false);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    const picture = await shrinkImage(file, {
      maxSide: kind === 'logo' ? 320 : 1400,
      maxChars: PAGE_LIMITS[kind],
      transparent: kind === 'logo',
    });
    setError(picture === null);
    if (picture) onChange(picture);
  };
  return (
    <div className="space-y-2">
      <p className={label}>{title}</p>
      {value && (
        <img
          src={value}
          alt=""
          className={`rounded-lg border border-slate-200 dark:border-slate-700 ${kind === 'logo' ? 'h-24 w-24 object-contain bg-white p-1.5' : 'h-24 w-full object-cover'}`}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <label className={`${quietButton} cursor-pointer focus-within:outline-3 focus-within:outline-blue-500`}>
          <ImagePlus className="w-3.5 h-3.5" />
          {value ? t('Zmień') : t('Wybierz plik')}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label={title}
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {value && (
          <button type="button" onClick={() => onChange('')} className={quietButton}>
            {t('Usuń')}
          </button>
        )}
      </div>
      <p className={error ? 'text-xs text-red-700 dark:text-red-400' : 'text-xs text-slate-500 dark:text-slate-300'}>
        {error ? t('Nie udało się otworzyć tego obrazu. Wybierz plik JPG lub PNG.') : hint}
      </p>
    </div>
  );
};

export const CirclePageEditor: React.FC<Props> = ({ circle, onClose, onSaved }) => {
  const id = useId();
  const { user, isAdmin } = useAuth();
  const [content, setContent] = useState<CirclePageContent>(() => newPageContent(circle));
  const [slug, setSlug] = useState(circle.pageSlug ?? suggestSlug(circle));
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(circle.pageSlug ? 'loading' : 'ready');
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const published = circle.pagePublished === true;
  const approved = circle.status === 'active';

  // The editor replaces the list of circles, which may be scrolled far down.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    if (!circle.pageSlug) return;
    getCirclePage(circle.pageSlug)
      .then((page) => {
        // Never open an empty form over a page that could not be read.
        if (!page) return setState('failed');
        const { tagline, about, tone, logo, cover, highlights, team, meeting, contactEmail, links } = page;
        setContent({ tagline, about, tone, logo, cover, highlights, team, meeting, contactEmail, links });
        setState('ready');
      })
      .catch(() => setState('failed'));
    // The form is filled once; later saves must not overwrite what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = (part: Partial<CirclePageContent>) => {
    setContent((old) => ({ ...old, ...part }));
    setDirty(true);
    setError(null);
    setMessage(null);
  };

  const problem = (): string | null => {
    if (!isValidSlug(slug)) return t('Adres strony musi mieć od 3 do 60 znaków: małe litery bez polskich znaków, cyfry i myślniki.');
    if (content.contactEmail.trim() && !isEmail(content.contactEmail.trim())) return t('Sprawdź adres e-mail w kontakcie.');
    const badLink = PAGE_LINKS.find((l) => content.links[l].trim() && !safeUrl(content.links[l]));
    if (badLink) return t('Sprawdź link: {0}.', t(LINK_LABELS[badLink]));
    return null;
  };

  const save = async (publish: boolean) => {
    const found = problem();
    setError(found);
    setMessage(null);
    if (found) return setView('edit');
    setSaving(true);
    try {
      if (slug !== circle.pageSlug && (await isPageAddressTaken(slug, circle.id))) {
        setError(t('Ten adres zajęło już inne koło. Wybierz inny.'));
        return setView('edit');
      }
      const tidy = tidyContent(content);
      await saveCirclePage(circle, slug, tidy, publish);
      setContent(tidy);
      setDirty(false);
      await onSaved();
      setMessage(
        !publish
          ? t('Zapisano. Strona nie jest publiczna.')
          : approved
            ? t('Zapisano. Strona jest publiczna.')
            : t('Zapisano. Strona pokaże się publicznie, gdy administrator zatwierdzi konto koła.')
      );
    } catch {
      setError(t('Nie udało się zapisać strony. Sprawdź internet i spróbuj ponownie.'));
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (!dirty || window.confirm(t('Masz niezapisane zmiany. Zamknąć edytor?'))) onClose();
  };

  const setHighlight = (i: number, part: Partial<CirclePageContent['highlights'][number]>) =>
    change({ highlights: content.highlights.map((h, n) => (n === i ? { ...h, ...part } : h)) });
  const setPerson = (i: number, part: Partial<CirclePageContent['team'][number]>) =>
    change({ team: content.team.map((p, n) => (n === i ? { ...p, ...part } : p)) });

  const address = circle.pageSlug ? `${window.location.origin}${circlePagePath(circle.pageSlug)}` : '';

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setMessage(t('Skopiowano adres strony.'));
    } catch {
      setMessage(address);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <button type="button" onClick={close} className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline">
          <ArrowLeft className="w-4 h-4" />
          {t('Wszystkie koła')}
        </button>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {t('Strona wizytówka: {0}', circle.acronym)}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {published && approved
                ? t('Opublikowana. Każdy, kto ma link, może ją zobaczyć bez logowania.')
                : approved
                  ? t('Nieopublikowana. Widzi ją tylko zarząd koła.')
                  : t('Konto koła czeka na zatwierdzenie. Stronę możesz już przygotować.')}
            </p>
          </div>
          <div className="inline-flex p-1 bg-white dark:bg-card ring-1 ring-slate-200 dark:ring-slate-800 rounded-full self-start">
            {(['edit', 'preview'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`px-4 py-1.5 text-xs font-medium rounded-full ${
                  view === v ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {v === 'edit' ? t('Edycja') : t('Podgląd')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Kept mounted in the preview, so that unsaved corrections stay. */}
      {(isAdmin || circle.ownerId === user?.uid) && (
        <div hidden={view === 'preview'}>
          <CircleDetails circle={circle} onSaved={onSaved} />
        </div>
      )}

      {state === 'loading' && <p className="text-sm text-slate-600 dark:text-slate-300">{t('Wczytywanie strony...')}</p>}
      {state === 'failed' && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">{t('Nie udało się wczytać strony koła. Wróć do listy i spróbuj ponownie.')}</p>
      )}

      {state === 'ready' && view === 'preview' && (
        <CirclePageView page={{ ...tidyContent(content), ...circleFacts(circle), circleId: circle.id, slug }} />
      )}

      {state === 'ready' && view === 'edit' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-6 min-w-0">
            <section className={section}>
              <h2 className={sectionTitle}>{t('Adres i opis')}</h2>
              <div className="space-y-1.5">
                <label htmlFor={`${id}-slug`} className={label}>{t('Adres strony')}</label>
                <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                  <span className="pl-3 text-sm text-slate-500 dark:text-slate-300">/kolo/</span>
                  <input
                    id={`${id}-slug`}
                    type="text"
                    maxLength={60}
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'));
                      setDirty(true);
                      setError(null);
                      setMessage(null);
                    }}
                    onBlur={() => setSlug((s) => slugify(s))}
                    className="flex-1 min-w-0 pr-3 py-2 text-sm bg-transparent text-slate-900 dark:text-slate-100"
                  />
                </div>
                {circle.pageSlug && slug !== circle.pageSlug && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">{t('Po zmianie adresu stary link przestanie działać.')}</p>
                )}
              </div>
              <label className="block space-y-1.5">
                <span className={label}>{t('Hasło lub jedno zdanie o kole')}</span>
                <input
                  type="text"
                  maxLength={PAGE_LIMITS.tagline}
                  value={content.tagline}
                  onChange={(e) => change({ tagline: e.target.value })}
                  placeholder={t('np. Badamy sen studentów i uczymy statystyki')}
                  className={input}
                />
              </label>
              <label className="block space-y-1.5">
                <span className={label}>{t('O kole')}</span>
                <textarea
                  rows={8}
                  maxLength={PAGE_LIMITS.about}
                  value={content.about}
                  onChange={(e) => change({ about: e.target.value })}
                  className={input}
                />
              </label>
            </section>

            <section className={section}>
              <h2 className={sectionTitle}>{t('Projekty i osiągnięcia')}</h2>
              {content.highlights.map((h, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={h.title}
                      onChange={(e) => setHighlight(i, { title: e.target.value })}
                      aria-label={t('Tytuł {0}', i + 1)}
                      placeholder={t('Tytuł')}
                      className={input}
                    />
                    <button
                      type="button"
                      onClick={() => change({ highlights: content.highlights.filter((_, n) => n !== i) })}
                      aria-label={t('Usuń pozycję {0}', i + 1)}
                      className="p-2 text-slate-500 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={h.text}
                    onChange={(e) => setHighlight(i, { text: e.target.value })}
                    aria-label={t('Opis {0}', i + 1)}
                    placeholder={t('Krótki opis')}
                    className={input}
                  />
                </div>
              ))}
              {content.highlights.length < PAGE_LIMITS.highlights && (
                <button type="button" onClick={() => change({ highlights: [...content.highlights, { title: '', text: '' }] })} className={quietButton}>
                  <Plus className="w-3.5 h-3.5" />
                  {t('Dodaj projekt lub osiągnięcie')}
                </button>
              )}
            </section>
          </div>

          <div className="space-y-6 min-w-0">
            <section className={section}>
              <h2 className={sectionTitle}>{t('Wygląd')}</h2>
              <fieldset className="space-y-2">
                <legend className={label}>{t('Kolor strony')}</legend>
                <div className="flex flex-wrap gap-2.5">
                  {Array.from({ length: PAGE_TONES }, (_, tone) => (
                    <label key={tone} className={`tone${tone} relative cursor-pointer`}>
                      <input
                        type="radio"
                        name={`${id}-tone`}
                        checked={content.tone === tone}
                        onChange={() => change({ tone })}
                        aria-label={t('Kolor {0}', tone + 1)}
                        className="peer sr-only"
                      />
                      <span className="block w-10 h-10 rounded-full bg-(--tone) border-4 border-white dark:border-card ring-2 ring-transparent peer-checked:ring-slate-900 dark:peer-checked:ring-white peer-focus-visible:ring-blue-500" />
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <PictureField kind="logo" title={t('Logo koła')} hint={t('Najlepiej kwadratowe.')} value={content.logo} onChange={(logo) => change({ logo })} />
                <PictureField kind="cover" title={t('Zdjęcie główne')} hint={t('Zmniejszymy je automatycznie.')} value={content.cover} onChange={(cover) => change({ cover })} />
              </div>
            </section>

            <section className={section}>
              <h2 className={sectionTitle}>{t('Zespół')}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t('Strona jest publiczna. Wpisuj tylko osoby, które się na to zgodziły.')}
              </p>
              {content.team.map((p, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={100}
                    value={p.name}
                    onChange={(e) => setPerson(i, { name: e.target.value })}
                    aria-label={t('Imię i nazwisko {0}', i + 1)}
                    placeholder={t('Imię i nazwisko')}
                    className={input}
                  />
                  <input
                    type="text"
                    maxLength={100}
                    value={p.role}
                    onChange={(e) => setPerson(i, { role: e.target.value })}
                    aria-label={t('Funkcja {0}', i + 1)}
                    placeholder={t('Funkcja')}
                    className={input}
                  />
                  <button
                    type="button"
                    onClick={() => change({ team: content.team.filter((_, n) => n !== i) })}
                    aria-label={t('Usuń osobę {0}', i + 1)}
                    className="p-2 text-slate-500 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {content.team.length < PAGE_LIMITS.team && (
                <button type="button" onClick={() => change({ team: [...content.team, { name: '', role: '' }] })} className={quietButton}>
                  <Plus className="w-3.5 h-3.5" />
                  {t('Dodaj osobę')}
                </button>
              )}
            </section>

            <section className={section}>
              <h2 className={sectionTitle}>{t('Kontakt')}</h2>
              <label className="block space-y-1.5">
                <span className={label}>{t('Spotkania')}</span>
                <input
                  type="text"
                  maxLength={PAGE_LIMITS.meeting}
                  value={content.meeting}
                  onChange={(e) => change({ meeting: e.target.value })}
                  placeholder={t('np. wtorki o 18:00, sala B-204')}
                  className={input}
                />
              </label>
              <label className="block space-y-1.5">
                <span className={label}>{t('E-mail koła')}</span>
                <input
                  type="email"
                  maxLength={PAGE_LIMITS.contactEmail}
                  value={content.contactEmail}
                  onChange={(e) => change({ contactEmail: e.target.value })}
                  className={input}
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {PAGE_LINKS.map((link) => (
                  <label key={link} className="block space-y-1.5">
                    <span className={label}>{t(LINK_LABELS[link])}</span>
                    <input
                      type="text"
                      inputMode="url"
                      maxLength={PAGE_LIMITS.link}
                      value={content.links[link]}
                      onChange={(e) => change({ links: { ...content.links, [link]: e.target.value } })}
                      className={input}
                    />
                  </label>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {state === 'ready' && (
        <div className="sticky bottom-[calc(1rem+var(--tabs))] z-20 bg-white dark:bg-card rounded-xl border border-slate-200 dark:border-slate-800 px-5 py-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => void save(true)}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60"
          >
            {saving ? t('Zapisywanie...') : published ? t('Zapisz zmiany') : t('Opublikuj stronę')}
          </button>
          <button type="button" disabled={saving} onClick={() => void save(false)} className={quietButton}>
            {published ? t('Cofnij publikację') : t('Zapisz szkic')}
          </button>
          {published && approved && (
            <>
              <a href={address} target="_blank" rel="noopener noreferrer" className={quietButton}>
                <ExternalLink className="w-3.5 h-3.5" />
                {t('Otwórz stronę')}
              </a>
              <button type="button" onClick={() => void copyAddress()} className={quietButton}>
                <Copy className="w-3.5 h-3.5" />
                {t('Kopiuj link')}
              </button>
            </>
          )}
          <p role="status" className={`text-sm ${error ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-slate-300'}`}>
            {error ?? message ?? (dirty ? t('Masz niezapisane zmiany.') : '')}
          </p>
        </div>
      )}
    </div>
  );
};
