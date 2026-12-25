import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { STN_ROLES, stnRoleLabel } from '../data/registration';
import { askForStnRole, getStnRequest } from '../lib/firestoreService';
import { t } from '../lib/i18n';
import type { StnRequest, StnRole } from '../types';

/** The person's function in STN. It is separate from circles, so one person can have both. */
export const MyStnRole: React.FC = () => {
  const { user, profile, stnRole } = useAuth();
  const [request, setRequest] = useState<StnRequest | null>(null);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [role, setRole] = useState<StnRole>('member');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!user) return;
    setRequest(await getStnRequest(user.uid));
    setReady(true);
  };
  useEffect(() => void load(), [user?.uid]);

  if (!user?.email || !profile || !ready) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await askForStnRole(user.uid, { userName: profile.displayName, email: user.email!, faculty: profile.faculty, role });
      setEditing(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white dark:bg-card rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('Twoja funkcja w STN')}</h2>
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {stnRole ? stnRoleLabel(stnRole) : !request && t('Nie masz funkcji w STN.')}
            {stnRole && request && '. '}
            {request && (
              <>
                {t('Prośba: {0}.', stnRoleLabel(request.role))}{' '}
                <strong className="font-semibold">{request.status === 'pending' ? t('Czeka na zarząd STN') : t('Odrzucona przez zarząd STN')}</strong>
              </>
            )}
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setRole(request?.role ?? stnRole ?? 'member');
              setEditing(true);
            }}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full"
          >
            {t('Poproś o funkcję w STN')}
          </button>
        )}
      </div>
      {editing && (
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
          <label className="block space-y-1.5 w-full sm:w-72">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Funkcja')}</span>
            <select value={role} onChange={(e) => setRole(e.target.value as StnRole)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {STN_ROLES.map((value) => <option key={value} value={value}>{stnRoleLabel(value)}</option>)}
            </select>
          </label>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-full">
            {saving ? t('Zapisywanie...') : t('Wyślij do akceptacji')}
          </button>
          <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
            {t('Anuluj')}
          </button>
          <p className="w-full text-sm text-slate-600 dark:text-slate-300">{t('Członkowie STN zobaczą Twój adres e-mail.')}</p>
        </form>
      )}
    </section>
  );
};
