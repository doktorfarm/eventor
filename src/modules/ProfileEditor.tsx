import React, { useEffect, useState } from 'react';
import { Eye, FileUp, ImagePlus, Lock, Plus, Trash2 } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { FileButton } from '../components/ProfileView';
import { useAuth } from '../context/AuthContext';
import { linkLabel, openToLabel, tagsExample, tagsLabel } from '../data/profile';
import { isEmail } from '../lib/circlePage';
import { saveProfilePage, setProfileFile } from '../lib/firestoreService';
import { shrinkImage } from '../lib/image';
import {
  FILE_MAX_BYTES,
  isPdf,
  OPEN_TO,
  parseTags,
  PROFILE_LIMITS,
  PROFILE_LINKS,
  PROFILE_TAGS,
  profileLink,
  SLIDE_SLOTS,
  tidyProfilePage,
} from '../lib/profilePage';
import { t } from '../lib/i18n';
import type { ProfilePage, ProfileRow, ProfileSlot } from '../types';
import { MyDetails } from './MyDetails';

const input =
  'w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';
const label = 'text-xs font-medium text-slate-700 dark:text-slate-300';
const section = 'bg-white dark:bg-card rounded-xl p-6 space-y-4';
const sectionTitle = 'text-lg font-bold text-slate-900 dark:text-white';
const hint = 'text-xs text-slate-600 dark:text-slate-300';
const quietButton =
  'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full whitespace-nowrap focus-within:outline-3 focus-within:outline-blue-500';

/** Keeps the text as typed; the list is made of what stands between commas. */
const TagField: React.FC<{ title: string; example: string; value: string[]; onChange: (tags: string[]) => void }> = ({ title, example, value, onChange }) => {
  const [typed, setTyped] = useState(() => value.join(', '));
  return (
    <label className="block space-y-1.5">
      <span className={label}>{title}</span>
      <input
        type="text"
        value={typed}
        placeholder={example}
        onChange={(e) => {
          setTyped(e.target.value);
          onChange(parseTags(e.target.value));
        }}
        className={input}
      />
    </label>
  );
};

const RowsField: React.FC<{
  title: string;
  add: string;
  titleHint: string;
  placeHint: string;
  rows: ProfileRow[];
  onChange: (rows: ProfileRow[]) => void;
}> = ({ title, add, titleHint, placeHint, rows, onChange }) => {
  const set = (i: number, part: Partial<ProfileRow>) => onChange(rows.map((r, n) => (n === i ? { ...r, ...part } : r)));
  return (
    <section className={section}>
      <h2 className={sectionTitle}>{title}</h2>
      {rows.map((row, i) => (
        <fieldset key={i} className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <legend className="sr-only">{`${title} ${i + 1}`}</legend>
          <div className="flex gap-2">
            <input type="text" maxLength={140} value={row.title} onChange={(e) => set(i, { title: e.target.value })} aria-label={titleHint} placeholder={titleHint} className={input} />
            <button type="button" onClick={() => onChange(rows.filter((_, n) => n !== i))} aria-label={t('Usuń pozycję {0}', i + 1)} className="p-2 text-slate-500 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="text" maxLength={140} value={row.place} onChange={(e) => set(i, { place: e.target.value })} aria-label={placeHint} placeholder={placeHint} className={`${input} sm:col-span-2`} />
            <input type="text" maxLength={40} value={row.period} onChange={(e) => set(i, { period: e.target.value })} aria-label={t('Kiedy')} placeholder={t('Kiedy, np. od 2024')} className={input} />
          </div>
          <textarea rows={2} maxLength={500} value={row.text} onChange={(e) => set(i, { text: e.target.value })} aria-label={t('Krótki opis')} placeholder={t('Krótki opis')} className={input} />
        </fieldset>
      ))}
      {rows.length < PROFILE_LIMITS.rows && (
        <button type="button" onClick={() => onChange([...rows, { title: '', place: '', period: '', text: '' }])} className={quietButton}>
          <Plus className="w-3.5 h-3.5" />
          {add}
        </button>
      )}
    </section>
  );
};

interface Props {
  page: ProfilePage;
  onChange: (part: Partial<ProfilePage>) => void;
  onSaved: (page: ProfilePage) => void;
}

export const ProfileEditor: React.FC<Props> = ({ page, onChange, onSaved }) => {
  const { profile } = useAuth();
  const [savedVisibility, setSavedVisibility] = useState(page.visibility);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [busySlot, setBusySlot] = useState<ProfileSlot | null>(null);
  const [fileMessage, setFileMessage] = useState<{ text: string; bad: boolean } | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = (part: Partial<ProfilePage>) => {
    onChange(part);
    setDirty(true);
    setMessage(null);
  };

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    const photo = await shrinkImage(file, { maxSide: 360, maxChars: PROFILE_LIMITS.photo, transparent: false });
    setPhotoFailed(photo === null);
    if (photo) change({ photo });
  };

  const changeFile = async (slot: ProfileSlot, file: File | null) => {
    setFileMessage(null);
    if (file && file.size > FILE_MAX_BYTES) {
      return setFileMessage({ text: t('Plik jest za duży. Zmieści się PDF do 5 MB, a większą prezentację dodaj jako link.'), bad: true });
    }
    setBusySlot(slot);
    try {
      const bytes = file && new Uint8Array(await file.arrayBuffer());
      if (bytes && !isPdf(bytes)) {
        return setFileMessage({ text: t('To nie jest PDF. Zapisz dokument lub prezentację jako PDF i dodaj ponownie.'), bad: true });
      }
      onChange({ files: await setProfileFile(page.uid, slot, file && bytes ? { name: file.name, bytes } : null) });
      setFileMessage({ text: file ? t('Dodano plik.') : t('Usunięto plik.'), bad: false });
    } catch {
      setFileMessage({ text: t('Nie udało się zapisać pliku. Sprawdź internet i spróbuj ponownie.'), bad: true });
    } finally {
      setBusySlot(null);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (page.contactEmail.trim() && !isEmail(page.contactEmail.trim())) {
      return setMessage({ text: t('Sprawdź adres e-mail w kontakcie.'), bad: true });
    }
    const badLink = PROFILE_LINKS.find((id) => page.links[id].trim() && !profileLink(id, page.links[id]));
    if (badLink) return setMessage({ text: t('Sprawdź link: {0}.', linkLabel(badLink)), bad: true });
    setSaving(true);
    setMessage(null);
    try {
      const { files: _files, ...tidy } = tidyProfilePage(page);
      await saveProfilePage({ ...tidy, files: page.files });
      // Files may have changed in the meantime, so they are left as they are.
      onChange(tidy);
      setSavedVisibility(page.visibility);
      setDirty(false);
      onSaved(page);
      setMessage({
        text: page.visibility === 'members' ? t('Zapisano. Profil widzą osoby z kontem w Eventorze.') : t('Zapisano. Profil widzisz tylko Ty.'),
        bad: false,
      });
    } catch {
      setMessage({ text: t('Nie udało się zapisać profilu. Sprawdź internet i spróbuj ponownie.'), bad: true });
    } finally {
      setSaving(false);
    }
  };

  const slides = page.files.filter((f) => f.slot !== 'cv');
  const freeSlide = SLIDE_SLOTS.find((slot) => !page.files.some((f) => f.slot === slot));

  const fileInput = (slot: ProfileSlot, text: string) => (
    <label className={`${quietButton} ${busySlot ? 'opacity-60' : 'cursor-pointer'}`}>
      <FileUp className="w-3.5 h-3.5" />
      {busySlot === slot ? t('Zapisywanie...') : text}
      <input
        type="file"
        accept="application/pdf,.pdf"
        disabled={busySlot !== null}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void changeFile(slot, file);
        }}
      />
    </label>
  );

  const fileRow = (slot: ProfileSlot) => {
    const file = page.files.find((f) => f.slot === slot);
    return (
      file && (
        <div key={slot} className="flex items-start gap-2">
          <div className="flex-1 min-w-0"><FileButton uid={page.uid} file={file} /></div>
          <button type="button" disabled={busySlot !== null} onClick={() => void changeFile(slot, null)} aria-label={t('Usuń plik {0}', file.name)} className="p-3 text-slate-500 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 disabled:opacity-60">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    );
  };

  return (
    <div className="space-y-6">
      <MyDetails />

      <form onSubmit={save} className="space-y-6">
        <fieldset className={section}>
          <legend className="float-left w-full mb-4"><span className={sectionTitle}>{t('Kto widzi mój profil')}</span></legend>
          <div className="clear-both grid sm:grid-cols-2 gap-3">
            {(
              [
                { id: 'private', icon: Lock, title: t('Tylko ja'), text: t('Możesz spokojnie wszystko przygotować.') },
                { id: 'members', icon: Eye, title: t('Osoby z kontem w Eventorze'), text: t('Zobaczą cały profil razem z plikami i znajdą Cię w zakładce Osoby.') },
              ] as const
            ).map(({ id, icon: Icon, title, text }) => (
              <label key={id} className="flex gap-3 p-4 rounded-lg border-2 border-slate-200 dark:border-slate-700 cursor-pointer has-checked:border-blue-600 dark:has-checked:border-blue-400 has-focus-visible:outline-3 has-focus-visible:outline-blue-500">
                <input type="radio" name="visibility" checked={page.visibility === id} onChange={() => change({ visibility: id })} className="sr-only" />
                <Icon className="w-5 h-5 mt-0.5 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">{title}</span>
                  <span className={`block ${hint}`}>{text}</span>
                </span>
              </label>
            ))}
          </div>
          {page.visibility !== savedVisibility && (
            <p className="text-sm text-amber-700 dark:text-amber-400">{t('Zmiana zadziała po zapisaniu profilu.')}</p>
          )}
          {page.visibility === 'members' && (
            <p className={hint}>{t('Konto może założyć każdy, więc sprawdź, czy w CV nie ma numeru PESEL, adresu domowego ani telefonu.')}</p>
          )}
        </fieldset>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-6 min-w-0">
            <section className={section}>
              <h2 className={sectionTitle}>{t('O mnie')}</h2>
              <div className="flex items-center gap-4">
                <Avatar photo={page.photo} name={profile?.displayName ?? ''} className="w-24 h-24 text-3xl" />
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap gap-2">
                    <label className={`${quietButton} cursor-pointer`}>
                      <ImagePlus className="w-3.5 h-3.5" />
                      {page.photo ? t('Zmień zdjęcie') : t('Dodaj zdjęcie')}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          void choosePhoto(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {page.photo && <button type="button" onClick={() => change({ photo: '' })} className={quietButton}>{t('Usuń')}</button>}
                  </div>
                  <p className={photoFailed ? 'text-xs text-red-700 dark:text-red-400' : hint}>
                    {photoFailed ? t('Nie udało się otworzyć tego obrazu. Wybierz plik JPG lub PNG.') : t('Zmniejszymy je automatycznie.')}
                  </p>
                </div>
              </div>
              <label className="block space-y-1.5">
                <span className={label}>{t('Jedno zdanie o Tobie')}</span>
                <input type="text" maxLength={PROFILE_LIMITS.headline} value={page.headline} onChange={(e) => change({ headline: e.target.value })} placeholder={t('np. Badam sen młodych lekarzy')} className={input} />
              </label>
              <label className="block space-y-1.5">
                <span className={label}>{t('Kilka słów więcej')}</span>
                <textarea rows={6} maxLength={PROFILE_LIMITS.about} value={page.about} onChange={(e) => change({ about: e.target.value })} className={input} />
              </label>
            </section>

            <section className={section}>
              <h2 className={sectionTitle}>{t('Zainteresowania i umiejętności')}</h2>
              <p className={hint}>{t('Kolejne pozycje oddziel przecinkami.')}</p>
              {PROFILE_TAGS.map((id) => (
                <TagField key={id} title={tagsLabel(id)} example={tagsExample(id)} value={page[id]} onChange={(tags) => change({ [id]: tags })} />
              ))}
            </section>

            <fieldset className={section}>
              <legend className="float-left w-full mb-4"><span className={sectionTitle}>{t('Chętnie')}</span></legend>
              <div className="clear-both flex flex-wrap gap-2">
                {OPEN_TO.map((id) => (
                  <label key={id} className={`${quietButton} cursor-pointer has-checked:bg-blue-700 has-checked:border-blue-700 has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-blue-500`}>
                    <input
                      type="checkbox"
                      checked={page.openTo.includes(id)}
                      onChange={(e) => change({ openTo: e.target.checked ? [...page.openTo, id] : page.openTo.filter((o) => o !== id) })}
                      className="sr-only"
                    />
                    {openToLabel(id)}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="space-y-6 min-w-0">
            <section className={section}>
              <h2 className={sectionTitle}>{t('CV i prezentacje')}</h2>
              <p className={hint}>{t('Pliki PDF do 5 MB: jedno CV i do trzech prezentacji. Zapisują się od razu.')}</p>
              {fileRow('cv')}
              {slides.map((f) => fileRow(f.slot))}
              <div className="flex flex-wrap gap-2">
                {fileInput('cv', page.files.some((f) => f.slot === 'cv') ? t('Zmień CV') : t('Dodaj CV'))}
                {freeSlide && fileInput(freeSlide, t('Dodaj prezentację'))}
              </div>
              <p role="status" className={`text-sm ${fileMessage?.bad ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-slate-300'}`}>{fileMessage?.text}</p>
            </section>

            <RowsField
              title={t('Doświadczenie i osiągnięcia')}
              add={t('Dodaj doświadczenie')}
              titleHint={t('Co, np. wolontariat, nagroda, staż')}
              placeHint={t('Gdzie')}
              rows={page.experience}
              onChange={(experience) => change({ experience })}
            />
            <RowsField
              title={t('Wykształcenie')}
              add={t('Dodaj wykształcenie')}
              titleHint={t('Kierunek lub kurs')}
              placeHint={t('Uczelnia lub organizator')}
              rows={page.education}
              onChange={(education) => change({ education })}
            />

            <section className={section}>
              <h2 className={sectionTitle}>{t('Kontakt i linki')}</h2>
              <label className="block space-y-1.5">
                <span className={label}>{t('E-mail do kontaktu')}</span>
                <input type="email" maxLength={PROFILE_LIMITS.contactEmail} value={page.contactEmail} onChange={(e) => change({ contactEmail: e.target.value })} className={input} />
                <span className={`block ${hint}`}>{t('Adres, którym się logujesz, nie jest pokazywany.')}</span>
              </label>
              {PROFILE_LINKS.map((id) => (
                <label key={id} className="block space-y-1.5">
                  <span className={label}>{linkLabel(id)}</span>
                  <input type="text" inputMode="url" maxLength={300} value={page.links[id]} onChange={(e) => change({ links: { ...page.links, [id]: e.target.value } })} className={input} />
                </label>
              ))}
            </section>
          </div>
        </div>

        <div className="sticky bottom-[calc(var(--tabs)+0.75rem)] z-10 flex flex-wrap items-center gap-3 p-3 pl-5 bg-white dark:bg-card rounded-xl border border-slate-200 dark:border-slate-700">
          <p role="status" className={`flex-1 min-w-40 text-sm ${message?.bad ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-slate-300'}`}>
            {message?.text ?? (dirty ? t('Masz niezapisane zmiany.') : savedVisibility === 'members' ? t('Profil widzą osoby z kontem w Eventorze.') : t('Profil widzisz tylko Ty.'))}
          </p>
          <button type="submit" disabled={saving} className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-full">
            {saving ? t('Zapisywanie...') : t('Zapisz profil')}
          </button>
        </div>
      </form>
    </div>
  );
};
