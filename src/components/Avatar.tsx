import React from 'react';
import { initials } from '../lib/profilePage';

/** The person's photo, or their initials. The name always stands next to it, so it has no text of its own. */
export const Avatar: React.FC<{ photo: string; name: string; className?: string }> = ({ photo, name, className = '' }) =>
  photo ? (
    <img src={photo} alt="" className={`rounded-full object-cover shrink-0 ${className}`} />
  ) : (
    <span aria-hidden="true" className={`grid place-items-center rounded-full shrink-0 bg-blue-200 text-blue-900 font-bold ${className}`}>
      {initials(name)}
    </span>
  );
