import React, { useState } from 'react';
import { FacultySelect } from '../components/FacultySelect';
import { knownFaculty } from '../data/registration';
import { updateCircleDetails } from '../lib/firestoreService';
import { t } from '../lib/i18n';
import type { ScientificCircle } from '../types';

const FIELD = 'w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';
const LABEL = 'text-xs font-medium text-slate-700 dark:text-slate-300';

/** Corrects the facts given when the account was created. For the owner and administrators only. */
export const CircleDetails: React.FC<{
  circle: ScientificCircle;
  onSaved: () => Promise<void>;
}> = ({ circle, onSaved }) => {
  const [name, setName] = useState(circle.name);
  const [acronym, setAcronym] = useState(circle.acronym);
  const [faculty, setFaculty] = useState(knownFaculty(circle.faculty));
  const [supervisor, setSupervisor] = useState(circle.supervisor);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<'saved' | 'failed' | null>(null);

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setResult(null);
    try {
      await updateCircleDetails(circle, {
        name: name.trim(),
        acronym: acronym.trim().toUpperCase(),
        faculty,
        supervisor: supervisor.trim(),
      });
      await onSaved();
      setResult('saved');
    } catch {
      setResult('failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white dark:bg-card rounded-xl p-6 space-y-4">
      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">{t('Dane koła')}</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="block space-y-1.5 md:col-span-2">
          <span className={LABEL}>{t('Pełna nazwa koła')}</span>
          <input type="text" required minLength={3} maxLength={140} pattern=".*\S.*\S.*\S.*" value={name} onChange={(e) => edit(setName)(e.target.value)} className={FIELD} />
        </label>
        <label className="block space-y-1.5">
          <span className={LABEL}>{t('Akronim')}</span>
          <input type="text" required minLength={2} maxLength={20} pattern=".*\S.*\S.*" value={acronym} onChange={(e) => edit(setAcronym)(e.target.value)} className={FIELD} />
        </label>
        <label className="block space-y-1.5 md:col-span-2">
          <span className={LABEL}>{t('Wydział')}</span>
          <FacultySelect value={faculty} onChange={edit(setFaculty)} className={FIELD} />
        </label>
        <label className="block space-y-1.5">
          <span className={LABEL}>{t('Opiekun naukowy')}</span>
          <input type="text" required minLength={2} maxLength={100} pattern=".*\S.*\S.*" value={supervisor} onChange={(e) => edit(setSupervisor)(e.target.value)} className={FIELD} />
        </label>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        {t('Jeśli wybierzesz „Inna jednostka”, strona wizytówka nie pokaże wydziału.')}
      </p>
      {name.trim() !== circle.name && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          {t('Przyjęte role zostają. Kto jeszcze czeka na przyjęcie, musi po zmianie nazwy ponownie wybrać koło w „Twoja rola w kole”.')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60">
          {saving ? t('Zapisywanie...') : t('Zapisz dane koła')}
        </button>
        <p role="status" className={`text-sm ${result === 'failed' ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-slate-300'}`}>
          {result === 'saved' && t('Zapisano dane koła.')}
          {result === 'failed' && t('Nie udało się zapisać danych koła. Sprawdź internet i spróbuj ponownie.')}
        </p>
      </div>
    </form>
  );
};
