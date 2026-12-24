import React from 'react';
import { moduleInfo } from '../data/modules';
import { t } from '../lib/i18n';
import type { ModuleId } from '../types';

/** Same opening for every module: the sign of its wing, its name and what it is for. */
export const PageHeader: React.FC<{ module: ModuleId; children?: React.ReactNode }> = ({ module, children }) => {
  const { label, text, icon: Icon, tone } = moduleInfo(module);
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-x-8 gap-y-4">
      <div className={`${tone} flex items-center gap-4 min-w-0`}>
        <span className="sign w-14 h-14 rounded-lg shrink-0" aria-hidden="true">
          <Icon className="w-7 h-7" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[1.6rem] sm:text-3xl font-extrabold leading-tight text-slate-900 dark:text-white">{t(label)}</h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{t(text)}</p>
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5 md:justify-end max-w-full">{children}</div>}
    </div>
  );
};
