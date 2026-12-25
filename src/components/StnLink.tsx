import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { t, useLang } from '../lib/i18n';

export const STN_SITE = 'https://doktorfarm.github.io/stn-website/';

/** The way back to the society's own website, from where most people arrive. */
export const StnLink: React.FC<{ className?: string }> = ({ className = '' }) => {
  useLang();
  return (
    <a href={STN_SITE} className={`inline-flex items-center gap-2 min-h-11 text-sm font-semibold hover:underline underline-offset-4 whitespace-nowrap ${className}`}>
      <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
      {t('Wróć na stronę STN')}
    </a>
  );
};
