import React, { useRef, useState } from 'react';
import { Copy, Download, Languages, Loader2, Mic, MicOff, Upload } from 'lucide-react';

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const TranscriptionTranslateModule: React.FC = () => {
  const [sourceLang, setSourceLang] = useState<'pl-PL' | 'en-US' | 'de-DE'>('pl-PL');
  const [targetLang, setTargetLang] = useState('English');
  const [transcript, setTranscript] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isRecordingFile, setIsRecordingFile] = useState(false);
  const [transcribingAudio, setTranscribingAudio] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // 1. Live Web Speech API Dictation
  const toggleLiveSpeech = () => {
    setError(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechCtor) {
      setError('Twoja przeglądarka nie wspiera natywnego rozpoznawania mowy na żywo — użyj przycisku „Nagraj do Gemini Transcribe” lub wgraj plik audio.');
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = sourceLang;
    recognition.continuous = true;
    recognition.interimResults = true;

    let finalBuffer = transcript ? `${transcript.trim()} ` : '';
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalBuffer += `${res[0].transcript.trim()} `;
        } else {
          interim += res[0].transcript;
        }
      }
      setTranscript(`${finalBuffer}${interim}`.trim());
    };
    recognition.onerror = (e) => {
      setError(`Błąd mikrofonu (${e.error}). Sprawdź uprawnienia przeglądarki.`);
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  // 2. Record Microphone Blob -> Send to Gemini gemini-3.5-transcribe
  const toggleGeminiAudioRecording = async () => {
    setError(null);
    if (isRecordingFile && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingFile(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        await sendAudioToGemini(blob, blob.type || 'audio/webm');
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingFile(true);
    } catch {
      setError('Brak dostępu do mikrofonu. Zezwól przeglądarce na użycie mikrofonu lub wgraj plik audio.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await sendAudioToGemini(file, file.type || 'audio/mp3');
  };

  const sendAudioToGemini = async (blob: Blob, mimeType: string) => {
    setTranscribingAudio(true);
    setError(null);
    try {
      const arrayBuf = await blob.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const audioBase64 = btoa(binary);

      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          languageHint: sourceLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Błąd transkrypcji audio.');
      setTranscript((prev) => (prev ? `${prev}\n${data.transcript}` : data.transcript || ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się przetranskrybować nagrania.');
    } finally {
      setTranscribingAudio(false);
    }
  };

  const handleTranslate = async () => {
    if (!transcript.trim()) return;
    setError(null);
    setTranslating(true);
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: transcript, targetLang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Błąd tłumaczenia.');
      setTranslatedText(data.translatedText || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się przetłumaczyć tekstu.');
    } finally {
      setTranslating(false);
    }
  };

  const exportBilingual = () => {
    const content = `TRANSKRYPCJA (${sourceLang}):\n${transcript}\n\nTŁUMACZENIE (${targetLang}):\n${translatedText}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transkrypcja-tlumaczenie-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Transkrypcja na Żywo i Automatyczne Tłumaczenia Akademickie
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Dyktuj wykłady, seminaria i wywiady na żywo, transkrybuj pliki audio za pomocą modelu Gemini Transcribe oraz tłumacz terminologię naukową na 6 języków.
        </p>
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
          {error}
        </div>
      )}

      {/* Controls Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value as 'pl-PL' | 'en-US' | 'de-DE')}
            aria-label="Język mowy"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="pl-PL">Mowa: Polski (PL)</option>
            <option value="en-US">Mowa: English (EN)</option>
            <option value="de-DE">Mowa: Deutsch (DE)</option>
          </select>

          <button
            type="button"
            onClick={toggleLiveSpeech}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              isListening
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-blue-700 text-white hover:bg-blue-800'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {isListening ? 'Zatrzymaj transkrypcję na żywo' : 'Transkrypcja na żywo (Mikrofon)'}
          </button>

          <button
            type="button"
            onClick={() => void toggleGeminiAudioRecording()}
            disabled={transcribingAudio}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              isRecordingFile
                ? 'bg-amber-600 text-white border-amber-600'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {transcribingAudio ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
            {isRecordingFile
              ? 'Zakończ i wyślij do Gemini AI'
              : transcribingAudio
                ? 'Transkrybowanie...'
                : 'Nagraj klip do Gemini AI'}
          </button>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            Wgraj audio (MP3/WAV)
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            aria-label="Język docelowy tłumaczenia"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="English">Tłumacz na: Angielski (EN)</option>
            <option value="Polish">Tłumacz na: Polski (PL)</option>
            <option value="German">Tłumacz na: Niemiecki (DE)</option>
            <option value="French">Tłumacz na: Francuski (FR)</option>
            <option value="Spanish">Tłumacz na: Hiszpański (ES)</option>
            <option value="Ukrainian">Tłumacz na: Ukraiński (UK)</option>
          </select>

          <button
            type="button"
            disabled={translating || !transcript.trim()}
            onClick={() => void handleTranslate()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 rounded-lg disabled:opacity-50 whitespace-nowrap"
          >
            {translating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Languages className="w-3.5 h-3.5" />}
            Przetłumacz
          </button>
        </div>
      </div>

      {/* Side-by-Side Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Tekst źródłowy / Transkrypcja na żywo
            </h2>
            <span className="text-xs font-mono text-slate-500">
              {transcript.split(/\s+/).filter(Boolean).length} słów
            </span>
          </div>
          <textarea
            rows={12}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Rozpocznij dyktowanie na żywo, wgraj nagranie wykładu lub wklej dowolny abstrakt do tłumaczenia..."
            className="w-full px-3.5 py-3 text-sm leading-relaxed rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Automatyczne tłumaczenie ({targetLang})
            </h2>
            <div className="flex items-center gap-3">
              {translatedText && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(translatedText);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Skopiowano' : 'Kopiuj'}
                  </button>
                  <button
                    type="button"
                    onClick={exportBilingual}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Eksport TXT
                  </button>
                </>
              )}
            </div>
          </div>
          <textarea
            rows={12}
            readOnly
            value={translatedText}
            placeholder="Tutaj pojawi się przetłumaczony tekst akademicki z zachowaniem terminologii..."
            className="w-full px-3.5 py-3 text-sm leading-relaxed rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          />
        </div>
      </div>
    </div>
  );
};
