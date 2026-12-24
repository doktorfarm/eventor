import React, { useEffect, useState } from 'react';
import { Calendar, Clock, Cpu, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UNIVERSITY_RESOURCES } from '../data/academicCatalog';
import {
  cancelReservation,
  createReservation,
  listReservations,
} from '../lib/firestoreService';
import type { ResourceReservation } from '../types';

export const ReservationsModule: React.FC = () => {
  const { user, profile, isAdmin } = useAuth();
  const [reservations, setReservations] = useState<ResourceReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [resourceFilter, setResourceFilter] = useState<'all' | 'room' | 'equipment'>('all');
  const [selectedResource, setSelectedResource] = useState(UNIVERSITY_RESOURCES[0]);
  const [circleName, setCircleName] = useState('KNSIR');
  const [date, setDate] = useState('2026-12-29');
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
      setErrorMsg('Godzina zakończenia musi być późniejsza niż godzina rozpoczęcia.');
      return;
    }

    // Conflict detection against existing active bookings
    const conflict = reservations.find(
      (r) =>
        r.status !== 'cancelled' &&
        r.resourceName === selectedResource.name &&
        r.date === date &&
        r.startTime < endTime &&
        r.endTime > startTime
    );

    if (conflict) {
      setErrorMsg(
        `Wykryto kolizję terminu: zasób „${selectedResource.name}” jest już zarezerwowany dnia ${date} w godz. ${conflict.startTime}–${conflict.endTime} (${conflict.circleName}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      await createReservation(user.uid, {
        resourceType: selectedResource.type,
        resourceName: selectedResource.name,
        location: selectedResource.location,
        requesterName: profile?.displayName || user.displayName || 'Student',
        circleName: circleName || 'Projekt indywidualny',
        date,
        startTime,
        endTime,
        purpose: purpose || 'Prace laboratoryjne i spotkanie projektowe koła naukowego.',
      });
      setPurpose('');
      setSuccessMsg(`Potwierdzono rezerwację zasobu „${selectedResource.name}” na dzień ${date}.`);
      await loadData();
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
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Rezerwacje Sal i Sprzętu Uniwersyteckiego
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
            Rezerwuj aule wykładowe, sale seminaryjne, studio podcastowe oraz aparaturę laboratoryjną z automatyczną weryfikacją kolizji terminów i powiadomieniami push.
          </p>
          <div className="pt-3 inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start">
            {[
              { id: 'all', label: 'Wszystkie zasoby' },
              { id: 'room', label: 'Sale i laboratoria' },
              { id: 'equipment', label: 'Aparatura i sprzęt' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setResourceFilter(tab.id as 'all' | 'room' | 'equipment')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  resourceFilter === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
              alt="Laboratorium optyki, fotoniki i robotyki dostępne do rezerwacji"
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
            <p className="text-xs font-medium text-white">
              Infrastruktura badawcza kampusu · 8 dostępnych zasobów
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Catalog Selector */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Katalog zasobów uczelnianych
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.type === 'room' ? 'Sala / Lab' : 'Sprzęt'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {item.location}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{item.specs}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Booking Form */}
        <form
          onSubmit={handleBook}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Wybrany zasób do rezerwacji</p>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
              {selectedResource.name}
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
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Koło naukowe / zespół</span>
            <input
              type="text"
              required
              value={circleName}
              onChange={(e) => setCircleName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1.5 sm:col-span-3">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Data</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5 sm:col-span-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Od godz.</span>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Do godz.</span>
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
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Cel rezerwacji</span>
            <textarea
              required
              rows={2}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="np. Pomiary prototypu, warsztaty studenckie, nagranie podcastu naukowego..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
          >
            {submitting ? 'Sprawdzanie dostępności...' : 'Zarezerwuj termin'}
          </button>
        </form>
      </div>

      {/* Active Bookings Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Harmonogram aktywnych rezerwacji ({reservations.length})
          </h2>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Wczytywanie harmonogramu...</div>
        ) : reservations.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Brak nadchodzących rezerwacji sal i aparatury.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <th className="py-3 px-6 font-medium">Zasób</th>
                  <th className="py-3 px-4 font-medium">Koło / Rezerwujący</th>
                  <th className="py-3 px-4 font-medium">Termin</th>
                  <th className="py-3 px-4 font-medium">Cel</th>
                  <th className="py-3 px-6 font-medium text-right">Akcja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reservations.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-6">
                      <div className="font-medium text-slate-900 dark:text-white">{r.resourceName}</div>
                      <div className="text-xs text-slate-500">{r.location}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-900 dark:text-slate-100">{r.circleName}</div>
                      <div className="text-xs text-slate-500">{r.requesterName}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {r.date}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {r.startTime}–{r.endTime}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                      {r.purpose}
                    </td>
                    <td className="py-3 px-6 text-right">
                      {r.ownerId === user?.uid || isAdmin ? (
                        <button
                          type="button"
                          onClick={() => void handleCancel(r.id)}
                          className="text-xs font-medium text-red-700 dark:text-red-400 hover:underline"
                        >
                          Anuluj
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                          Potwierdzona
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
