import type { ProfileFile, ProfilePage, ProfileRow, ProfileSlot, ProfileVisibility } from '../types';
import { safeUrl } from './circlePage.ts';

/** The same limits as `isValidProfilePage` in firestore.rules. */
export const PROFILE_LIMITS = {
  headline: 140,
  about: 2000,
  contactEmail: 180,
  photo: 60_000,
  tags: 12,
  tag: 60,
  rows: 10,
} as const;

/** A document holds up to 1 MiB, so a file is stored in parts. */
export const FILE_PART_BYTES = 900_000;
export const FILE_MAX_BYTES = 5 * 1024 * 1024;
export const FILE_PARTS = Math.ceil(FILE_MAX_BYTES / FILE_PART_BYTES);
export const SLIDE_SLOTS: ProfileSlot[] = ['slides1', 'slides2', 'slides3'];
export const FILE_SLOTS: ProfileSlot[] = ['cv', ...SLIDE_SLOTS];

export const PROFILE_LINKS = ['website', 'linkedin', 'orcid', 'researchgate', 'presentation'] as const;
export const PROFILE_TAGS = ['interests', 'skills', 'languages', 'hobbies'] as const;
export const OPEN_TO = ['projects', 'publications', 'circle', 'mentoring', 'conferences'] as const;

export const partsOf = (size: number) => Math.ceil(size / FILE_PART_BYTES);

export const newProfilePage = (uid: string): ProfilePage => ({
  uid,
  // Nobody else sees a profile until its owner decides so.
  visibility: 'private',
  headline: '',
  about: '',
  photo: '',
  interests: [],
  skills: [],
  languages: [],
  hobbies: [],
  openTo: [],
  education: [],
  experience: [],
  contactEmail: '',
  links: { website: '', linkedin: '', orcid: '', researchgate: '', presentation: '' },
  files: [],
});

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const objects = (value: unknown) =>
  list(value).filter((v): v is Record<string, unknown> => v !== null && typeof v === 'object');

/** "neurologia, sen, , sen" becomes ["neurologia", "sen"]. */
export const parseTags = (value: string): string[] =>
  [...new Set(value.split(/[,;\n]/).map((tag) => tag.trim().slice(0, PROFILE_LIMITS.tag)).filter(Boolean))].slice(
    0,
    PROFILE_LIMITS.tags
  );

const readRows = (value: unknown): ProfileRow[] =>
  objects(value)
    .slice(0, PROFILE_LIMITS.rows)
    .map((r) => ({ title: text(r.title), place: text(r.place), period: text(r.period), text: text(r.text) }));

const readFiles = (value: unknown): ProfileFile[] =>
  objects(value).flatMap((f) => {
    const slot = FILE_SLOTS.find((s) => s === f.slot);
    const size = Number(f.size);
    return slot && Number.isInteger(size) && size > 0 && size <= FILE_MAX_BYTES
      ? [{ slot, size, name: text(f.name) || 'plik.pdf' }]
      : [];
  });

/** The rules cannot look inside lists, so a profile is cleaned up whenever it is read. */
export function readProfilePage(uid: string, data: Record<string, unknown>): ProfilePage {
  const links = (data.links ?? {}) as Record<string, unknown>;
  const tags = (value: unknown) => parseTags(list(value).map(text).join('\n'));
  const visibility: ProfileVisibility = data.visibility === 'members' ? 'members' : 'private';
  return {
    uid,
    visibility,
    headline: text(data.headline),
    about: text(data.about),
    photo: /^data:image\/(png|jpeg|webp);base64,/.test(text(data.photo)) ? text(data.photo) : '',
    interests: tags(data.interests),
    skills: tags(data.skills),
    languages: tags(data.languages),
    hobbies: tags(data.hobbies),
    openTo: OPEN_TO.filter((o) => list(data.openTo).includes(o)),
    education: readRows(data.education),
    experience: readRows(data.experience),
    contactEmail: text(data.contactEmail),
    links: {
      website: safeUrl(text(links.website)),
      linkedin: safeUrl(text(links.linkedin)),
      orcid: safeUrl(text(links.orcid)),
      researchgate: safeUrl(text(links.researchgate)),
      presentation: safeUrl(text(links.presentation)),
    },
    files: readFiles(data.files),
  };
}

const ORCID_ID = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i;

/** People often know only the number of their ORCID account, not its address. */
export const profileLink = (id: (typeof PROFILE_LINKS)[number], value: string) =>
  safeUrl(id === 'orcid' && ORCID_ID.test(value.trim()) ? `https://orcid.org/${value.trim().toUpperCase()}` : value);

/** Trims texts, drops empty rows and completes web addresses before saving. */
export function tidyProfilePage(page: ProfilePage): ProfilePage {
  const rows = (value: ProfileRow[]) =>
    value
      .map((r) => ({ title: r.title.trim(), place: r.place.trim(), period: r.period.trim(), text: r.text.trim() }))
      .filter((r) => r.title);
  return {
    ...page,
    headline: page.headline.trim(),
    about: page.about.trim(),
    contactEmail: page.contactEmail.trim(),
    education: rows(page.education),
    experience: rows(page.experience),
    links: {
      website: profileLink('website', page.links.website),
      linkedin: profileLink('linkedin', page.links.linkedin),
      orcid: profileLink('orcid', page.links.orcid),
      researchgate: profileLink('researchgate', page.links.researchgate),
      presentation: profileLink('presentation', page.links.presentation),
    },
  };
}

export const isPdf = (bytes: Uint8Array) => String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-';

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');

export const PEOPLE_PATH = '#/profile/osoby';
export const personPath = (uid: string) => `#/profile/${encodeURIComponent(uid)}`;

/** What `#/profile/...` shows: the person's own profile, the list of people or somebody's profile. */
export function profileRoute(hash: string): { view: 'mine' | 'people' } | { view: 'person'; uid: string } {
  const [, module, rest] = hash.split('/');
  if (module !== 'profile' || !rest) return { view: 'mine' };
  if (rest === 'osoby') return { view: 'people' };
  return /^[\w-]{1,128}$/.test(rest) ? { view: 'person', uid: rest } : { view: 'people' };
}
