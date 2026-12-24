import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addStnMembers, removeStnMember, setStnListKeeper } from '../lib/firestoreService';
import { t } from '../lib/i18n';
import { parseMemberEmails } from '../lib/stnMembers';
import type { StnMember, UserProfile } from '../types';

interface StnMembersPanelProps {
  members: StnMember[];
  users: UserProfile[];
  onChange: () => Promise<void>;
}

/** The list that makes STN members administrators. Chief admins and the STN secretary edit it. */
export const StnMembersPanel: React.FC<StnMembersPanelProps> = ({ members, users, onChange }) => {
  const { user, isChiefAdmin, canEditStnList } = useAuth();
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  const toggleKeeper = async (member: StnMember) => {
    if (!user) return;
    if (!member.keeper && !window.confirm(t('Pozwolić osobie {0} dodawać i usuwać członków STN? Każda dodana osoba zostaje administratorem.', member.email))) return;
    await setStnListKeeper(user.uid, member, !member.keeper);
    await onChange();
  };

  return (
    <section className="bg-white dark:bg-card rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 space-y-1">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          {t('Członkowie STN (')}{members.length})
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {t('Osoba z tej listy po zalogowaniu kontem Google z podanym adresem jest administratorem i może prowadzić własne badania. Nie widzi prywatnych danych innych osób, nie nadaje uprawnień i nie zatwierdza własnych faktur ani raportów.')}
        </p>
      </div>
      {canEditStnList && (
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
            <li key={m.email} className="px-6 py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{m.email}</p>
                <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                  {m.uid
                    ? users.find((u) => u.id === m.uid)?.displayName ?? t('Konto połączone')
                    : t('Jeszcze bez logowania')}
                  {m.keeper && ` · ${t('Sekretarz, prowadzi listę')}`}
                </p>
              </div>
              {isChiefAdmin && (
                <button
                  type="button"
                  onClick={() => void toggleKeeper(m)}
                  className="ml-auto text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0"
                >
                  {m.keeper ? t('Odbierz prowadzenie listy') : t('Ustaw jako sekretarza')}
                </button>
              )}
              {(isChiefAdmin || (canEditStnList && !m.keeper)) && (
                <button
                  type="button"
                  onClick={() => void handleRemove(m)}
                  aria-label={t('Usuń z listy: {0}', m.email)}
                  className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline shrink-0"
                >
                  {t('Usuń')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
