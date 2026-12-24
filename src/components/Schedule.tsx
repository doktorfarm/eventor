import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { UNIVERSITY_RESOURCES } from '../data/academicCatalog';
import { daysFromToday, isoDate } from '../lib/dates';
import type { ResourceReservation } from '../types';
import { locale, t } from '../lib/i18n';

const HOUR_HEIGHT = 64;


/** Midday, so that a change to summer time never moves the date. */
export const parseDate = (iso: string) => new Date(`${iso}T12:00:00`);

const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
};

const clock = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

export function formatDay(iso: string): string {
  const label = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(parseDate(iso));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Short code and colour of a room or a piece of equipment. */
export function resourceMark(name: string): { code: string; tone: string } {
  const index = UNIVERSITY_RESOURCES.findIndex((r) => r.name === name);
  if (index >= 0) return { code: UNIVERSITY_RESOURCES[index].code, tone: `tone${index % 6}` };
  return { code: name.slice(0, 4).toUpperCase(), tone: 'toneNone' };
}

/** The name in the chosen language, without the room number, which the plate already shows. */
export const resourceTitle = (name: string) => t(name).replace(/\s*\([A-Z]-\d+\)$/, '');

export const RoomPlate: React.FC<{ name: string }> = ({ name }) => {
  const { code, tone } = resourceMark(name);
  return <span className={`plate ${tone}`}>{code}</span>;
};

/** Coloured banner with the booking that is running or comes next. */
export const NextUpHero: React.FC<{ reservations: ResourceReservation[]; onOpen: () => void }> = ({
  reservations,
  onOpen,
}) => {
  const now = new Date();
  const today = isoDate(now);
  const time = clock(now);
  const ahead = reservations.filter((r) => r.date > today || r.endTime > time);
  const [next, after] = ahead;

  if (!next) {
    return (
      <section className="rounded-xl bg-blue-700 text-white p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold">{t('Nie masz żadnych rezerwacji')}</h2>
          <p className="text-sm text-blue-100">{t('Zarezerwuj salę, studio lub sprzęt, a termin pojawi się tutaj.')}</p>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="self-start sm:self-auto px-5 py-2.5 text-sm font-semibold bg-white text-blue-800 hover:bg-blue-100 rounded-full whitespace-nowrap"
        >
          {t('Zarezerwuj termin')}
        </button>
      </section>
    );
  }

  const { code, tone } = resourceMark(next.resourceName);
  const running = next.date === today && next.startTime <= time;
  const status = running
    ? t('Trwa do {0}', next.endTime)
    : next.date === today
      ? t('Dzisiaj o {0}', next.startTime)
      : next.date === daysFromToday(1)
        ? t('Jutro o {0}', next.startTime)
        : formatDay(next.date);

  return (
    <section className={`${tone} rounded-xl text-white overflow-hidden`} style={{ background: 'var(--tone)' }}>
      <div className="p-7 flex flex-col md:flex-row md:items-center gap-x-10 gap-y-5">
        <div className="shrink-0">
          <p className="text-sm font-semibold">{next.resourceType === 'room' ? t('Sala') : t('Sprzęt')}</p>
          <p className="text-5xl font-extrabold tracking-tight leading-none my-1" style={{ fontStretch: '112%' }}>
            {code}
          </p>
          <p className="text-sm font-semibold">{t(next.location).split(' · ')[0]}</p>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <span className="inline-block px-3.5 py-1 text-xs font-bold bg-white rounded-full" style={{ color: 'var(--tone)' }}>
            {status}
          </span>
          <h2 className="text-2xl lg:text-3xl font-bold">{resourceTitle(next.resourceName)}</h2>
          <p className="text-sm font-bold tabular-nums">
            {next.startTime} – {next.endTime}
          </p>
          <p className="text-sm">
            {next.circleName}, {next.purpose}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="self-start md:self-center px-5 py-2.5 text-sm font-semibold bg-white text-slate-900 hover:bg-blue-100 rounded-full whitespace-nowrap"
        >
          {t('Otwórz plan')}
        </button>
      </div>
      {after && (
        <button
          type="button"
          onClick={onOpen}
          className="w-full px-7 py-3.5 bg-black/20 hover:bg-black/25 flex items-center gap-3 text-sm text-left"
        >
          <span className="whitespace-nowrap tabular-nums">
            {t('Potem')}{' '}{after.date === next.date ? '' : `${parseDate(after.date).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })} `}
            {t('o {0}', after.startTime)}
          </span>
          <span className="px-2 py-1 rounded-md bg-white text-slate-900 font-bold leading-none" style={{ fontStretch: '75%' }}>
            {resourceMark(after.resourceName).code}
          </span>
          <span className="font-semibold truncate flex-1">{resourceTitle(after.resourceName)}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      )}
    </section>
  );
};

/** Puts bookings that overlap next to each other. */
function layOut(items: ResourceReservation[]) {
  const placed: { item: ResourceReservation; lane: number; lanes: number }[] = [];
  let group: typeof placed = [];
  let laneEnds: string[] = [];
  let groupEnd = '';
  const close = () => {
    group.forEach((g) => (g.lanes = laneEnds.length));
    group = [];
    laneEnds = [];
  };
  for (const item of items) {
    if (group.length > 0 && item.startTime >= groupEnd) close();
    let lane = laneEnds.findIndex((end) => end <= item.startTime);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = item.endTime;
    if (group.length === 0 || item.endTime > groupEnd) groupEnd = item.endTime;
    const entry = { item, lane, lanes: 1 };
    group.push(entry);
    placed.push(entry);
  }
  close();
  return placed;
}

/** Week strip and the bookings of the chosen day on a time axis. */
export const DaySchedule: React.FC<{
  reservations: ResourceReservation[];
  loading: boolean;
  day: string;
  onDayChange: (iso: string) => void;
  canCancel: (r: ResourceReservation) => boolean;
  onCancel: (r: ResourceReservation) => void;
}> = ({ reservations, loading, day, onDayChange, canCancel, onCancel }) => {
  const [confirming, setConfirming] = useState<string | null>(null);
  const today = daysFromToday(0);
  const shortDay = new Intl.DateTimeFormat(locale(), { weekday: 'short' });

  const week = useMemo(() => {
    const monday = parseDate(day);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [day]);

  const shiftWeek = (weeks: number) => {
    const d = parseDate(day);
    d.setDate(d.getDate() + weeks * 7);
    onDayChange(isoDate(d));
  };

  const items = reservations.filter((r) => r.date === day);
  const firstHour = Math.min(8, ...items.map((r) => Math.floor(minutes(r.startTime) / 60)));
  const lastHour = Math.max(18, ...items.map((r) => Math.ceil(minutes(r.endTime) / 60)));
  const hours = Array.from({ length: lastHour - firstHour + 1 }, (_, i) => firstHour + i);
  const top = (time: string) => ((minutes(time) - firstHour * 60) / 60) * HOUR_HEIGHT;
  const now = clock(new Date());
  const showNow = day === today && minutes(now) >= firstHour * 60 && minutes(now) <= lastHour * 60;

  return (
    <section className="bg-white dark:bg-card rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{formatDay(day)}</h2>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => shiftWeek(-1)} aria-label={t('Poprzedni tydzień')} className="p-2.5 rounded-full hover:bg-blue-100 dark:hover:bg-slate-800">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDayChange(today)}
            className="px-4 py-2 text-sm font-semibold rounded-full border border-slate-200 dark:border-slate-700 hover:bg-blue-100 dark:hover:bg-slate-800"
          >
            {t('Dzisiaj')}
          </button>
          <button type="button" onClick={() => shiftWeek(1)} aria-label={t('Następny tydzień')} className="p-2.5 rounded-full hover:bg-blue-100 dark:hover:bg-slate-800">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7">
        {week.map((d) => {
          const iso = isoDate(d);
          const active = iso === day;
          const busy = reservations.some((r) => r.date === iso);
          return (
            <button
              key={iso}
              type="button"
              aria-pressed={active}
              aria-label={`${formatDay(iso)}${busy ? t(', są rezerwacje') : ''}`}
              onClick={() => onDayChange(iso)}
              className={`py-2.5 rounded-[20px] flex flex-col items-center gap-0.5 ${
                active
                  ? 'bg-slate-900 text-white dark:bg-blue-100 dark:text-slate-900'
                  : 'hover:bg-blue-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className={`text-xs ${active ? '' : 'text-slate-500 dark:text-slate-300'}`}>{shortDay.format(d)}</span>
              <span className={`text-lg leading-6 font-semibold tabular-nums ${iso === today && !active ? 'text-blue-700 dark:text-blue-300' : ''}`}>
                {d.getDate()}
              </span>
              <span className={`w-1.5 h-1.5 rounded-full ${busy ? (active ? 'bg-current' : 'bg-blue-700 dark:bg-blue-300') : ''}`} />
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-300">{t('Wczytywanie planu...')}</p>
      ) : items.length === 0 ? (
        <div className="hatch rounded-lg p-8 text-center">
          <span className="inline-block px-4 py-2 text-sm bg-white dark:bg-card rounded-full text-slate-600 dark:text-slate-300">
            {day < today ? t('Plan pokazuje rezerwacje od dzisiaj') : t('Wolny dzień, brak rezerwacji')}
          </span>
        </div>
      ) : (
        <div className="relative" style={{ height: (lastHour - firstHour) * HOUR_HEIGHT + 20 }}>
          {hours.map((h, i) => (
            <div key={h} className="absolute inset-x-0 flex items-center gap-3" style={{ top: i * HOUR_HEIGHT }}>
              <span className="w-11 text-xs tabular-nums text-slate-500 dark:text-slate-300">{String(h).padStart(2, '0')}:00</span>
              <span className="flex-1 border-t border-slate-200 dark:border-slate-800" />
            </div>
          ))}
          <div className="absolute left-14 right-0 top-2 bottom-3">
            {layOut(items).map(({ item: r, lane, lanes }) => {
              const height = Math.max(44, ((minutes(r.endTime) - minutes(r.startTime)) / 60) * HOUR_HEIGHT - 3);
              return (
                <article
                  key={r.id}
                  title={`${t(r.resourceName)}, ${r.startTime}–${r.endTime}, ${r.circleName}: ${r.purpose}`}
                  className={`slot ${resourceMark(r.resourceName).tone} absolute rounded-md overflow-hidden px-3 py-2 flex items-start gap-3`}
                  style={{ top: top(r.startTime), height, left: `${(lane / lanes) * 100}%`, width: `calc(${100 / lanes}% - 4px)` }}
                >
                  {lanes < 3 && <RoomPlate name={r.resourceName} />}
                  <div className="min-w-0 flex-1 text-slate-900 dark:text-white">
                    <h3 className="text-sm font-semibold truncate">{resourceTitle(r.resourceName)}</h3>
                    <p className="text-xs tabular-nums">
                      {r.startTime} – {r.endTime}
                    </p>
                    <p className="text-xs truncate">
                      {r.circleName}, {r.requesterName}
                    </p>
                    <p className="text-xs truncate opacity-80">{r.purpose}</p>
                  </div>
                  {canCancel(r) && (
                    <button
                      type="button"
                      onBlur={() => setConfirming(null)}
                      onClick={() => (confirming === r.id ? onCancel(r) : setConfirming(r.id))}
                      className={`shrink-0 px-3 py-1 text-xs font-semibold rounded-full ${
                        confirming === r.id
                          ? 'bg-red-700 text-white'
                          : 'bg-white/80 dark:bg-slate-950/50 text-slate-900 dark:text-white hover:bg-white'
                      }`}
                    >
                      {confirming === r.id ? t('Na pewno?') : t('Anuluj')}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          {showNow && (
            <div className="absolute inset-x-0 flex items-center pointer-events-none" style={{ top: top(now) - 2 }}>
              <span className="w-12 text-center text-xs font-semibold tabular-nums text-white bg-red-700 rounded-full">{now}</span>
              <span className="flex-1 border-t-2 border-red-700" />
            </div>
          )}
        </div>
      )}
    </section>
  );
};
