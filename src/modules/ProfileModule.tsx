import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { PageHeader } from '../components/PageHeader';
import { ProfileView } from '../components/ProfileView';
import { Segmented } from '../components/Segmented';
import { useAuth } from '../context/AuthContext';
import { fold } from '../data/modules';
import { getPerson, getProfilePage, listPeople, type Person } from '../lib/firestoreService';
import { newProfilePage, PEOPLE_PATH, personPath, profileRoute, tidyProfilePage } from '../lib/profilePage';
import { t } from '../lib/i18n';
import type { ProfilePage } from '../types';
import { ProfileEditor } from './ProfileEditor';

const note = 'bg-white dark:bg-card rounded-xl p-6 text-sm text-slate-600 dark:text-slate-300';

const People: React.FC = () => {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    listPeople().then(setPeople, () => setFailed(true));
  }, []);

  const found = useMemo(() => {
    const words = fold(search).split(/\s+/).filter(Boolean);
    return (people ?? []).filter(({ user, page }) => {
      const all = fold(
        [user.displayName, t(user.faculty), user.department, user.circleName, page.headline, ...page.interests, ...page.skills, ...page.languages, ...page.hobbies].join(' ')
      );
      return words.every((word) => all.includes(word));
    });
  }, [people, search]);

  if (failed) return <p role="alert" className={note}>{t('Nie udało się wczytać listy osób. Odśwież stronę.')}</p>;
  if (!people) return <p className={note}>{t('Wczytywanie osób...')}</p>;
  if (people.length === 0) {
    return <p className={note}>{t('Nikt jeszcze nie pokazuje swojego profilu. Możesz zacząć: w edycji profilu wybierz, że widzą go osoby z kontem.')}</p>;
  }

  return (
    <div className="space-y-5">
      <label className="relative block max-w-md">
        <span className="sr-only">{t('Szukaj osób')}</span>
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-300" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Nazwisko, koło, temat lub umiejętność')}
          className="w-full pl-11 pr-4 py-2 text-sm rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-card"
        />
      </label>
      {found.length === 0 && <p className={note}>{t('Nikt nie pasuje do wyszukiwania.')}</p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {found.map(({ user, page }) => (
          <li key={page.uid} className="min-w-0">
            <a href={personPath(page.uid)} className="h-full flex gap-4 p-5 bg-white dark:bg-card rounded-xl hover:ring-2 hover:ring-blue-400">
              <Avatar photo={page.photo} name={user.displayName} className="w-16 h-16 text-xl" />
              <span className="min-w-0 space-y-1">
                <span className="block text-base font-bold text-slate-900 dark:text-white wrap-break-word">{user.displayName}</span>
                <span className="block text-sm text-slate-600 dark:text-slate-300 wrap-break-word">{page.headline || t(user.faculty)}</span>
                {page.interests.length > 0 && (
                  <span className="block text-sm text-blue-800 dark:text-blue-300 wrap-break-word">{page.interests.slice(0, 3).join(', ')}</span>
                )}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
};

const PersonPage: React.FC<{ uid: string }> = ({ uid }) => {
  const [person, setPerson] = useState<Person | null | undefined>();
  useEffect(() => {
    let current = true;
    setPerson(undefined);
    getPerson(uid).then((found) => current && setPerson(found), () => current && setPerson(null));
    return () => {
      current = false;
    };
  }, [uid]);

  return (
    <div className="space-y-5">
      <a href={PEOPLE_PATH} className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline">
        <ArrowLeft className="w-4 h-4" />
        {t('Wszystkie osoby')}
      </a>
      {person === undefined && <p className={note}>{t('Wczytywanie profilu...')}</p>}
      {person === null && <p className={note}>{t('Ta osoba nie pokazuje swojego profilu.')}</p>}
      {person && <ProfileView {...person} />}
    </div>
  );
};

interface Props {
  /** The address, because each person's profile has its own. */
  hash: string;
  /** The menu shows the same photo. */
  onPhoto: (photo: string) => void;
}

export const ProfileModule: React.FC<Props> = ({ hash, onPhoto }) => {
  const { user, profile } = useAuth();
  const [page, setPage] = useState<ProfilePage | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const route = profileRoute(hash);
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    getProfilePage(uid)
      .then((saved) => {
        setPage(saved ?? newProfilePage(uid));
        setMode(saved ? 'preview' : 'edit');
        setState('ready');
      })
      // Never open an empty form over a profile that could not be read.
      .catch(() => setState('failed'));
  }, [uid]);

  if (!uid || !profile) return null;

  return (
    <div className="space-y-6">
      <PageHeader module="profile">
        <Segmented
          label={t('Widok')}
          value={route.view === 'mine' ? mode : 'people'}
          options={[
            { id: 'edit', label: t('Edycja') },
            { id: 'preview', label: t('Podgląd') },
            { id: 'people', label: t('Osoby') },
          ]}
          onChange={(id) => {
            if (id !== 'people') setMode(id);
            window.location.hash = id === 'people' ? PEOPLE_PATH : '/profile';
          }}
        />
      </PageHeader>

      {route.view === 'people' && <People />}
      {route.view === 'person' && <PersonPage uid={route.uid} />}

      {/* Kept mounted, so that unsaved changes stay when the person looks around. */}
      <div hidden={route.view !== 'mine'}>
        {state === 'loading' && <p className={note}>{t('Wczytywanie profilu...')}</p>}
        {state === 'failed' && <p role="alert" className={note}>{t('Nie udało się wczytać Twojego profilu. Odśwież stronę.')}</p>}
        {page && (
          <>
            {mode === 'preview' && <ProfileView user={profile} page={tidyProfilePage(page)} />}
            <div hidden={mode !== 'edit'}>
              <ProfileEditor
                page={page}
                onChange={(part) => setPage((old) => old && { ...old, ...part })}
                onSaved={(saved) => onPhoto(saved.photo)}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
