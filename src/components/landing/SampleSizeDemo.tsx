import React, { useId, useState } from 'react';
import { locale, t } from '../../lib/i18n';
import { peoplePerGroup, type Power } from '../../lib/sampleSize';

const DOTS = 100;
const DOT_VALUES = [1, 2, 5, 10, 20, 50];

const Share: React.FC<{ label: string; value: number; tone: string; onChange: (value: number) => void }> = ({
  label,
  value,
  tone,
  onChange,
}) => {
  const id = useId();
  return (
    <div className={tone}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">{label}</label>
        <output htmlFor={id} className="text-lg font-bold">{value}%</output>
      </div>
      <input
        id={id}
        type="range"
        min={5}
        max={95}
        step={5}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range w-full h-8"
      />
    </div>
  );
};

/** A working piece of Publication Workspace: how many people a two-group study needs. */
export const SampleSizeDemo: React.FC = () => {
  const [a, setA] = useState(30);
  const [b, setB] = useState(45);
  const [power, setPower] = useState<Power>(80);

  const people = a === b ? 0 : peoplePerGroup(a / 100, b / 100, power);
  const perDot = DOT_VALUES.find((v) => people / v <= DOTS) ?? 50;
  const filled = Math.ceil(people / perDot);

  return (
    <div className="bg-white dark:bg-card text-slate-900 dark:text-white rounded-[32px] p-6 sm:p-8">
      <h3 className="text-xl font-bold">{t('Ile osób zaprosić do badania?')}</h3>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
        {t('Porównujesz dwie grupy. Ustaw, u jakiej części osób spodziewasz się efektu.')}
      </p>

      <div className="mt-5 grid sm:grid-cols-2 gap-x-8 gap-y-3">
        <Share label={t('Grupa A')} value={a} tone="tone0" onChange={setA} />
        <Share label={t('Grupa B')} value={b} tone="tone3" onChange={setB} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2" role="group" aria-label={t('Moc testu')}>
        <span className="text-sm font-semibold">{t('Moc testu')}</span>
        <span className="inline-flex p-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
          {([80, 90] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={power === option}
              onClick={() => setPower(option)}
              className={`px-4 py-1.5 text-sm font-semibold rounded-full ${power === option ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-300'}`}
            >
              {option}%
            </button>
          ))}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-5 sm:gap-8" aria-hidden="true">
        {['tone0', 'tone3'].map((tone) => (
          <div key={tone} className={`${tone} people`}>
            {Array.from({ length: DOTS }, (_, i) => (
              <i key={i} data-on={i < filled} style={{ transitionDelay: `${(i % 10) * 14 + Math.floor(i / 10) * 22}ms` }} />
            ))}
          </div>
        ))}
      </div>

      <div aria-live="polite" className="mt-6 min-h-[5.5rem]">
        {people ? (
          <>
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-5xl font-extrabold tracking-tight" style={{ fontStretch: '112%' }}>
                {people.toLocaleString(locale())}
              </span>
              <span className="font-semibold">{t('osób w każdej grupie')}</span>
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {t('Jedna kropka to {0} os. Test dwustronny, poziom istotności 5%.', perDot)}
            </p>
          </>
        ) : (
          <p className="font-semibold">{t('Przy równych grupach nie ma czego wykrywać. Przesuń jeden z suwaków.')}</p>
        )}
      </div>
    </div>
  );
};
