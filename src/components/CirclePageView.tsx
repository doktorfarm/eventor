import React from 'react';
import { ArrowUpRight, CalendarDays, Mail } from 'lucide-react';
import { OTHER_UNIT } from '../data/registration';
import { PAGE_LINKS } from '../lib/circlePage';
import type { CirclePage } from '../types';
import { t } from '../lib/i18n';

const LINK_NAMES = { website: 'WWW', facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn' };
const card = 'bg-white dark:bg-card rounded-xl p-6 @3xl:p-8';
const heading = 'font-display text-xl font-bold text-slate-900 dark:text-white';

/** The public page of a circle. The editor shows the same component as its preview. */
export const CirclePageView: React.FC<{ page: CirclePage; applyHref?: string }> = ({ page, applyHref }) => {
  const links = PAGE_LINKS.filter((id) => page.links[id]);
  const hasContact = Boolean(page.contactEmail || page.meeting || links.length > 0);

  return (
    <article className={`tone${page.tone} @container`}>
      <div className="space-y-5">
        <header className="circle-hero overflow-hidden rounded-xl text-white @3xl:flex @3xl:min-h-[420px]">
          {page.cover && (
            <img
              src={page.cover}
              alt=""
              className="block w-full h-52 object-cover @3xl:order-2 @3xl:w-5/12 @3xl:h-auto"
            />
          )}
          <div className="flex-1 min-w-0 p-6 @3xl:p-10 flex flex-col justify-between gap-10">
            <div className="flex items-center gap-4">
              {page.logo && (
                <img src={page.logo} alt="" className="w-20 h-20 rounded-lg bg-white object-contain p-1.5 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-lg font-bold">{page.acronym}</p>
                {page.faculty !== OTHER_UNIT && <p className="text-sm">{t(page.faculty)}</p>}
              </div>
            </div>
            <div className="space-y-4">
              <h1 className="font-display text-3xl @3xl:text-5xl font-extrabold leading-[1.08] wrap-break-word">{page.name}</h1>
              {page.tagline && <p className="text-lg @3xl:text-xl max-w-[46ch] wrap-break-word">{page.tagline}</p>}
            </div>
          </div>
        </header>

        <div className="grid gap-5 @3xl:grid-cols-3 items-start">
          <section className={`${card} space-y-4 @3xl:col-span-2`}>
            <h2 className={heading}>{t('O kole')}</h2>
            <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line max-w-[68ch] wrap-break-word">
              {page.about || t('Opis pojawi się wkrótce.')}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t('Opiekun:')} <strong className="font-semibold text-slate-900 dark:text-white">{page.supervisor}</strong>
            </p>
          </section>

          <section className={`${card} space-y-4`}>
            <h2 className={heading}>{page.recruitmentOpen ? t('Dołącz do nas') : t('Nabór zamknięty')}</h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {page.recruitmentOpen
                ? t('Nabór trwa. Zgłoszenie wyślesz po zalogowaniu kontem Google.')
                : t('Teraz nie przyjmujemy zgłoszeń. Zajrzyj tu później.')}
            </p>
            {page.recruitmentOpen &&
              (applyHref ? (
                <a href={applyHref} className="mark inline-flex px-5 py-2.5 text-sm font-semibold rounded-full text-white dark:text-slate-950 hover:brightness-90">
                  {t('Aplikuj do koła')}
                </a>
              ) : (
                <span className="mark inline-flex px-5 py-2.5 text-sm font-semibold rounded-full text-white dark:text-slate-950">
                  {t('Aplikuj do koła')}
                </span>
              ))}
          </section>
        </div>

        {page.highlights.length > 0 && (
          <section className={`${card} space-y-6`}>
            <h2 className={heading}>{t('Projekty i osiągnięcia')}</h2>
            <ul className="grid gap-x-10 gap-y-7 @2xl:grid-cols-2">
              {page.highlights.map((h, i) => (
                <li key={i} className="space-y-1.5 min-w-0">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white wrap-break-word">{h.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line wrap-break-word">{h.text}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(page.team.length > 0 || hasContact) && (
          <div className="grid gap-5 @3xl:grid-cols-3 items-start">
            {page.team.length > 0 && (
              <section className={`${card} space-y-5 ${hasContact ? '@3xl:col-span-2' : '@3xl:col-span-3'}`}>
                <h2 className={heading}>{t('Zespół')}</h2>
                <ul className="grid gap-x-10 gap-y-4 @xl:grid-cols-2">
                  {page.team.map((person, i) => (
                    <li key={i} className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white wrap-break-word">{person.name}</p>
                      <p className="text-sm text-slate-600 dark:text-slate-300 wrap-break-word">{person.role}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {hasContact && (
              <section className={`${card} space-y-4 ${page.team.length > 0 ? '' : '@3xl:col-span-3'}`}>
                <h2 className={heading}>{t('Kontakt')}</h2>
                <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  {page.meeting && (
                    <li className="flex gap-2.5">
                      <CalendarDays className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 wrap-break-word">{page.meeting}</span>
                    </li>
                  )}
                  {page.contactEmail && (
                    <li className="flex gap-2.5">
                      <Mail className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      <a href={`mailto:${page.contactEmail}`} className="min-w-0 break-all font-medium underline underline-offset-4">
                        {page.contactEmail}
                      </a>
                    </li>
                  )}
                  {links.map((id) => (
                    <li key={id} className="flex gap-2.5">
                      <ArrowUpRight className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      <a href={page.links[id]} target="_blank" rel="noopener noreferrer nofollow" className="font-medium underline underline-offset-4">
                        {LINK_NAMES[id]}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
