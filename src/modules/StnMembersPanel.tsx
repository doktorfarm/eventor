import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { STN_ROLES, stnRoleLabel } from '../data/registration';
import { acceptStnRequest, addStnMembers, rejectStnRequest, removeStnMember, updateStnMember } from '../lib/firestoreService';
import { t } from '../lib/i18n';
import { parseMemberEmails } from '../lib/stnMembers';
import type { StnMember, StnRequest, StnRole, UserProfile } from '../types';

interface StnMembersPanelProps {
  members: StnMember[];
  requests: StnRequest[];
  users: UserProfile[];
  onChange: () => Promise<void>;
}

/** The people of STN and their functions. The chair and deputy decide; the secretary looks after ordinary members. */
export const StnMembersPanel: React.FC<StnMembersPanelProps> = ({ members, requests, users, onChange }) => {
  const { user, isChiefAdmin, stnRole, canAssignStnRole } = useAuth();
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const leads = isChiefAdmin || stnRole === 'chair' || stnRole === 'deputy';
  const roleOf = (m: StnMember): StnRole => m.role ?? 'member';

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const { emails, invalid } = parseMemberEmails(text);
    const added = emails.filter((email) => !members.some((m) => m.email === email));
    const problem = invalid.length > 0 ? t('Nie rozpoznano adresów: {0}', invalid.join(', ')) : null;
    if (added.length === 0) {
      setNote(problem ?? (emails.length > 0 ? t('Te osoby są już na liście.') : t('Nie znaleziono adresu e-mail.')));
      return;
    }
    if (added.length > 200) {
      setNote(t('Naraz można dodać najwyżej 200 osób.'));
      return;
    }
    if (!window.confirm(t('Nadać uprawnienia administratora STN tylu osobom: {0}?', added.length))) return;
    setSaving(true);
    try {
      await addStnMembers(user.uid, added);
      setText(invalid.join('\n'));
      setNote(problem);
      await onChange();
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (member: StnMember) => {
    if (!user || !window.confirm(t('Odebrać uprawnienia administratora STN osobie {0}?', member.email))) return;
    await removeStnMember(user.uid, member);
    await onChange();
  };

  /** STN has one chair. Asks before the present one hands over; undefined means "stop". */
  const outgoingChair = (role: StnRole, email: string): StnMember | null | undefined => {
    const chair = role === 'chair' ? members.find((m) => roleOf(m) === 'chair' && m.email !== email) : undefined;
    if (!chair) return null;
    return window.confirm(t('Przekazać funkcję przewodniczącego STN osobie {0}? Obecny przewodniczący ({1}) zostanie zwykłym członkiem STN.', email, chair.email))
      ? chair
      : undefined;
  };

  /** `own`: the change concerns this person's own rights. */
  const run = async (action: () => Promise<void>, own = false) => {
    setSaving(true);
    try {
      await action();
      // Every screen has to follow the new rights, so start afresh.
      if (own) return window.location.reload();
      await onChange();
    } finally {
      setSaving(false);
    }
  };

  const change = (member: StnMember, changes: { role?: StnRole; approvesCircles?: boolean }) => {
    if (!user) return;
    const next = { role: changes.role ?? roleOf(member), approvesCircles: changes.approvesCircles ?? member.approvesCircles ?? false };
    const outgoing = changes.role ? outgoingChair(changes.role, member.email) : null;
    if (outgoing === undefined) return;
    void run(() => updateStnMember(user.uid, member, next, outgoing ?? undefined), member.uid === user.uid || outgoing?.uid === user.uid);
  };

  const accept = (request: StnRequest) => {
    if (!user) return;
    const outgoing = outgoingChair(request.role, request.email);
    if (outgoing === undefined) return;
    void run(() => acceptStnRequest(user.uid, request, members.find((m) => m.email === request.email), outgoing ?? undefined), outgoing?.uid === user.uid);
  };

  return (
    <section className="bg-white dark:bg-card rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 space-y-1">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {t('STN: ludzie i funkcje (')}{members.length})
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {t('Przewodniczący i zastępca zatwierdzają koła, nadają funkcje w STN i mogą wyznaczyć osoby do pomocy przy zatwierdzaniu kół. Sekretarz przyjmuje zwykłych członków. Każdy z listy ma dostęp do panelu, ale nie widzi prywatnych danych innych osób i nie zatwierdza własnych faktur ani raportów.')}
        </p>
      </div>
      {requests.length > 0 && (
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('Prośby o funkcję w STN')}</h3>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {requests.map((r) => (
              <li key={r.userId} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{r.userName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300 break-words">{stnRoleLabel(r.role)} · {r.email} · {t(r.faculty)}</p>
                </div>
                {canAssignStnRole(r.role) ? (
                  <div className="flex gap-2">
                    <button type="button" disabled={saving} onClick={() => accept(r)} aria-label={t('Przyjmij: {0}', r.userName)} className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-full">
                      {t('Przyjmij')}
                    </button>
                    <button type="button" disabled={saving} onClick={() => void run(() => rejectStnRequest(r))} aria-label={t('Odrzuć: {0}', r.userName)} className="px-3.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60 rounded-full">
                      {t('Odrzuć')}
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500 dark:text-slate-300">{t('Decyduje przewodniczący STN')}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {canAssignStnRole('member') && (
        <form onSubmit={handleAdd} className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Adresy e-mail nowych członków')}</span>
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('Wklej jeden lub wiele adresów')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          {note && <p role="status" className="text-xs text-amber-700 dark:text-amber-400">{note}</p>}
          <button
            type="submit"
            disabled={saving || !text.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4" />
            {t('Dodaj do listy')}
          </button>
        </form>
      )}
      {members.length === 0 ? (
        <p className="p-6 text-sm text-slate-500 dark:text-slate-300">{t('Lista jest pusta.')}</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
          {members.map((m) => (
            <li key={m.email} className="px-6 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{m.email}</p>
                <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                  {m.uid
                    ? users.find((u) => u.id === m.uid)?.displayName ?? t('Konto połączone')
                    : t('Jeszcze bez logowania')}
                  {m.approvesCircles && ` · ${t('pomaga zatwierdzać koła')}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {leads && canAssignStnRole(roleOf(m)) && roleOf(m) !== 'chair' && roleOf(m) !== 'deputy' && (
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input type="checkbox" disabled={saving} checked={m.approvesCircles ?? false} onChange={(e) => change(m, { approvesCircles: e.target.checked })} className="accent-blue-700" />
                  {t('Zatwierdza koła')}
                </label>
              )}
              {leads && canAssignStnRole(roleOf(m)) ? (
                <select
                  value={roleOf(m)}
                  disabled={saving}
                  onChange={(e) => change(m, { role: e.target.value as StnRole })}
                  aria-label={t('Funkcja w STN: {0}', m.email)}
                  className="px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {STN_ROLES.filter(canAssignStnRole).map((value) => <option key={value} value={value}>{stnRoleLabel(value)}</option>)}
                </select>
              ) : (
                <span className="text-xs text-slate-700 dark:text-slate-300">{stnRoleLabel(roleOf(m))}</span>
              )}
              {canAssignStnRole(roleOf(m)) && (leads || !m.approvesCircles) && (
                <button
                  type="button"
                  onClick={() => void handleRemove(m)}
                  aria-label={t('Usuń z listy: {0}', m.email)}
                  className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline shrink-0"
                >
                  {t('Usuń')}
                </button>
              )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
