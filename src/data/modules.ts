import {
  Award,
  BookMarked,
  BookOpen,
  Calendar,
  CalendarDays,
  FileText,
  FlaskConical,
  Languages,
  LayoutDashboard,
  Mic,
  Presentation,
  Receipt,
  Search,
  ShieldCheck,
  ShieldEllipsis,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleId } from '../types';

export interface ModuleInfo {
  id: ModuleId;
  label: string;
  text: string;
  icon: LucideIcon;
  adminOnly?: boolean;
  /** Other words people may type when they look for this module. */
  keywords?: string;
}

/** A wing of the building: its rooms share one colour in the menu, in headers and in search. */
export interface Wing {
  label: string;
  tone: string;
  modules: ModuleInfo[];
}

/** Names, descriptions and colours of all modules. Texts are Polish keys, shown through t(). */
export const WINGS: Wing[] = [
  {
    label: 'Twój dzień',
    tone: 'toneNone',
    modules: [
      { id: 'researcher-dashboard', label: 'Pulpit', text: 'Najbliższe terminy, projekty i nabory.', icon: LayoutDashboard, keywords: 'start home dashboard' },
      { id: 'calendar', label: 'Kalendarz', text: 'Rezerwacje, terminy grantów, projekty i nagrania w jednym miejscu.', icon: CalendarDays, keywords: 'terminy miesiąc deadline' },
      { id: 'profile', label: 'Mój profil', text: 'Zdjęcie, zainteresowania, CV i prezentacje. Ty decydujesz, kto je widzi.', icon: UserRound, keywords: 'osoby ludzie zdjęcie hobby cv życiorys o mnie konto' },
      { id: 'admin-dashboard', label: 'Panel administratora', text: 'Koła, raporty do akceptacji, role i członkowie STN.', icon: ShieldEllipsis, adminOnly: true, keywords: 'role uprawnienia stn' },
    ],
  },
  {
    label: 'Koła i finanse',
    tone: 'tone0',
    modules: [
      { id: 'circles', label: 'Koła i nabór', text: 'Rejestr kół i zgłoszenia nowych członków.', icon: Users, keywords: 'skn rekrutacja członkowie' },
      { id: 'projects-budgets', label: 'Projekty i budżety', text: 'Wydatki i faktury na tle przyznanych środków.', icon: Receipt, keywords: 'faktura koszty pieniądze rozliczenie' },
      { id: 'reservations', label: 'Rezerwacje', text: 'Sale, studio i aparatura bez podwójnych terminów.', icon: Calendar, keywords: 'sala laboratorium sprzęt aparatura gpu drukarka' },
      { id: 'deanery-reports', label: 'Raporty dla dziekanatu', text: 'Roczne sprawozdanie z danych koła.', icon: FileText, keywords: 'sprawozdanie' },
    ],
  },
  {
    label: 'Granty i nauka',
    tone: 'tone2',
    modules: [
      { id: 'grants', label: 'Granty', text: 'Konkursy z Polski, UE i świata.', icon: Search, keywords: 'ncn finansowanie stypendium wniosek konkurs' },
      { id: 'workspace', label: 'Publication Workspace', text: 'Projekt badania, próba, protokół i dokumenty.', icon: FlaskConical, keywords: 'badanie protokół bioetyka statystyka liczebność' },
      { id: 'research-publications', label: 'Badania i publikacje', text: 'Dorobek koła z importem BibTeX.', icon: BookOpen, keywords: 'artykuł doi manuskrypt' },
      { id: 'languages-kb', label: 'Języki i baza grantowa', text: 'Lektor AI i szablony wniosków.', icon: BookMarked, keywords: 'angielski szablon' },
    ],
  },
  {
    label: 'Media i społeczność',
    tone: 'tone1',
    modules: [
      { id: 'podcasts', label: 'Studio podcastów', text: 'Rozmowa na dwa głosy z Twojego artykułu.', icon: Mic, keywords: 'nagranie audio' },
      { id: 'presentations', label: 'Prezentacje i trener', text: 'Slajdy, notatki i próba wystąpienia.', icon: Presentation, keywords: 'konferencja wystąpienie' },
      { id: 'transcription-translate', label: 'Transkrypcja i tłumacz', text: 'Wykład na żywo lub z pliku, także po angielsku.', icon: Languages, keywords: 'tłumaczenie dyktowanie' },
      { id: 'analytics-gamification', label: 'Statystyki i odznaki', text: 'Odsłuchania, odznaki i ranking.', icon: Award, keywords: 'xp grywalizacja analityka' },
      { id: 'rodo-center', label: 'Centrum RODO', text: 'Dane osobowe są oddzielone od profilu, a o zgodach decydujesz Ty.', icon: ShieldCheck, keywords: 'prywatność zgody konto indeks powiadomienia' },
    ],
  },
];

export const MODULES = WINGS.flatMap((wing) => wing.modules.map((module) => ({ ...module, tone: wing.tone })));

const byId = new Map(MODULES.map((module) => [module.id, module]));

export const isModuleId = (id: string): id is ModuleId => byId.has(id as ModuleId);
export const moduleInfo = (id: ModuleId) => byId.get(id)!;

/** Lower case without Polish marks, so "kola" finds "Koła". */
export const fold = (text: string) =>
  text.toLowerCase().replaceAll('ł', 'l').normalize('NFD').replace(/\p{M}/gu, '');
