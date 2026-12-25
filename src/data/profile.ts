import type { ProfilePage } from '../types';
import type { PROFILE_LINKS, PROFILE_TAGS } from '../lib/profilePage';
import { t } from '../lib/i18n.ts';

export const tagsLabel = (id: (typeof PROFILE_TAGS)[number]): string =>
  ({
    interests: t('Zainteresowania naukowe'),
    skills: t('Umiejętności'),
    languages: t('Języki'),
    hobbies: t('Hobby'),
  })[id];

export const tagsExample = (id: (typeof PROFILE_TAGS)[number]): string =>
  ({
    interests: t('np. neurologia, medycyna snu'),
    skills: t('np. statystyka w R, przegląd literatury'),
    languages: t('np. angielski C1, niemiecki B1'),
    hobbies: t('np. żeglarstwo, fotografia, gitara'),
  })[id];

export const openToLabel = (id: ProfilePage['openTo'][number]): string =>
  ({
    projects: t('Dołączę do projektu'),
    publications: t('Napiszę wspólną publikację'),
    circle: t('Szukam koła'),
    mentoring: t('Pomogę młodszym'),
    conferences: t('Pojadę na konferencję'),
  })[id];

export const linkLabel = (id: (typeof PROFILE_LINKS)[number]): string =>
  ({
    website: t('Strona WWW'),
    linkedin: 'LinkedIn',
    orcid: 'ORCID',
    researchgate: 'ResearchGate',
    presentation: t('Prezentacja lub film online'),
  })[id];
