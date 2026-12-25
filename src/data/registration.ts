import type { CircleRole, StnRole, UserFunction } from '../types';
import { t } from '../lib/i18n.ts';

/** Says nothing to visitors, so public pages leave it out. */
export const OTHER_UNIT = 'Inna jednostka';

export const GUMED_FACULTIES = [
  'Wydział Lekarski',
  'Wydział Farmaceutyczny',
  'Wydział Nauk o Zdrowiu',
  'Międzyuczelniany Wydział Biotechnologii UG i GUMed',
  'Szkoła Doktorska',
  OTHER_UNIT,
];

/** Empty when the value is not on the list, so that the person has to choose. */
export const knownFaculty = (faculty: string | undefined): string =>
  faculty && GUMED_FACULTIES.includes(faculty) ? faculty : '';

/** What a person says they do. It describes the account and never grants rights. */
export const functionLabel = (value: UserFunction): string =>
  ({
    circle_member: t('Należę do koła naukowego'),
    supervisor: t('Opiekuję się kołem'),
    stn: t('Działam w STN'),
    independent: t('Prowadzę badania poza kołem'),
  })[value];

export const functionHint = (value: UserFunction): string =>
  ({
    circle_member: t('Wybierasz koło i swoją rolę. Zaakceptuje ją przewodniczący.'),
    supervisor: t('Założysz konto pracownika i poprowadzisz własne projekty.'),
    stn: t('Wybierasz swoją funkcję. Zaakceptuje ją przewodniczący STN lub zastępca. Rolę w kole możesz dodać później.'),
    independent: t('Zaprojektujesz badanie, znajdziesz grant i dodasz publikacje.'),
  })[value];

export const USER_FUNCTIONS: UserFunction[] = ['circle_member', 'supervisor', 'stn', 'independent'];

export const needsCircle = (value: UserFunction) =>
  value === 'circle_member' || value === 'supervisor';

export const CIRCLE_ROLES: CircleRole[] = ['member', 'vice', 'secretary', 'treasurer', 'chair'];

export const circleRoleLabel = (value: CircleRole): string =>
  ({
    member: t('Członek koła'),
    vice: t('Zastępca przewodniczącego'),
    secretary: t('Sekretarz koła'),
    treasurer: t('Skarbnik koła'),
    chair: t('Przewodniczący koła'),
  })[value];

export const circleRoleHint = (value: CircleRole): string =>
  value === 'chair'
    ? t('Po rejestracji załóż konto koła. Zatwierdzi je przewodniczący STN, a potem to Ty akceptujesz role w kole.')
    : t('Rolę zaakceptuje przewodniczący koła.');

export const STN_ROLES: StnRole[] = ['member', 'board', 'treasurer', 'secretary', 'deputy', 'chair'];

export const stnRoleLabel = (value: StnRole): string =>
  ({
    member: t('Członek STN'),
    board: t('Członek zarządu STN'),
    treasurer: t('Skarbnik STN'),
    secretary: t('Sekretarz STN'),
    deputy: t('Zastępca przewodniczącego STN'),
    chair: t('Przewodniczący STN'),
  })[value];

/** Sign-up address with the circle filled in, so the request reaches its chair. */
export const invitePath = (circleName: string) => `#/rejestracja/${encodeURIComponent(circleName)}`;

export const invitedCircle = (hash: string): string => {
  try {
    return hash.startsWith('#/rejestracja/') ? decodeURIComponent(hash.slice('#/rejestracja/'.length)).slice(0, 140) : '';
  } catch {
    return '';
  }
};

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
