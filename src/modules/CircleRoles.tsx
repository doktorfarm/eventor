import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CIRCLE_ROLES, circleRoleHint, circleRoleLabel, GUMED_CIRCLES, invitePath } from '../data/registration';
import { askForCircleRole, decideCircleRole, getCircleRole, listCircleRoles } from '../lib/firestoreService';
import { t } from '../lib/i18n';
import type { CircleRole, CircleRoleRequest, ScientificCircle } from '../types';

const FIELD = 'w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';

/** The signed-in person's own role in a circle, and the form to ask for one. */
export const MyCircleRole: React.FC<{
  circles: ScientificCircle[];
  onCreateAccount: (circleName: string) => void;
}> = ({ circles, onCreateAccount }) => {
  const { user, profile } = useAuth();
  const [mine, setMine] = useState<CircleRoleRequest | null>(null);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [circleName, setCircleName] = useState('');
  const [role, setRole] = useState<CircleRole>('member');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!user) return;
    setMine(await getCircleRole(user.uid));
    setReady(true);
  };
  useEffect(() => void load(), [user?.uid]);

  if (!user || !profile || !ready) return null;

  // Whoever owns the circle's account is its chair, also after the circle changes its name.
  const owned = circles.filter((c) => c.ownerId === user.uid && c.status !== 'archived');
  const ownAccount =
    owned.find((c) => c.name === mine?.circleName) ??
    (!mine || mine.role === 'chair' ? owned.find((c) => c.status === 'active') ?? owned[0] : undefined);
  const myRole: CircleRole | undefined = ownAccount ? 'chair' : mine?.role;
  const myCircle = ownAccount?.name ?? circles.find((c) => c.id === mine?.circleId)?.name ?? mine?.circleName ?? '';
  const hasChair = mine && circles.some((c) => c.name === mine.circleName && c.status === 'active');
  const state = !myRole
    ? ''
    : myRole === 'chair'
      ? ownAccount?.status === 'active'
        ? t('Konto koła jest zatwierdzone')
        : ownAccount
          ? t('Konto koła czeka na zatwierdzenie przez STN')
          : t('Załóż konto koła, żeby potwierdzić tę rolę')
      : mine?.status === 'accepted'
        ? t('Przyjęta przez przewodniczącego')
        : mine?.status === 'rejected'
          ? t('Odrzucona przez przewodniczącego')
          : t('Czeka na przewodniczącego');

  const openForm = () => {
    setCircleName(myCircle || (profile.circleName ?? ''));
    setRole(myRole ?? 'member');
    setEditing(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await askForCircleRole(user.uid, {
        userName: profile.displayName,
        faculty: profile.faculty,
        circleName: circleName.trim(),
        role,
      });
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
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('Twoja rola w kole')}</h2>
          {myRole ? (
            <p className="text-sm text-slate-700 dark:text-slate-200">
              {circleRoleLabel(myRole)}, {myCircle}. <strong className="font-semibold">{state}</strong>
            </p>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300">{t('Nie masz jeszcze roli w kole.')}</p>
          )}
          {mine?.status === 'pending' && myRole !== 'chair' && !hasChair && (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t('To koło nie ma jeszcze zatwierdzonego konta. Prośba poczeka, aż przewodniczący je założy.')}
            </p>
          )}
        </div>
        {!editing && (
          <div className="flex flex-wrap gap-2">
            {mine?.role === 'chair' && !ownAccount && (
              <button type="button" onClick={() => onCreateAccount(mine.circleName)} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full">
                {t('Załóż konto koła')}
              </button>
            )}
            <button type="button" onClick={openForm} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full">
              {myRole ? t('Zmień koło lub rolę') : t('Wybierz koło i rolę')}
            </button>
          </div>
        )}
      </div>

      {editing && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Koło naukowe')}</span>
              <input type="text" required minLength={2} maxLength={140} list="kola-rola" value={circleName} onChange={(e) => setCircleName(e.target.value)} className={FIELD} />
              <datalist id="kola-rola">
                {[...new Set([...circles.map((c) => c.name), ...GUMED_CIRCLES])].map((name) => <option key={name} value={name} />)}
              </datalist>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Twoja rola w kole')}</span>
              <select value={role} onChange={(e) => setRole(e.target.value as CircleRole)} className={FIELD}>
                {CIRCLE_ROLES.map((value) => <option key={value} value={value}>{circleRoleLabel(value)}</option>)}
              </select>
            </label>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{circleRoleHint(role)}</p>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-full">
              {saving ? t('Zapisywanie...') : t('Wyślij do akceptacji')}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
              {t('Anuluj')}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

/** What the chair sees: who asks for which role in their circle. */
export const CircleRoleRequests: React.FC<{ circle: ScientificCircle; onChange: () => Promise<void> }> = ({ circle, onChange }) => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<CircleRoleRequest[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const items = await listCircleRoles(circle);
    setRequests(
      items
        .filter((r) => r.userId !== user?.uid)
        .sort((a, b) => b.status.localeCompare(a.status) || a.userName.localeCompare(b.userName))
    );
  };
  useEffect(() => void load(), [circle.id, circle.name]);

  const decide = async (request: CircleRoleRequest, accepted: boolean) => {
    setBusy(true);
    try {
      await decideCircleRole(circle, request, accepted);
      await load();
      await onChange();
    } finally {
      setBusy(false);
    }
  };

  const invite = window.location.origin + '/' + invitePath(circle.name);
  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
    } catch {
      window.prompt(t('Kopiuj link'), invite);
    }
  };

  if (!requests) return null;

  return (
    <section className="bg-white dark:bg-card rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('Role w kole {0}', circle.name)}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {t('Rola w zarządzie daje dostęp do konta koła: strony, naboru i zgłoszeń.')}
        </p>
        </div>
        <button type="button" onClick={() => void copyInvite()} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full">
          <span aria-live="polite">{copied ? t('Skopiowano') : t('Kopiuj link z zaproszeniem')}</span>
        </button>
      </div>
      {requests.length === 0 ? (
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-[70ch]">
          {t('Nikt jeszcze nie poprosił o rolę w tym kole. Wyślij członkom link z zaproszeniem: po rejestracji ich prośby pojawią się tutaj z przyciskiem „Przyjmij”. Kto ma już konto, wybiera koło i rolę na tej stronie.')}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {requests.map((r) => (
            <li key={r.userId} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{r.userName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-300">{circleRoleLabel(r.role)} · {t(r.faculty)}</p>
              </div>
              <div className="flex gap-2">
                {r.status === 'pending' && (
                  <button type="button" disabled={busy} onClick={() => void decide(r, true)} aria-label={t('Przyjmij: {0}', r.userName)} className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-full">
                    {t('Przyjmij')}
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => void decide(r, false)} aria-label={r.status === 'pending' ? t('Odrzuć: {0}', r.userName) : t('Odbierz rolę: {0}', r.userName)} className="px-3.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60 rounded-full">
                  {r.status === 'pending' ? t('Odrzuć') : t('Odbierz rolę')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
