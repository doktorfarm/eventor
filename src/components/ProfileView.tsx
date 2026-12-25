import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Download, FileText, Mail, Presentation } from 'lucide-react';
import { OTHER_UNIT } from '../data/registration';
import { linkLabel, openToLabel, tagsLabel } from '../data/profile';
import { getProfileFile, listPublishedBy, type Person } from '../lib/firestoreService';
import { PROFILE_LINKS, PROFILE_TAGS } from '../lib/profilePage';
import { t } from '../lib/i18n';
import type { ProfileFile, ProfileRow, Publication } from '../types';
import { Avatar } from './Avatar';

const card = 'bg-white dark:bg-card rounded-xl p-6 space-y-4';
const heading = 'font-display text-lg font-bold text-slate-900 dark:text-white';

const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

const Rows: React.FC<{ title: string; rows: ProfileRow[] }> = ({ title, rows }) =>
  rows.length === 0 ? null : (
    <section className={card}>
      <h2 className={heading}>{title}</h2>
      <ul className="space-y-5">
        {rows.map((row, i) => (
          <li key={i} className="space-y-1 min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white wrap-break-word">{row.title}</h3>
            {(row.place || row.period) && (
              <p className="text-sm text-slate-600 dark:text-slate-300 wrap-break-word">{[row.place, row.period].filter(Boolean).join(', ')}</p>
            )}
            {row.text && <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line wrap-break-word">{row.text}</p>}
          </li>
        ))}
      </ul>
    </section>
  );

export const FileButton: React.FC<{ uid: string; file: ProfileFile }> = ({ uid, file }) => {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const Icon = file.slot === 'cv' ? FileText : Presentation;

  const download = async () => {
    setState('busy');
    try {
      const url = URL.createObjectURL(await getProfileFile(uid, file));
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setState('idle');
    } catch {
      setState('failed');
    }
  };

  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={() => void download()}
        disabled={state === 'busy'}
        className="w-full flex items-center gap-3 p-3 text-left rounded-lg bg-slate-50 dark:bg-slate-900 hover:bg-blue-100 dark:hover:bg-slate-800 disabled:opacity-60"
      >
        <Icon className="w-5 h-5 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">{file.name}</span>
          <span className="block text-xs text-slate-600 dark:text-slate-300">
            {file.slot === 'cv' ? 'CV' : t('Prezentacja')}, PDF, {fileSize(file.size)}
          </span>
        </span>
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">{t('Pobierz')}</span>
      </button>
      {state === 'failed' && (
        <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">{t('Nie udało się pobrać pliku. Spróbuj ponownie.')}</p>
      )}
    </div>
  );
};

/** A person's profile as other people see it. The owner gets the same view as a preview. */
export const ProfileView: React.FC<Person> = ({ user, page }) => {
  const [publications, setPublications] = useState<Publication[]>([]);
  useEffect(() => {
    let current = true;
    setPublications([]);
    listPublishedBy(page.uid).then((items) => current && setPublications(items), () => undefined);
    return () => {
      current = false;
    };
  }, [page.uid]);

  const links = PROFILE_LINKS.filter((id) => page.links[id]);
  const tags = PROFILE_TAGS.filter((id) => page[id].length > 0);
  const hasMain = Boolean(page.about || page.experience.length || page.education.length || publications.length);
  const hasSide = Boolean(tags.length || page.files.length || links.length || page.contactEmail);
  const place = [user.faculty === OTHER_UNIT ? '' : t(user.faculty), user.department].filter(Boolean).join(', ');

  return (
    <article className="tone0 space-y-5">
      <header className="circle-hero rounded-xl text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-6">
        <Avatar photo={page.photo} name={user.displayName} className="w-28 h-28 sm:w-36 sm:h-36 text-4xl ring-4 ring-white" />
        <div className="min-w-0 space-y-3">
          <div className="space-y-1">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight wrap-break-word">
              {[user.academicTitle, user.displayName].filter(Boolean).join(' ')}
            </h1>
            {page.headline && <p className="text-lg wrap-break-word">{page.headline}</p>}
          </div>
          <div className="text-sm space-y-0.5">
            {place && <p>{place}</p>}
            {user.circleName && <p>{t('Koło: {0}', user.circleName)}</p>}
          </div>
          {page.openTo.length > 0 && (
            <ul aria-label={t('Chętnie')} className="flex flex-wrap gap-2">
              {page.openTo.map((id) => (
                <li key={id} className="px-3 py-1 text-sm font-semibold rounded-full bg-white text-blue-800">{openToLabel(id)}</li>
              ))}
            </ul>
          )}
        </div>
      </header>

      {!hasMain && !hasSide && (
        <p className="bg-white dark:bg-card rounded-xl p-6 text-sm text-slate-600 dark:text-slate-300">{t('Ten profil nie ma jeszcze opisu.')}</p>
      )}

      <div className={`grid gap-5 items-start ${hasMain && hasSide ? 'lg:grid-cols-3' : ''}`}>
        {hasMain && (
          <div className="space-y-5 min-w-0 lg:col-span-2">
            {page.about && (
              <section className={card}>
                <h2 className={heading}>{t('O mnie')}</h2>
                <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line max-w-[68ch] wrap-break-word">{page.about}</p>
              </section>
            )}
            <Rows title={t('Doświadczenie i osiągnięcia')} rows={page.experience} />
            <Rows title={t('Wykształcenie')} rows={page.education} />
            {publications.length > 0 && (
              <section className={card}>
                <h2 className={heading}>{t('Publikacje')}</h2>
                <ul className="space-y-4">
                  {publications.map((p) => (
                    <li key={p.id} className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white wrap-break-word">{p.title}</p>
                      <p className="text-sm text-slate-600 dark:text-slate-300 wrap-break-word">{p.authors}. {p.journal}, {p.year}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
        {hasSide && (
          <div className="space-y-5 min-w-0">
            {page.files.length > 0 && (
              <section className={card}>
                <h2 className={heading}>{t('CV i prezentacje')}</h2>
                <div className="space-y-2">
                  {page.files.map((file) => <FileButton key={file.slot} uid={page.uid} file={file} />)}
                </div>
              </section>
            )}
            {tags.length > 0 && (
              <section className={`${card} space-y-5`}>
                {tags.map((id) => (
                  <div key={id} className="space-y-2">
                    <h2 className={heading}>{tagsLabel(id)}</h2>
                    <ul className="flex flex-wrap gap-2">
                      {page[id].map((tag) => (
                        <li key={tag} className="px-3 py-1 text-sm rounded-full bg-blue-100 text-blue-900 dark:bg-slate-800 dark:text-slate-100 max-w-full wrap-break-word">{tag}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
            )}
            {(links.length > 0 || page.contactEmail) && (
              <section className={card}>
                <h2 className={heading}>{t('Kontakt')}</h2>
                <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  {page.contactEmail && (
                    <li className="flex gap-2.5">
                      <Mail className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      <a href={`mailto:${page.contactEmail}`} className="min-w-0 break-all font-medium underline underline-offset-4">{page.contactEmail}</a>
                    </li>
                  )}
                  {links.map((id) => (
                    <li key={id} className="flex gap-2.5">
                      <ArrowUpRight className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      <a href={page.links[id]} target="_blank" rel="noopener noreferrer nofollow" className="font-medium underline underline-offset-4">{linkLabel(id)}</a>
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
