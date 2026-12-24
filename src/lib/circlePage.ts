import type { CirclePage, CirclePageContent, ScientificCircle } from '../types';

/** The same limits as `isValidCirclePage` in firestore.rules. */
export const PAGE_LIMITS = {
  tagline: 160,
  about: 3000,
  meeting: 200,
  contactEmail: 180,
  link: 300,
  highlights: 6,
  team: 20,
  logo: 120_000,
  cover: 500_000,
} as const;

export const PAGE_LINKS = ['website', 'facebook', 'instagram', 'linkedin'] as const;
export const PAGE_TONES = 6;

export const isValidSlug = (slug: string) =>
  slug.length >= 3 && slug.length <= 60 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);

/** "Koło Łączności" becomes "kolo-lacznosci". */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
}

/** The acronym makes the shortest address, but it can have just two letters. */
export const suggestSlug = ({ acronym, name }: Pick<ScientificCircle, 'acronym' | 'name'>) =>
  [slugify(acronym), slugify(name)].find(isValidSlug) ?? '';

export const circlePagePath = (slug: string) => `/kolo/${slug}`;

export function slugFromPath(pathname: string): string | null {
  return /^\/kolo\/([^/]+)\/?$/.exec(pathname)?.[1].toLowerCase() ?? null;
}

/** A web address that is safe to put in a link, or an empty text. */
export function safeUrl(value: string): string {
  const text = value.trim();
  if (!text) return '';
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : '';
  } catch {
    return '';
  }
}

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export const canManageCircle = (circle: ScientificCircle, uid: string | undefined, isAdmin: boolean) =>
  isAdmin || (uid !== undefined && (circle.ownerId === uid || (circle.managerIds ?? []).includes(uid)));

/** What the page repeats after the circle's account, because visitors cannot read the account itself. */
export const circleFacts = (circle: ScientificCircle) => ({
  name: circle.name,
  acronym: circle.acronym,
  faculty: circle.faculty,
  supervisor: circle.supervisor,
  recruitmentOpen: circle.recruitmentOpen,
});

export const newPageContent = (circle: ScientificCircle): CirclePageContent => ({
  tagline: '',
  about: circle.description,
  tone: 0,
  logo: '',
  cover: '',
  highlights: [],
  team: [],
  meeting: '',
  contactEmail: '',
  links: { website: '', facebook: '', instagram: '', linkedin: '' },
});

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const image = (value: unknown) => (/^data:image\/(png|jpeg|webp);base64,/.test(text(value)) ? text(value) : '');
const rows = (value: unknown, max: number): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((row) => row !== null && typeof row === 'object').slice(0, max) : [];

/** The rules cannot look inside lists, so a page is cleaned up whenever it is read. */
export function readPage(slug: string, data: Record<string, unknown>): CirclePage {
  const links = (data.links ?? {}) as Record<string, unknown>;
  const tone = Number(data.tone);
  return {
    slug,
    circleId: text(data.circleId),
    name: text(data.name),
    acronym: text(data.acronym),
    faculty: text(data.faculty),
    supervisor: text(data.supervisor),
    recruitmentOpen: data.recruitmentOpen === true,
    tagline: text(data.tagline),
    about: text(data.about),
    tone: Number.isInteger(tone) && tone >= 0 && tone < PAGE_TONES ? tone : 0,
    logo: image(data.logo),
    cover: image(data.cover),
    highlights: rows(data.highlights, PAGE_LIMITS.highlights).map((r) => ({ title: text(r.title), text: text(r.text) })),
    team: rows(data.team, PAGE_LIMITS.team).map((r) => ({ name: text(r.name), role: text(r.role) })),
    meeting: text(data.meeting),
    contactEmail: text(data.contactEmail),
    links: {
      website: safeUrl(text(links.website)),
      facebook: safeUrl(text(links.facebook)),
      instagram: safeUrl(text(links.instagram)),
      linkedin: safeUrl(text(links.linkedin)),
    },
  };
}

/** Trims texts, drops empty rows and completes web addresses before saving. */
export function tidyContent(content: CirclePageContent): CirclePageContent {
  return {
    ...content,
    tagline: content.tagline.trim(),
    about: content.about.trim(),
    meeting: content.meeting.trim(),
    contactEmail: content.contactEmail.trim(),
    highlights: content.highlights
      .map((h) => ({ title: h.title.trim(), text: h.text.trim() }))
      .filter((h) => h.title),
    team: content.team.map((p) => ({ name: p.name.trim(), role: p.role.trim() })).filter((p) => p.name),
    links: {
      website: safeUrl(content.links.website),
      facebook: safeUrl(content.links.facebook),
      instagram: safeUrl(content.links.instagram),
      linkedin: safeUrl(content.links.linkedin),
    },
  };
}
