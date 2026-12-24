import React, { useEffect, useState } from 'react';
import { Calendar, Download, Headphones, Loader2, Mic, Play, Radio, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PODCAST_CHANNELS } from '../data/academicCatalog';
import {
  createPodcastEpisode,
  incrementPodcastPlays,
  listPodcasts,
  listSubscriptions,
  togglePodcastSubscription,
} from '../lib/firestoreService';
import type { PodcastEpisode, PodcastSubscription } from '../types';

interface DialogueTurn {
  speaker: string;
  role: string;
  line: string;
}

interface PodcastStudioModuleProps {
  prefillArticle?: { title: string; content: string } | null;
}

export const PodcastStudioModule: React.FC<PodcastStudioModuleProps> = ({ prefillArticle }) => {
  const { user, profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'generator' | 'schedule' | 'subscriptions'>('generator');
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [subscriptions, setSubscriptions] = useState<PodcastSubscription[]>([]);
  const [imgFailed, setImgFailed] = useState(false);

  // Generator state
  const [articleTitle, setArticleTitle] = useState(
    prefillArticle?.title || 'Quantized Vision Transformers for Real-Time Photovoltaic Fault Localization'
  );
  const [articleContent, setArticleContent] = useState(
    prefillArticle?.content ||
      'W artykule przedstawiono lekką architekturę wizyjną skwantyzowaną do 4 bitów, działającą z prędkością 42 klatek na sekundę na układach wbudowanych w dronach inspekcyjnych. System wykrywa mikropęknięcia i gorące punkty w panelach fotowoltaicznych z precyzją 96,4%, obniżając koszty diagnostyki o połowę.'
  );
  const [hostName, setHostName] = useState(profile?.displayName?.split(' ')[0] || 'Marta');
  const [guestName, setGuestName] = useState('Dr Marek');
  const [language, setLanguage] = useState<'pl' | 'en'>('pl');
  const [generatedTitle, setGeneratedTitle] = useState('');
  const [generatedSummary, setGeneratedSummary] = useState('');
  const [turns, setTurns] = useState<DialogueTurn[]>([]);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [generatingScript, setGeneratingScript] = useState(false);
  const [generatingAudio, setGeneratingAudio] = useState(false);
  const [savingEpisode, setSavingEpisode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Guest scheduling state
  const [planTitle, setPlanTitle] = useState('');
  const [planGuest, setPlanGuest] = useState('');
  const [planCategory, setPlanCategory] = useState('AI i Robotyka');
  const [planDate, setPlanDate] = useState('2027-01-12');
  const [planDuration, setPlanDuration] = useState('25');

  useEffect(() => {
    if (prefillArticle) {
      setArticleTitle(prefillArticle.title);
      setArticleContent(prefillArticle.content);
      setActiveTab('generator');
    }
  }, [prefillArticle]);

  const loadData = async () => {
    const [eps, subs] = await Promise.all([
      listPodcasts(),
      user ? listSubscriptions(user.uid) : Promise.resolve([]),
    ]);
    setEpisodes(eps);
    setSubscriptions(subs);
  };

  useEffect(() => {
    void loadData();
  }, [user?.uid]);

  const handleGenerateScript = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAudioUrl(null);
    setGeneratingScript(true);
    try {
      const res = await fetch('/api/ai/podcast-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleTitle,
          articleContent,
          hostName,
          guestName,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Nie udało się wygenerować scenariusza.');
      setGeneratedTitle(data.episodeTitle || articleTitle);
      setGeneratedSummary(data.summary || '');
      setTurns(Array.isArray(data.turns) ? data.turns : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd generatora scenariusza.');
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleGenerateAudio = async () => {
    if (turns.length === 0) return;
    setError(null);
    setGeneratingAudio(true);
    try {
      const res = await fetch('/api/ai/podcast-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turns }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Nie udało się zsyntetyzować nagrania audio.');
      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd syntezy mowy TTS.');
    } finally {
      setGeneratingAudio(false);
    }
  };

  const handlePublishGeneratedEpisode = async () => {
    if (!user || turns.length === 0) return;
    setSavingEpisode(true);
    try {
      const scriptText = turns.map((t) => `${t.speaker}: ${t.line}`).join('\n\n');
      await createPodcastEpisode(user.uid, {
        title: generatedTitle || articleTitle,
        hostName,
        guestName,
        category: 'Podcast z Artykułu AI',
        sourceArticleTitle: articleTitle,
        scriptText,
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: audioUrl ? 'published' : 'scripted',
        durationMinutes: Math.max(3, Math.round(turns.length * 1.2)),
      });
      await loadData();
    } finally {
      setSavingEpisode(false);
    }
  };

  const handleScheduleGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !planTitle.trim()) return;
    setSavingEpisode(true);
    try {
      await createPodcastEpisode(user.uid, {
        title: planTitle,
        hostName: profile?.displayName || hostName,
        guestName: planGuest || 'Zaproszony ekspert',
        category: planCategory,
        sourceArticleTitle: 'Rozmowa studyjna z zaproszonym gościem',
        scriptText: `Zaplanowane nagranie z gościem: ${planGuest}. Temat przewodni: ${planTitle}.`,
        scheduledDate: planDate,
        status: 'planned',
        durationMinutes: Number(planDuration) || 25,
      });
      setPlanTitle('');
      setPlanGuest('');
      await loadData();
    } finally {
      setSavingEpisode(false);
    }
  };

  const handleToggleChannel = async (channelId: string, channelName: string) => {
    if (!user) return;
    const existing = subscriptions.find((s) => s.channelId === channelId);
    await togglePodcastSubscription(user.uid, channelId, channelName, existing);
    await loadData();
  };

  const handleListenEpisode = async (ep: PodcastEpisode) => {
    await incrementPodcastPlays(ep.id, ep.playsCount);
    await loadData();
  };

  return (
    <div className="space-y-8">
      {/* Studio Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Studio Podcastów Naukowych AI
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Automatycznie przekształcaj artykuły i abstrakty badawcze w dwugłosowe nagrania audio WAV, planuj wywiady z zaproszonymi gośćmi oraz zarządzaj subskrypcjami kanałów uczelnianych.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start">
            {[
              { id: 'generator', label: 'Generator AI z artykułu' },
              { id: 'schedule', label: 'Planowanie z gośćmi' },
              { id: 'subscriptions', label: 'Subskrypcje kanałów' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as 'generator' | 'schedule' | 'subscriptions')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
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
              src="/src/assets/images/podcast_studio_mic_1798108376989.jpg"
              alt="Uczelniane studio nagrań podcastów naukowych z mikrofonami"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-300">
              <Radio className="w-8 h-8" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent p-4">
            <p className="text-xs font-medium text-white">
              Synteza dwugłosowa TTS · Planer wywiadów · Kanały RSS
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
          {error}
        </div>
      )}

      {/* TAB 1: AI Podcast Generator from Scientific Article */}
      {activeTab === 'generator' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <form onSubmit={handleGenerateScript} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <label className="block space-y-1.5 md:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tytuł artykułu naukowego
                </span>
                <input
                  type="text"
                  required
                  value={articleTitle}
                  onChange={(e) => setArticleTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Prowadzący / Gość</span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    placeholder="Prowadzący"
                    className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Gość"
                    className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Język odcinka</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'pl' | 'en')}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="pl">Polski</option>
                  <option value="en">English (International)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Abstrakt lub treść artykułu badawczego
              </span>
              <textarea
                rows={4}
                required
                value={articleContent}
                onChange={(e) => setArticleContent(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={generatingScript}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
              >
                {generatingScript ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
                {generatingScript ? 'Tworzenie scenariusza...' : '1. Wygeneruj scenariusz dialogu AI'}
              </button>

              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleGenerateAudio()}
                  disabled={generatingAudio}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                >
                  {generatingAudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                  {generatingAudio ? 'Syntetyzowanie nagrania WAV...' : '2. Nagraj dwugłosowe audio AI'}
                </button>
              )}

              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handlePublishGeneratedEpisode()}
                  disabled={savingEpisode}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                >
                  {savingEpisode ? 'Publikowanie...' : '3. Zapisz w katalogu odcinków'}
                </button>
              )}
            </div>
          </form>

          {/* Audio Player */}
          {audioUrl && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Headphones className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  Gotowe nagranie studyjne AI ({generatedTitle})
                </p>
                <a
                  href={audioUrl}
                  download={`podcast-${Date.now()}.wav`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Pobierz WAV
                </a>
              </div>
              <audio controls src={audioUrl} className="w-full" />
            </div>
          )}

          {/* Script Preview */}
          {turns.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {generatedTitle}
                </h3>
                {generatedSummary && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{generatedSummary}</p>
                )}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                {turns.map((turn, i) => (
                  <div key={i} className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-3 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {turn.speaker}
                      <span className="block font-normal text-slate-500">{turn.role}</span>
                    </div>
                    <p className="sm:col-span-9 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {turn.line}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Guest Recording Planner */}
      {activeTab === 'schedule' && (
        <form
          onSubmit={handleScheduleGuest}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Zaplanuj nagranie podcastu z zaproszonym gościem
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1.5 md:col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Tytuł rozmowy / odcinka</span>
              <input
                type="text"
                required
                minLength={3}
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                placeholder="np. Europejskie granty ERC z perspektywy polskiego laureata"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Zaproszony gość</span>
              <input
                type="text"
                required
                value={planGuest}
                onChange={(e) => setPlanGuest(e.target.value)}
                placeholder="prof. dr hab. Jan Nowak"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Kategoria tematyczna</span>
              <input
                type="text"
                value={planCategory}
                onChange={(e) => setPlanCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Data nagrania w studiu</span>
              <input
                type="date"
                required
                value={planDate}
                onChange={(e) => setPlanDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Planowany czas (min)</span>
              <input
                type="number"
                min={5}
                max={180}
                value={planDuration}
                onChange={(e) => setPlanDuration(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingEpisode}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              <Calendar className="w-4 h-4" />
              Dodaj do harmonogramu nagrań
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: Podcast Subscriptions Manager */}
      {activeTab === 'subscriptions' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {PODCAST_CHANNELS.map((ch) => {
            const sub = subscriptions.find((s) => s.channelId === ch.id);
            const isSubscribed = Boolean(sub?.active);
            return (
              <div key={ch.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {ch.host} · {ch.frequency}
                  </p>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {ch.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleChannel(ch.id, ch.name)}
                  className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isSubscribed
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                      : 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800'
                  }`}
                >
                  {isSubscribed ? 'Subskrybowany (Wyłącz)' : 'Subskrybuj kanał'}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Episodes Catalog */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Katalog odcinków i zaplanowanych nagrań ({episodes.length})
          </h2>
        </div>
        {episodes.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Brak zapisanych odcinków podcastu. Wygeneruj pierwszy odcinek AI lub zaplanuj wywiad z gościem.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {episodes.map((ep) => (
              <div key={ep.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {ep.category} · {ep.scheduledDate} · {ep.durationMinutes} min · {ep.playsCount} odsłuchań
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{ep.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Prowadzący: {ep.hostName} · Gość: {ep.guestName || 'Solo / AI'}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span
                    className={`text-xs font-medium ${
                      ep.status === 'published'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : ep.status === 'scripted'
                          ? 'text-blue-700 dark:text-blue-400'
                          : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {ep.status === 'published'
                      ? 'Opublikowany'
                      : ep.status === 'scripted'
                        ? 'Gotowy scenariusz'
                        : 'Zaplanowany'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleListenEpisode(ep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Odtwórz (+1 odsłuchanie)
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
