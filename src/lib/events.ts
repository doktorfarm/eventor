import { POLISH_AND_EU_GRANTS } from '../data/academicCatalog';
import type { ModuleId, PodcastEpisode, ResearchProject, ResourceReservation } from '../types';
import { t } from './i18n';

export type EventKind = 'reservation' | 'grant' | 'project' | 'podcast';

export interface CalendarEvent {
  id: string;
  kind: EventKind;
  date: string;
  time?: string;
  title: string;
  detail: string;
}

export const EVENT_KINDS: { id: EventKind; tone: string; label: string; module: ModuleId }[] = [
  { id: 'reservation', tone: 'tone0', label: 'Rezerwacje', module: 'reservations' },
  { id: 'grant', tone: 'tone3', label: 'Terminy grantów', module: 'grants' },
  { id: 'project', tone: 'tone2', label: 'Projekty', module: 'projects-budgets' },
  { id: 'podcast', tone: 'tone1', label: 'Podcasty', module: 'podcasts' },
];

export const kindOf = (id: EventKind) => EVENT_KINDS.find((k) => k.id === id)!;

/** The name in the chosen language, without the room number, which the plate already shows. */
export const resourceTitle = (name: string) => t(name).replace(/\s*\([A-Z]-\d+\)$/, '');

/** Everything with a date, by day. Timed entries come first, in order, then the all-day ones. */
export function eventsByDay(
  { reservations, projects, podcasts }: {
    reservations: ResourceReservation[];
    projects: ResearchProject[];
    podcasts: PodcastEpisode[];
  },
  hidden: EventKind[] = []
): Map<string, CalendarEvent[]> {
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
  const days = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    if (!hidden.includes(e.kind)) days.set(e.date, [...(days.get(e.date) ?? []), e]);
  }
  days.forEach((list) => list.sort((a, b) => (a.time ?? '~').localeCompare(b.time ?? '~')));
  return days;
}
