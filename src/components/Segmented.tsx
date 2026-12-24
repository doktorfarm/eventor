import React from 'react';

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}

/** One choice out of a few: tabs of a module or a filter. Scrolls sideways when it does not fit. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1 p-1 bg-white dark:bg-card rounded-full max-w-full overflow-x-auto self-start">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={`px-4 h-9 text-sm font-semibold rounded-full whitespace-nowrap transition-colors ${
            value === option.id
              ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900'
              : 'text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-slate-800'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
