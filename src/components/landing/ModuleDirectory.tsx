import React from 'react';
import { WINGS } from '../../data/modules';
import { t } from '../../lib/i18n';

/** Every module, set like the directory board in a faculty lobby. */
export const ModuleDirectory: React.FC = () => (
  <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-28">
    <h2 className="text-3xl sm:text-4xl font-extrabold">{t('Co jest w środku')}</h2>
    <div className="mt-8 border-t border-slate-300 dark:border-slate-800">
      {WINGS.map(({ label, tone, modules }) => (
        <div key={label} className={`${tone} grid lg:grid-cols-[15rem_1fr] gap-x-10 gap-y-6 py-9 border-b border-slate-300 dark:border-slate-800`}>
          <h3 className="text-xl font-bold leading-snug">{t(label)}</h3>
          <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-7">
            {modules.filter((m) => !m.adminOnly).map(({ id, icon: Icon, label: room, text }) => (
              <li key={id} className="flex gap-3.5">
                <span className="sign shrink-0 w-10 h-10 rounded-[10px]">
                  <Icon className="w-5 h-5" />
                </span>
                <span>
                  <span className="block font-semibold leading-tight">{t(room)}</span>
                  <span className="block mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{t(text)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  </section>
);
