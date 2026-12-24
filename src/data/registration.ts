import type { UserFunction } from '../types';
import { t } from '../lib/i18n';

export const GUMED_FACULTIES = [
  'Wydział Lekarski',
  'Wydział Farmaceutyczny',
  'Wydział Nauk o Zdrowiu',
  'Międzyuczelniany Wydział Biotechnologii UG i GUMed',
  'Szkoła Doktorska',
  'Inna jednostka',
];

/** What a person says they do. It describes the account and never grants rights. */
export const functionLabel = (value: UserFunction): string =>
  ({
    circle_member: t('Należę do koła naukowego'),
    circle_board: t('Działam w zarządzie koła'),
    supervisor: t('Opiekuję się kołem'),
    stn: t('Działam w STN'),
    independent: t('Prowadzę badania poza kołem'),
  })[value];

export const functionHint = (value: UserFunction): string =>
  ({
    circle_member: t('Zgłosisz się do naboru, zarezerwujesz salę i poprowadzisz własne badania.'),
    circle_board: t('Założysz stronę koła, otworzysz nabór i przygotujesz raport roczny.'),
    supervisor: t('Założysz konto pracownika i poprowadzisz własne projekty.'),
    stn: t('Zostaniesz administratorem, gdy Twój adres znajdzie się na liście członków STN.'),
    independent: t('Zaprojektujesz badanie, rozliczysz projekt i dodasz publikacje.'),
  })[value];

export const USER_FUNCTIONS: UserFunction[] = ['circle_member', 'circle_board', 'supervisor', 'stn', 'independent'];

export const needsCircle = (value: UserFunction) =>
  value === 'circle_member' || value === 'circle_board' || value === 'supervisor';

/** Suggestions for the circle field, from the STN database (December 2026). Other names are fine too. */
export const GUMED_CIRCLES = [
  'Alergologia',
  'American Medical Student Association',
  'Artificial Intelligence in Medicine',
  'Chemia medyczna',
  'Chirurgia naczyniowa',
  'Chirurgia plastyczna',
  'Choroby rzadkie',
  'Choroby zakaźne i tropikalne',
  'Dermatologia praktyczna i eksperymentalna',
  'Emergency Medicine',
  'Endokrynologia',
  'Fizjologia płodności',
  'Fizjoterapia na Okrągło',
  'Gastroenterologia',
  'Ginekologia onkologiczna i położnictwo',
  'Gynecologic Oncology (English Division)',
  'Hematologia (English Division)',
  'Hemodynamika',
  'I Klinika Kardiologii',
  'Interdyscyplinarne zarządzanie opieką zdrowotną',
  'Kardiochirurgia',
  'Kardiologia (English Division)',
  'Kardiologia interwencyjna',
  'Komunikacja medyczna',
  'Medycyna sądowa',
  'Medycyna spersonalizowana',
  'Nefrologia (English Division)',
  'Neurochirurgia',
  'Neurologia dorosłych',
  'Neurologia rozwojowa',
  'Neurology and Neurosurgery',
  'Okulistyka',
  'Ortopedia i traumatologia narządu ruchu',
  'Ortopedyczna terapia manualna',
  'Otolaryngologia',
  'Pasjonaci Pediatrii',
  'Pathomorphology',
  'PatientX',
  'Patofizjologia farmaceutyczna',
  'Pediatria, diabetologia i endokrynologia',
  'Pediatric Oncology (English Division)',
  'Pielęgniarstwo ratunkowe',
  'Przyszłe Położne',
  'Psychiatria dorosłych',
  'Psychiatria dzieci i młodzieży',
  'Psychologia',
  'Reumatologia',
  'Torakochirurgia',
  'Wolne Rodniki',
  'Zdrowie publiczne',
  'Żywienie kliniczne i dietetyka',
];
