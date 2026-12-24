import React, { useEffect, useState } from 'react';
import { Cpu, MapPin } from 'lucide-react';
import { DaySchedule, RoomPlate, resourceTitle } from '../components/Schedule';
import { useAuth } from '../context/AuthContext';
import { UNIVERSITY_RESOURCES } from '../data/academicCatalog';
import {
  cancelReservation,
  createReservation,
  findReservationConflict,
  listReservations,
} from '../lib/firestoreService';
import { daysFromToday } from '../lib/dates';
import type { ResourceReservation } from '../types';
import { t } from '../lib/i18n';

export const ReservationsModule: React.FC<{ initialDate?: string }> = ({ initialDate }) => {
  const { user, profile, isAdmin } = useAuth();
  const [reservations, setReservations] = useState<ResourceReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [resourceFilter, setResourceFilter] = useState<'all' | 'room' | 'equipment'>('all');
  const [selectedResource, setSelectedResource] = useState(UNIVERSITY_RESOURCES[0]);
  const [circleName, setCircleName] = useState('');
  const [date, setDate] = useState(() => (initialDate && initialDate >= daysFromToday(0) ? initialDate : daysFromToday(1)));
  const [planDay, setPlanDay] = useState(() => initialDate ?? daysFromToday(0));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [purpose, setPurpose] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const list = await listReservations();
      setReservations(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (endTime <= startTime) {
      setErrorMsg(t('Godzina zakończenia musi być późniejsza niż godzina rozpoczęcia.'));
      return;
    }

    if (date < daysFromToday(0)) {
      setErrorMsg(t('Nie można zarezerwować terminu w przeszłości.'));
      return;
    }

    setSubmitting(true);
    try {
      // Ask the database, not the list on screen: someone may have just booked it.
      const conflict = await findReservationConflict({
        resourceName: selectedResource.name,
        date,
        startTime,
        endTime,
      });
      if (conflict) {
        setErrorMsg(
          t('Wykryto kolizję terminu: zasób „{0}” jest już zarezerwowany dnia {1} w godz. {2}–{3} ({4}).', t(selectedResource.name), date, conflict.startTime, conflict.endTime, conflict.circleName)
        );
        return;
      }

      await createReservation(user.uid, {
        resourceType: selectedResource.type,
        resourceName: selectedResource.name,
        location: selectedResource.location,
        requesterName: profile?.displayName || user.displayName || 'Student',
        circleName: circleName || t('Projekt indywidualny'),
        date,
        startTime,
        endTime,
        purpose: purpose || t('Prace laboratoryjne i spotkanie projektowe koła naukowego.'),
      });
      setPurpose('');
      setPlanDay(date);
      setSuccessMsg(t('Potwierdzono rezerwację zasobu „{0}” na dzień {1}.', t(selectedResource.name), date));
      await loadData();
    } catch {
      setErrorMsg(t('Nie udało się zapisać rezerwacji. Sprawdź połączenie i spróbuj ponownie.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    await cancelReservation(id);
    await loadData();
  };

  const visibleCatalog = UNIVERSITY_RESOURCES.filter(
    (r) => resourceFilter === 'all' || r.type === resourceFilter
  );

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {t('Rezerwacje Sal i Sprzętu Uniwersyteckiego')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            {t('Rezerwuj aule wykładowe, sale seminaryjne, studio podcastowe oraz aparaturę laboratoryjną z automatyczną weryfikacją kolizji terminów i powiadomieniami push.')}
          </p>
          <div className="pt-3 inline-flex items-center gap-1 p-1 bg-white dark:bg-card ring-1 ring-slate-200 dark:ring-slate-800 rounded-full max-w-full shrink-0 overflow-x-auto self-start">
            {[
              { id: 'all', label: t('Wszystkie zasoby') },
              { id: 'room', label: t('Sale i laboratoria') },
              { id: 'equipment', label: t('Aparatura i sprzęt') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setResourceFilter(tab.id as 'all' | 'room' | 'equipment')}
                className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                  resourceFilter === tab.id
                    ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[180px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/lab_equipment_optic_1798108376592.jpg"
              alt={t('Laboratorium optyki, fotoniki i robotyki dostępne do rezerwacji')}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-300">
              <Cpu className="w-8 h-8" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent p-4">
            <p className="text-xs font-semibold text-white">
              {t('Infrastruktura badawcza kampusu ·')}{' '}{UNIVERSITY_RESOURCES.length}{' '}{t('dostępnych zasobów')}
            </p>
          </div>
        </div>
      </div>

      <DaySchedule
        reservations={reservations}
        loading={loading}
        day={planDay}
        onDayChange={setPlanDay}
        canCancel={(r) => r.ownerId === user?.uid || isAdmin}
        onCancel={(r) => void handleCancel(r.id)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Catalog Selector */}
        <div className="lg:col-span-7 bg-white dark:bg-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {t('Katalog zasobów uczelnianych')}
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleCatalog.map((item) => {
              const active = selectedResource.name === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setSelectedResource(item)}
                  className={`w-full text-left p-4 transition-colors space-y-1 ${
                    active
                      ? 'bg-blue-50/70 dark:bg-blue-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <RoomPlate name={item.name} />
                    <span className="flex-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {resourceTitle(item.name)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-300 whitespace-nowrap">
                      {item.type === 'room' ? t('Sala / Lab') : t('Sprzęt')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {t(item.location)}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{t(item.specs)}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Booking Form */}
        <form
          onSubmit={handleBook}
          className="lg:col-span-5 bg-white dark:bg-card rounded-xl p-6 space-y-4"
        >
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-300">{t('Wybrany zasób do rezerwacji')}</p>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
              {t(selectedResource.name)}
            </h2>
          </div>

          {errorMsg && (
            <div className="p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3 text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg">
              {successMsg}
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Koło naukowe / zespół')}</span>
            <input
              type="text"
              required
              value={circleName}
              onChange={(e) => setCircleName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5 col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Data')}</span>
              <input
                type="date"
                required
                min={daysFromToday(0)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Od godz.')}</span>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Do godz.')}</span>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Cel rezerwacji')}</span>
            <textarea
              required
              rows={2}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder={t('np. Pomiary prototypu, warsztaty studenckie, nagranie podcastu naukowego...')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full transition-colors disabled:opacity-60"
          >
            {submitting ? t('Sprawdzanie dostępności...') : t('Zarezerwuj termin')}
          </button>
        </form>
      </div>
    </div>
  );
};
