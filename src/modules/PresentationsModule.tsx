import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Play, Presentation, Square, Timer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createPresentation, listPresentations } from '../lib/firestoreService';
import type { PresentationDeck } from '../types';

interface SlideItem {
  slideNumber: number;
  title: string;
  bullets: string[];
  speakerNotes: string;
  estimatedSeconds: number;
}

export const PresentationsModule: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [savedDecks, setSavedDecks] = useState<PresentationDeck[]>([]);
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('Międzynarodowa konferencja naukowa / komisja grantowa');
  const [keyFindings, setKeyFindings] = useState('');
  const [deckTitle, setDeckTitle] = useState('');
  const [slides, setSlides] = useState<SlideItem[]>([]);
  const [defenseQuestions, setDefenseQuestions] = useState<string[]>([]);
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const [generatingDeck, setGeneratingDeck] = useState(false);

  // Rehearsal & AI Coach
  const [isRehearsing, setIsRehearsing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const timerRef = useRef<number | null>(null);
  const [speechText, setSpeechText] = useState('');
  const [coachFeedback, setCoachFeedback] = useState('');
  const [coachWpm, setCoachWpm] = useState<number | null>(null);
  const [coaching, setCoaching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDecks = async () => {
    if (!user) return;
    const list = await listPresentations(user.uid, isAdmin);
    setSavedDecks(list);
  };

  useEffect(() => {
    void loadDecks();
  }, [user?.uid, isAdmin]);

  useEffect(() => {
    if (isRehearsing) {
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRehearsing]);

  const handleGenerateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setError(null);
    setGeneratingDeck(true);
    try {
      const res = await fetch('/api/ai/presentation-deck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, audience, keyFindings }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Błąd generatora slajdów.');
      setDeckTitle(data.deckTitle || topic);
      setSlides(Array.isArray(data.slides) ? data.slides : []);
      setDefenseQuestions(Array.isArray(data.defenseQuestions) ? data.defenseQuestions : []);
      setCurrentSlideIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się wygenerować prezentacji.');
    } finally {
      setGeneratingDeck(false);
    }
  };

  const handleRunCoach = async () => {
    if (!speechText.trim()) return;
    setError(null);
    setCoaching(true);
    setIsRehearsing(false);
    try {
      const res = await fetch('/api/ai/presentation-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          speechText,
          durationSeconds: Math.max(15, elapsedSec || 60),
          audience,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Błąd oceny wystąpienia.');
      setCoachFeedback(data.feedback || '');
      setCoachWpm(data.wpm ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się ocenić wystąpienia.');
    } finally {
      setCoaching(false);
    }
  };

  const handleSaveDeck = async () => {
    if (!user || slides.length === 0) return;
    setSaving(true);
    try {
      const serializedSlides = slides
        .map((s) => `Slajd ${s.slideNumber}: ${s.title}\n- ${s.bullets.join('\n- ')}`)
        .join('\n\n');
      await createPresentation(user.uid, {
        title: deckTitle || topic,
        researchTopic: topic,
        targetAudience: audience,
        slidesCount: slides.length,
        slidesContent: serializedSlides,
        coachFeedback,
        rehearsalMinutes: Math.max(1, Math.round(elapsedSec / 60)),
      });
      await loadDecks();
    } finally {
      setSaving(false);
    }
  };

  const activeSlide = slides[currentSlideIdx];
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Kreator Prezentacji Naukowych i Trener Wystąpień
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Zbuduj strukturę slajdów z notatkami prelegenta, przygotuj się na pytania komisji oraz przećwicz tempo i retorykę swojego wystąpienia z trenerem AI.
        </p>
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
          {error}
        </div>
      )}

      {/* Slide Deck Generator */}
      <form
        onSubmit={handleGenerateDeck}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          01. Generowanie prezentacji badawczej
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Temat badań / wystąpienia</span>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="np. Nowa metoda odsalania wody z użyciem membran grafenowych"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Grupa docelowa</span>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Kluczowe wyniki, metodologia i wnioski
          </span>
          <textarea
            rows={3}
            value={keyFindings}
            onChange={(e) => setKeyFindings(e.target.value)}
            placeholder="Wpisz główne rezultaty eksperymentów, hipotezy oraz wnioski do umieszczenia na slajdach..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={generatingDeck}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
          >
            {generatingDeck ? <Loader2 className="w-4 h-4 animate-spin" /> : <Presentation className="w-4 h-4" />}
            {generatingDeck ? 'Budowanie 6 slajdów...' : 'Wygeneruj prezentację i notatki'}
          </button>
          {slides.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveDeck()}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
            >
              {saving ? 'Zapisywanie...' : 'Zapisz prezentację w bibliotece'}
            </button>
          )}
        </div>
      </form>

      {/* Interactive Slide Stage */}
      {activeSlide && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-slate-950 text-white rounded-xl p-8 border border-slate-800 min-h-[320px] flex flex-col justify-between space-y-6">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>{deckTitle}</span>
              <span>
                Slajd {currentSlideIdx + 1} / {slides.length} · ~{activeSlide.estimatedSeconds}s
              </span>
            </div>
            <div className="space-y-4">
              <h3 className="font-display text-2xl font-bold text-white leading-tight">
                {activeSlide.title}
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-200 list-disc list-inside">
                {activeSlide.bullets.map((b, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-slate-800">
              <button
                type="button"
                disabled={currentSlideIdx === 0}
                onClick={() => setCurrentSlideIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                Poprzedni
              </button>
              <button
                type="button"
                disabled={currentSlideIdx === slides.length - 1}
                onClick={() => setCurrentSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-40"
              >
                Następny
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="space-y-1.5">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Notatki prelegenta (Slajd {currentSlideIdx + 1})
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeSlide.speakerNotes}
              </p>
            </div>
            {defenseQuestions.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Przewidywane pytania komisji Q&A
                </h4>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-decimal list-inside">
                  {defenseQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Interactive Rehearsal Coach */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              02. Trener Wystąpień i Próba Czasowa
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Włącz stoper, przećwicz swój wstęp lub podsumowanie i sprawdź tempo mówienia (słów/min) oraz analizę retoryczną AI.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
              <Timer className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              {mins}:{secs}
            </span>
            <button
              type="button"
              onClick={() => setIsRehearsing((r) => !r)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 rounded-lg"
            >
              {isRehearsing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isRehearsing ? 'Stop' : 'Start próby'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRehearsing(false);
                setElapsedSec(0);
              }}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Reset
            </button>
          </div>
        </div>

        <textarea
          rows={4}
          value={speechText}
          onChange={(e) => setSpeechText(e.target.value)}
          placeholder="Wpisz lub wklej tekst swojego wystąpienia próbnego, aby AI oceniło tempo, klarowność argumentacji i przygotowało poprawki..."
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        />

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={coaching || !speechText.trim()}
            onClick={() => void handleRunCoach()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50"
          >
            {coaching && <Loader2 className="w-4 h-4 animate-spin" />}
            {coaching ? 'Analiza wystąpienia...' : 'Oceń wystąpienie z Trenerem AI'}
          </button>
          {coachWpm !== null && (
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              Zmierzone tempo: {coachWpm} słów/min (zalecane: 120–150 słów/min)
            </span>
          )}
        </div>

        {coachFeedback && (
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            {coachFeedback}
          </div>
        )}
      </section>

      {/* Saved Presentations Archive */}
      {savedDecks.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Zapisane prezentacje badawcze ({savedDecks.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {savedDecks.map((d) => (
              <div key={d.id} className="p-5 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{d.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {d.targetAudience} · {d.slidesCount} slajdów · Próba: {d.rehearsalMinutes} min
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
