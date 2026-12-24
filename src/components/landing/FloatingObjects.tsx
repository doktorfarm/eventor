import React from 'react';

/* Drawn with the line and fill of campus.svg, so they look like part of the same picture. */
const DRAWINGS = {
  flask: (
    <>
      <path d="M25 6V24L9 52Q6 58 13 58H51Q58 58 55 52L39 24V6Z" />
      <path d="M21 6H43M17 38H47M25 12H31M25 18H31" />
      <circle cx="26" cy="47" r="3" /><circle cx="37" cy="51" r="2" /><circle cx="36" cy="43" r="1.5" />
    </>
  ),
  cap: (
    <>
      <path d="M16 30V45Q32 55 48 45V30" />
      <path d="M32 14L60 27L32 40L4 27Z" />
      <path d="M32 27L54 32V46" /><path d="M54 46L51 55H57Z" />
    </>
  ),
  atom: (
    <g>
      <ellipse cx="32" cy="32" rx="27" ry="10" fill="none" />
      <ellipse cx="32" cy="32" rx="27" ry="10" fill="none" transform="rotate(60 32 32)" />
      <ellipse cx="32" cy="32" rx="27" ry="10" fill="none" transform="rotate(120 32 32)" />
      <circle cx="32" cy="32" r="4.5" /><circle cx="5" cy="32" r="2.5" /><circle cx="45.5" cy="8.6" r="2.5" /><circle cx="45.5" cy="55.4" r="2.5" />
    </g>
  ),
  dna: (
    <path
      fill="none"
      d="M20 3C20 18 44 18 44 32S20 46 20 61M44 3C44 18 20 18 20 32S44 46 44 61M21 7H43M25 12H39M25 23H39M21 28H43M21 36H43M25 41H39M25 52H39M21 57H43"
    />
  ),
  book: (
    <>
      <path d="M32 17Q19 8 4 13V50Q19 45 32 54Q45 45 60 50V13Q45 8 32 17Z" />
      <path d="M32 17V54M10 21Q18 19 26 24M10 29Q18 27 26 32M10 37Q18 35 26 40M38 24Q46 19 54 21M38 32Q46 27 54 29M38 40Q46 35 54 37" />
    </>
  ),
  microscope: (
    <>
      <path d="M12 58V53H52V58Z" />
      <path d="M36 20Q52 26 49 41Q47 49 38 53H46Q56 46 55 34Q53 18 38 13Z" />
      <path d="M25 5L36 9L27 36L16 32Z" /><path d="M24 2L38 7L36 11L22 6ZM18 33L25 35.5L23 41L16 38.5Z" />
      <path d="M10 45H34V49H10Z" />
    </>
  ),
  capsule: (
    <g transform="rotate(-38 32 32)">
      <rect x="6" y="21" width="52" height="22" rx="11" />
      <path d="M32 21V43M13 28Q15 25 19 25H27" />
    </g>
  ),
  mic: (
    <>
      <rect x="22" y="4" width="20" height="33" rx="10" />
      <path d="M22 16H42M22 22H42M22 28H42" />
      <path fill="none" d="M15 27V30Q15 45 32 45T49 30V27M32 45V58M21 58H43" />
    </>
  ),
};

export interface FloatingObject {
  drawing: keyof typeof DRAWINGS;
  /** Position and size, as utility classes. */
  className: string;
  /** How far it follows the pointer, in pixels; nearer objects move more. */
  depth: number;
  tilt?: number;
}

/** Decoration only: hidden from screen readers, still when animations are off. */
export const FloatingObjects: React.FC<{ items: FloatingObject[] }> = ({ items }) => (
  <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
    {items.map(({ drawing, className, depth, tilt = 0 }, i) => (
      <span
        key={drawing}
        className={`drift absolute ${className}`}
        style={{ '--depth': `${depth}px`, '--tilt': `${tilt}deg`, '--i': i } as React.CSSProperties}
      >
        <span className="rise block">
          <svg
            viewBox="0 0 64 64"
            className="bob block w-full h-auto overflow-visible"
            fill="#233ac8"
            stroke="#b9c5ff"
            strokeWidth="1.3"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            {DRAWINGS[drawing]}
          </svg>
        </span>
      </span>
    ))}
  </div>
);
