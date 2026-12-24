import type { GrantOpportunity } from '../types';

/** Local calendar date as YYYY-MM-DD (toISOString would give the UTC day). */
export function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
}

export function daysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDate(d);
}

/** Days shown for a month (YYYY-MM): whole weeks, from Monday to Sunday. */
export function monthGrid(month: string): string[] {
  // Midday, so that a change to summer time never moves the date.
  const day = new Date(`${month}-01T12:00:00`);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const days: string[] = [];
  while (days.length === 0 || days.length % 7 !== 0 || isoDate(day).slice(0, 7) === month) {
    days.push(isoDate(day));
    day.setDate(day.getDate() + 1);
  }
  return days;
}

/** Polish academic years start in October. */
export function currentAcademicYear(now = new Date()): string {
  const start = now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}/${start + 1}`;
}

export function isGrantOpen(grant: GrantOpportunity, today = isoDate(new Date())): boolean {
  return grant.deadline >= today;
}

/** Open calls first, nearest deadline first; then closed ones, latest first. */
export function sortGrants(grants: GrantOpportunity[], today = isoDate(new Date())): GrantOpportunity[] {
  return [...grants].sort((a, b) => {
    const openA = isGrantOpen(a, today);
    if (openA !== isGrantOpen(b, today)) return openA ? -1 : 1;
    return openA ? a.deadline.localeCompare(b.deadline) : b.deadline.localeCompare(a.deadline);
  });
}

/** First amount in a label such as "450 000 PLN (pobyt 3–24 mies.)". */
export function firstAmount(label: string): number | null {
  const match = /\d[\d\s]*/.exec(label);
  return match ? Number(match[0].replace(/\s/g, '')) : null;
}

/** Whole calendar days between two dates; negative when `iso` has passed. */
export function daysUntil(iso: string, today = isoDate(new Date())): number {
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}
