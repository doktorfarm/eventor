import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { UNIVERSITY_RESOURCES } from '../data/academicCatalog';
import { fold, MODULES } from '../data/modules';
import { t } from '../lib/i18n';
import type { ModuleId } from '../types';
import { resourceMark, resourceTitle } from './Schedule';

interface Hit {
  key: string;
  module: ModuleId;
  tone: string;
  sign: React.ReactNode;
  title: string;
  text: string;
  search: string;
}

/** Search over modules, rooms and equipment. Opens with Ctrl+K or ⌘K. */
export const CommandPalette: React.FC<{
  open: boolean;
  onClose: () => void;
  onPick: (module: ModuleId) => void;
  isAdmin: boolean;
}> = ({ open, onClose, onPick, isAdmin }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return dialog.current?.close();
    setQuery('');
    setActive(0);
    if (!dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  const hits = useMemo<Hit[]>(() => {
    if (!open) return [];
    const words = fold(query).split(/\s+/).filter(Boolean);
    const modules = MODULES.filter((m) => !m.adminOnly || isAdmin).map(({ id, label, text, keywords, icon: Icon, tone }) => ({
      key: id,
      module: id,
      tone,
      sign: <Icon className="w-[18px] h-[18px]" />,
      title: t(label),
      text: t(text),
      search: fold([label, t(label), t(text), keywords].join(' ')),
    }));
    // Rooms would only make the first list longer, so they wait for a query.
    const rooms = words.length === 0 ? [] : UNIVERSITY_RESOURCES.map((r) => ({
      key: r.name,
      module: 'reservations' as const,
      tone: resourceMark(r.name).tone,
      sign: <span className="text-xs font-bold" style={{ fontStretch: '75%' }}>{r.code}</span>,
      title: resourceTitle(r.name),
      text: t(r.location),
      search: fold([r.name, t(r.name), r.code, t(r.location)].join(' ')),
    }));
    return [...modules, ...rooms].filter((hit) => words.every((word) => hit.search.includes(word)));
  }, [open, query, isAdmin]);

  const move = (to: number) => {
    const next = (to + hits.length) % hits.length;
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  };

  const pick = (hit?: Hit) => {
    if (!hit) return;
    onClose();
    onPick(hit.module);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (hits.length === 0) return;
    if (e.key === 'ArrowDown') move(active + 1);
    else if (e.key === 'ArrowUp') move(active - 1);
    else if (e.key === 'Enter') pick(hits[active]);
    else return;
    e.preventDefault();
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      aria-label={t('Szukaj w AkademiaOS')}
      className="palette w-[min(36rem,calc(100vw-2rem))] mx-auto mt-[12vh] p-0 rounded-xl bg-white dark:bg-card text-slate-900 dark:text-white overflow-hidden"
    >
      <div className="flex items-center gap-3 px-5 border-b border-slate-200 dark:border-slate-800">
        <Search className="w-5 h-5 text-slate-500 dark:text-slate-300 shrink-0" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={hits[active] ? `palette-${active}` : undefined}
          aria-label={t('Szukaj w AkademiaOS')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={t('Czego szukasz? Np. faktura, sala, wniosek')}
          className="bare flex-1 min-w-0 h-14 bg-transparent text-base outline-none"
        />
        <button type="button" onClick={onClose} className="px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-100 dark:bg-slate-800">
          Esc
        </button>
      </div>
      <ul ref={list} id="palette-list" role="listbox" aria-label={t('Wyniki')} className="max-h-[52vh] overflow-y-auto p-2">
        {hits.map((hit, i) => (
          <li
            key={hit.key}
            id={`palette-${i}`}
            role="option"
            aria-selected={i === active}
            onPointerMove={() => setActive(i)}
            onClick={() => pick(hit)}
            className={`${hit.tone} flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer ${i === active ? 'bg-blue-100 dark:bg-slate-800' : ''}`}
          >
            <span className="sign w-9 h-9 rounded-md shrink-0">{hit.sign}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold truncate">{hit.title}</span>
              <span className="block text-xs text-slate-600 dark:text-slate-300 truncate">{hit.text}</span>
            </span>
          </li>
        ))}
      </ul>
      {hits.length === 0 && (
        <p className="px-5 pb-6 text-sm text-slate-600 dark:text-slate-300">
          {t('Nic takiego tu nie ma. Spróbuj krótszego słowa, na przykład „grant” albo „sala”.')}
        </p>
      )}
    </dialog>
  );
};
