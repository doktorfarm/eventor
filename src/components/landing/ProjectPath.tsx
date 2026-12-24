import React, { useEffect, useRef, useState } from 'react';
import { t } from '../../lib/i18n';

const ROUTE =
  'M20 110C90 10 180 10 260 60S420 190 500 120C560 60 640 10 660 70C670 120 590 120 610 60C625 10 690 20 740 60S900 170 980 100S1120 20 1185 14';
const STOPS = [[20, 110], [260, 60], [500, 120], [740, 60], [980, 100]];

const Plane = () => (
  <g strokeLinejoin="round" strokeWidth="2" className="fill-white dark:fill-card stroke-blue-700 dark:stroke-blue-300">
    <path d="M26 0L-20 -19L-10 0L-20 19Z" />
    <path d="M26 0L-10 0L-14 10Z" className="fill-blue-200 dark:fill-blue-900" />
  </g>
);

/** The way of one project through the app; a paper plane flies it as the page scrolls. */
export const ProjectPath: React.FC = () => {
  const section = useRef<HTMLOListElement>(null);
  const route = useRef<SVGPathElement>(null);
  const plane = useRef<SVGGElement>(null);
  const railPlane = useRef<HTMLSpanElement>(null);
  const [reached, setReached] = useState(STOPS.length);

  useEffect(() => {
    const path = route.current;
    const list = section.current;
    if (!path || !list) return;

    const length = path.getTotalLength();
    // Where along the route each stop lies.
    const stopAt = STOPS.map(([x, y]) => {
      let best = 0;
      let nearest = Infinity;
      for (let i = 0; i <= 300; i++) {
        const p = path.getPointAtLength((length * i) / 300);
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < nearest) [nearest, best] = [d, i / 300];
      }
      return best;
    });

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const place = (progress: number, wide: boolean) => {
      const at = length * progress;
      const p = path.getPointAtLength(at);
      const from = path.getPointAtLength(Math.max(0, at - 2));
      const to = path.getPointAtLength(Math.min(length, at + 2));
      const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
      plane.current?.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle})`);
      path.style.strokeDashoffset = String(1 - progress);
      if (railPlane.current) railPlane.current.style.top = `${progress * 100}%`;
      setReached(wide ? stopAt.filter((s) => s <= progress + 0.005).length : Math.ceil(progress * STOPS.length + 0.01));
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      const wide = window.innerWidth >= 1024;
      if (still.matches) return place(1, true);
      const box = list.getBoundingClientRect();
      const view = window.innerHeight;
      // Not laid out (a hidden frame): the division below would give NaN. Showing the page fires `resize`.
      if (!view || !box.height) return;
      // Wide: the flight takes the section's trip up the screen. Narrow: the plane keeps to the middle of the screen.
      const progress = wide ? (view * 0.8 - box.top) / (view * 0.6) : (view * 0.55 - box.top) / box.height;
      place(Math.min(1, Math.max(0, progress)), wide);
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    still.addEventListener('change', request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      still.removeEventListener('change', request);
    };
  }, []);

  const steps = [
    { title: t('Znajdź finansowanie'), text: t('Wyszukiwarka zbiera konkursy krajowe i unijne, a doradca AI pomaga wybrać pasujący do tematu.') },
    { title: t('Zaprojektuj badanie'), text: t('W Publication Workspace ustalisz typ badania, liczebność próby i plan analizy.') },
    { title: t('Zarezerwuj salę i sprzęt'), text: t('Laboratorium, studio albo stację GPU zajmujesz na konkretną godzinę.') },
    { title: t('Opublikuj i opowiedz'), text: t('Dodaj publikację do dorobku i zrób z niej podcast lub prezentację.') },
    { title: t('Rozlicz rok'), text: t('Wydatki, projekty i publikacje złożysz w sprawozdanie dla dziekanatu.') },
  ];

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-20 sm:pt-28 pb-16 sm:pb-24">
      <h2 className="text-3xl sm:text-4xl font-extrabold max-w-2xl">{t('Od pomysłu do sprawozdania, bez zmiany aplikacji')}</h2>
      <svg viewBox="0 0 1200 190" className="hidden lg:block w-full mt-8 overflow-visible" fill="none" aria-hidden="true">
        <path d={ROUTE} strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" className="stroke-slate-400 dark:stroke-slate-600" />
        <path ref={route} d={ROUTE} pathLength={1} strokeDasharray="1 1" strokeWidth="3" className="stroke-blue-700 dark:stroke-blue-300" />
        {STOPS.map(([x, y], i) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <circle
              r="19"
              strokeWidth="2.5"
              className={`transition-colors duration-300 stroke-blue-700 dark:stroke-blue-300 ${i < reached ? 'fill-blue-700 dark:fill-blue-300' : 'fill-slate-100 dark:fill-slate-950'}`}
            />
            <text
              textAnchor="middle"
              dy="6.5"
              fontSize="18"
              fontWeight="750"
              className={i < reached ? 'fill-white dark:fill-slate-950' : 'fill-blue-700 dark:fill-blue-300'}
            >
              {i + 1}
            </text>
          </g>
        ))}
        <g ref={plane}><Plane /></g>
      </svg>
      <ol ref={section} className="relative mt-10 lg:mt-4 grid lg:grid-cols-5 gap-9 lg:gap-7">
        <li role="presentation" aria-hidden="true" className="lg:hidden absolute left-[17px] top-2 bottom-2 w-0 border-l-2 border-dashed border-slate-300 dark:border-slate-700">
          <span ref={railPlane} className="absolute z-10 -left-[19px] -translate-y-1/2">
            <svg viewBox="-24 -24 48 48" className="w-9 h-9 overflow-visible"><g transform="rotate(90)"><Plane /></g></svg>
          </span>
        </li>
        {steps.map(({ title, text }, i) => (
          <li key={title} className="pl-14 lg:pl-0">
            <span
              aria-hidden="true"
              className={`lg:hidden absolute left-0 grid place-items-center w-9 h-9 rounded-full border-2 border-blue-700 dark:border-blue-300 font-bold transition-colors duration-300 ${i < reached ? 'bg-blue-700 dark:bg-blue-300 text-white dark:text-slate-950' : 'bg-slate-100 dark:bg-slate-950 text-blue-700 dark:text-blue-300'}`}
            >
              {i + 1}
            </span>
            <h3 className="text-lg font-bold leading-snug pt-1 lg:pt-0">{title}</h3>
            <p className="mt-1.5 text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
};
