import React from 'react';
import { Award, BookMarked, BookOpen, Calendar, CalendarDays, FileText, FlaskConical, Languages, Mic, Presentation, Receipt, Search, ShieldCheck, Users } from 'lucide-react';
import { t } from '../../lib/i18n';

/** Every module, set like the directory board in a faculty lobby. */
export const ModuleDirectory: React.FC = () => {
  const floors = [
    {
      name: t('Koła i Finanse'),
      tone: 'tone0',
      rooms: [
        { icon: Users, name: t('Koła i Nabór'), text: t('Rejestr kół i zgłoszenia nowych członków.') },
        { icon: Receipt, name: t('Projekty i Budżety'), text: t('Wydatki i faktury na tle przyznanych środków.') },
        { icon: Calendar, name: t('Rezerwacje Zasobów'), text: t('Sale, studio i aparatura bez podwójnych terminów.') },
        { icon: CalendarDays, name: t('Kalendarz'), text: t('Wszystkie rezerwacje w widoku miesiąca.') },
        { icon: FileText, name: t('Raporty Dziekanatu'), text: t('Roczne sprawozdanie z danych koła.') },
      ],
    },
    {
      name: t('Granty i Nauka'),
      tone: 'tone2',
      rooms: [
        { icon: Search, name: t('Wyszukiwarka Grantów'), text: t('Konkursy z Polski, UE i świata.') },
        { icon: FlaskConical, name: 'Publication Workspace', text: t('Projekt badania, próba, protokół i dokumenty.') },
        { icon: BookOpen, name: t('Badania i Publikacje'), text: t('Dorobek koła z importem BibTeX.') },
        { icon: BookMarked, name: t('Języki i Baza Grantowa'), text: t('Lektor AI i szablony wniosków.') },
      ],
    },
    {
      name: t('Media AI i Społeczność'),
      tone: 'tone1',
      rooms: [
        { icon: Mic, name: t('Studio Podcastów AI'), text: t('Rozmowa na dwa głosy z Twojego artykułu.') },
        { icon: Presentation, name: t('Prezentacje i Trener'), text: t('Slajdy, notatki i próba wystąpienia.') },
        { icon: Languages, name: t('Transkrypcja i Tłumacz'), text: t('Wykład na żywo lub z pliku, także po angielsku.') },
        { icon: Award, name: t('Analityka i Grywalizacja'), text: t('Odsłuchania, odznaki i ranking.') },
        { icon: ShieldCheck, name: t('Centrum RODO i SSO'), text: t('Dane osobowe są oddzielone od profilu, a o zgodach decydujesz Ty.') },
      ],
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-28">
      <h2 className="text-3xl sm:text-4xl font-extrabold">{t('Co jest w środku')}</h2>
      <div className="mt-8 border-t border-slate-300 dark:border-slate-800">
        {floors.map(({ name, tone, rooms }) => (
          <div key={name} className={`${tone} grid lg:grid-cols-[15rem_1fr] gap-x-10 gap-y-6 py-9 border-b border-slate-300 dark:border-slate-800`}>
            <h3 className="text-xl font-bold leading-snug">{name}</h3>
            <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-7">
              {rooms.map(({ icon: Icon, name: room, text }) => (
                <li key={room} className="flex gap-3.5">
                  <span className="grid place-items-center shrink-0 w-10 h-10 rounded-[10px] text-white" style={{ background: 'var(--tone)' }}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <span>
                    <span className="block font-semibold leading-tight">{room}</span>
                    <span className="block mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
};
