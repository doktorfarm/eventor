import React from 'react';
import { daysUntil } from '../lib/dates';
import { locale } from '../lib/i18n';
import { parseDate } from './Schedule';

/** Day over month, like a leaf of a wall calendar. Takes the colour of the tone it is given. */
export const DateLeaf: React.FC<{ date: string; tone: string }> = ({ date, tone }) => {
  const day = parseDate(date);
  return (
    <time dateTime={date} className={`${tone} leaf`}>
      <span className="text-xl font-extrabold">{day.getDate()}</span>
      <span className="text-xs font-semibold">{new Intl.DateTimeFormat(locale(), { month: 'short' }).format(day)}</span>
    </time>
  );
};

/** "jutro", "za 5 dni" */
export const inDays = (date: string) =>
  new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }).format(daysUntil(date), 'day');

export const fullDate = (date: string) =>
  new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(parseDate(date));
