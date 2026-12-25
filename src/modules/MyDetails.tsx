import React, { useState } from 'react';
import { FacultySelect } from '../components/FacultySelect';
import { useAuth } from '../context/AuthContext';
import { knownFaculty } from '../data/registration';
import { updateOwnProfile } from '../lib/firestoreService';
import { t } from '../lib/i18n';

const FIELD = 'w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950';
const LABEL = 'text-xs font-medium text-slate-700 dark:text-slate-300';

/** Corrects what the person gave at registration, or what an old account was created with. */
export const MyDetails: React.FC = () => {
  const { user, profile, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [faculty, setFaculty] = useState(knownFaculty(profile?.faculty));
  const [department, setDepartment] = useState(profile?.department ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!user || !profile) return null;

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setSaved(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnProfile(user.uid, { displayName: displayName.trim(), faculty, department: department.trim() });
      await refreshProfile();
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white dark:bg-card rounded-xl p-6 space-y-4">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('Twoje dane')}</h2>
      {!knownFaculty(profile.faculty) && (
        <p className="text-sm text-amber-700 dark:text-amber-400">{t('Twój profil wskazuje wydział spoza GUMed. Wybierz właściwy.')}</p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="block space-y-1.5">
          <span className={LABEL}>{t('Imię i nazwisko')}</span>
          <input type="text" required minLength={2} maxLength={100} pattern=".*\S.*\S.*" value={displayName} onChange={(e) => edit(setDisplayName)(e.target.value)} className={FIELD} />
        </label>
        <label className="block space-y-1.5">
          <span className={LABEL}>{t('Wydział')}</span>
          <FacultySelect value={faculty} onChange={edit(setFaculty)} className={FIELD} />
        </label>
        <label className="block space-y-1.5">
          <span className={LABEL}>{t('Kierunek i rok albo jednostka')}</span>
          <input type="text" maxLength={120} value={department} onChange={(e) => edit(setDepartment)(e.target.value)} placeholder={t('np. lekarski, 3. rok')} className={FIELD} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-full">
          {saving ? t('Zapisywanie...') : t('Zapisz dane')}
        </button>
        <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{saved && t('Zapisano Twoje dane.')}</p>
      </div>
    </form>
  );
};
