import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDay, parseDate, resourceTitle } from '../components/Schedule';
import { useAuth } from '../context/AuthContext';
import { POLISH_AND_EU_GRANTS } from '../data/academicCatalog';
import { daysFromToday, isoDate, monthGrid } from '../lib/dates';
import { listPodcasts, listProjects, listReservations } from '../lib/firestoreService';
import { locale, t } from '../lib/i18n';
import type { ModuleId, PodcastEpisode, ResearchProject, ResourceReservation } from '../types';

type Kind = 'reservation' | 'grant' | 'project' | 'podcast';

interface CalendarEvent {
  id: string;
  kind: Kind;
  date: string;
  time?: string;
  title: string;
  detail: string;
}

const KINDS: { id: Kind; tone: string; label: string; module: ModuleId }[] = [
  { id: 'reservation', tone: 'tone0', label: 'Rezerwacje', module: 'reservations' },
  { id: 'grant', tone: 'tone3', label: 'Terminy grantów', module: 'grants' },
  { id: 'project', tone: 'tone2', label: 'Projekty', module: 'projects-budgets' },
  { id: 'podcast', tone: 'tone1', label: 'Podcasty', module: 'podcasts' },
];

const kindOf = (id: Kind) => KINDS.find((k) => k.id === id)!;
const VISIBLE_PER_DAY = 3;

interface CalendarModuleProps {
  onNavigate: (module: ModuleId) => void;
  onBook: (date: string) => void;
}

export const CalendarModule: React.FC<CalendarModuleProps> = ({ onNavigate, onBook }) => {
  const { user, isAdmin } = useAuth();
  const today = daysFromToday(0);
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [hidden, setHidden] = useState<Kind[]>([]);
  const [reservations, setReservations] = useState<ResourceReservation[]>([]);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [podcasts, setPodcasts] = useState<PodcastEpisode[]>([]);

  useEffect(() => {
    if (!user) return;
    // Separate loads: one that fails shows a message and leaves the rest visible.
    void listReservations({ includePast: true }).then(setReservations);
    void listProjects(user.uid, isAdmin).then(setProjects);
    void listPodcasts().then(setPodcasts);
  }, [user?.uid, isAdmin]);

  const lang = locale();
  const byDay = useMemo(() => {
    const events: CalendarEvent[] = [
      ...reservations.map((r) => ({
        id: r.id,
        kind: 'reservation' as const,
        date: r.date,
        time: `${r.startTime}–${r.endTime}`,
        title: resourceTitle(r.resourceName),
        detail: `${r.circleName}, ${r.purpose}`,
      })),
      ...POLISH_AND_EU_GRANTS.map((g) => ({
        id: g.id,
        kind: 'grant' as const,
        date: g.deadline,
        title: t(g.title),
        detail: t('Koniec naboru, {0}', t(g.agency)),
      })),
      ...projects.flatMap((p) => [
        { id: `${p.id}-start`, kind: 'project' as const, date: p.startDate, title: p.title, detail: t('Początek projektu') },
        { id: `${p.id}-end`, kind: 'project' as const, date: p.endDate, title: p.title, detail: t('Koniec projektu') },
      ]),
      ...podcasts.map((p) => ({
        id: p.id,
        kind: 'podcast' as const,
        date: p.scheduledDate,
        title: p.title,
        detail: p.guestName ? t('Nagranie, gość: {0}', p.guestName) : t('Nagranie'),
      })),
    ];
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) {
      if (hidden.includes(e.kind)) continue;
      map.set(e.date, [...(map.get(e.date) ?? []), e]);
    }
    // Timed entries in order, then the all-day ones.
    map.forEach((list) => list.sort((a, b) => (a.time ?? '~').localeCompare(b.time ?? '~')));
    return map;
  }, [reservations, projects, podcasts, hidden, lang]);

  const days = monthGrid(month);
  const monthLabel = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(parseDate(`${month}-01`));
  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'short' });
  const dayEvents = byDay.get(selected) ?? [];

  const shiftMonth = (by: number) => {
    const d = parseDate(`${month}-01`);
    d.setMonth(d.getMonth() + by);
    const next = isoDate(d);
    setMonth(next.slice(0, 7));
    setSelected(today.startsWith(next.slice(0, 7)) ? today : next);
  };

  const pick = (iso: string) => {
    setSelected(iso);
    setMonth(iso.slice(0, 7));
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">{t('Kalendarz')}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
          {t('Rezerwacje, terminy grantów, projekty i nagrania w jednym miejscu.')}
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t('Pokaż w kalendarzu')}>
        {KINDS.map((k) => {
          const shown = !hidden.includes(k.id);
          return (
            <button
              key={k.id}
              type="button"
              aria-pressed={shown}
              onClick={() => setHidden((h) => (shown ? [...h, k.id] : h.filter((x) => x !== k.id)))}
              className={`${k.tone} inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-full ${
                shown
                  ? 'bg-white dark:bg-card text-slate-900 dark:text-white'
                  : 'ring-1 ring-inset ring-slate-300 dark:ring-slate-700 text-slate-500 dark:text-slate-300 line-through'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${shown ? 'mark' : 'bg-slate-300 dark:bg-slate-700'}`} />
              {t(k.label)}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-white dark:bg-card rounded-xl p-4 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white first-letter:uppercase" aria-live="polite">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => shiftMonth(-1)} aria-label={t('Poprzedni miesiąc')} className="p-2.5 rounded-full hover:bg-blue-100 dark:hover:bg-slate-800">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => pick(today)}
                className="px-4 py-2 text-sm font-semibold rounded-full border border-slate-200 dark:border-slate-700 hover:bg-blue-100 dark:hover:bg-slate-800"
              >
                {t('Dzisiaj')}
              </button>
              <button type="button" onClick={() => shiftMonth(1)} aria-label={t('Następny miesiąc')} className="p-2.5 rounded-full hover:bg-blue-100 dark:hover:bg-slate-800">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {days.slice(0, 7).map((iso) => (
              <span key={iso} className="pb-1 text-center text-xs text-slate-500 dark:text-slate-300">
                {weekday.format(parseDate(iso))}
              </span>
            ))}
            {days.map((iso) => {
              const events = byDay.get(iso) ?? [];
              const active = iso === selected;
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={active}
                  aria-current={iso === today ? 'date' : undefined}
                  aria-label={events.length > 0 ? t('{0}, wydarzenia: {1}', formatDay(iso), events.length) : formatDay(iso)}
                  onClick={() => pick(iso)}
                  className={`min-w-0 min-h-14 md:min-h-28 p-1 md:p-1.5 rounded-lg flex flex-col items-stretch gap-1 text-left ${
                    active ? 'bg-blue-100 dark:bg-slate-800 ring-2 ring-inset ring-blue-700 dark:ring-blue-400' : 'bg-slate-50 dark:bg-slate-950/40 hover:bg-blue-100 dark:hover:bg-slate-800'
                  } ${iso.startsWith(month) ? '' : 'opacity-50'}`}
                >
                  <span
                    className={`self-center md:self-start grid place-items-center min-w-7 h-7 px-1 rounded-full text-sm font-semibold ${
                      iso === today ? 'bg-slate-900 text-white dark:bg-blue-100 dark:text-slate-900' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {Number(iso.slice(8))}
                  </span>
                  <span className="flex justify-center gap-0.5 md:hidden">
                    {events.slice(0, 4).map((e) => (
                      <span key={e.id} className={`${kindOf(e.kind).tone} mark w-1.5 h-1.5 rounded-full`} />
                    ))}
                  </span>
                  {events.slice(0, VISIBLE_PER_DAY).map((e) => (
                    <span key={e.id} className={`${kindOf(e.kind).tone} slot hidden md:block px-1.5 py-0.5 rounded-md text-xs truncate text-slate-900 dark:text-white`}>
                      {e.title}
                    </span>
                  ))}
                  {events.length > VISIBLE_PER_DAY && (
                    <span className="hidden md:block px-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t('+{0} więcej', events.length - VISIBLE_PER_DAY)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-4 bg-white dark:bg-card rounded-xl p-5 sm:p-6 space-y-4 min-w-0">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{formatDay(selected)}</h2>
          {dayEvents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-300">{t('Nic nie zaplanowano na ten dzień.')}</p>
          ) : (
            <ul className="space-y-2">
              {dayEvents.map((e) => {
                const kind = kindOf(e.kind);
                const look = `${kind.tone} slot w-full px-3.5 py-3 rounded-lg text-left flex items-center gap-3 text-slate-900 dark:text-white`;
                const text = (
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-xs">{e.time ?? t(kind.label)}</span>
                    <span className="block text-sm font-semibold">{e.title}</span>
                    <span className="block text-xs">{e.detail}</span>
                  </span>
                );
                // The booking plan starts today, so past bookings have nowhere to open.
                if (e.kind === 'reservation' && e.date < today) return <li key={e.id} className={look}>{text}</li>;
                return (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => (e.kind === 'reservation' ? onBook(e.date) : onNavigate(kind.module))}
                      className={look}
                    >
                      {text}
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {selected >= today && (
            <button
              type="button"
              onClick={() => onBook(selected)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full"
            >
              <CalendarPlus className="w-4 h-4" />
              {t('Zarezerwuj ten dzień')}
            </button>
          )}
        </section>
      </div>
    </div>
  );
};
