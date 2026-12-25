import React from 'react';
import { GUMED_FACULTIES } from '../data/registration';
import { t } from '../lib/i18n';

export const FacultySelect: React.FC<{
  value: string;
  onChange: (value: string) => void;
  className: string;
}> = ({ value, onChange, className }) => (
  <select required value={value} onChange={(e) => onChange(e.target.value)} className={className}>
    <option value="" disabled>{t('Wybierz')}</option>
    {GUMED_FACULTIES.map((name) => (
      <option key={name} value={name}>{t(name)}</option>
    ))}
  </select>
);
