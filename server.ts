import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { workspaceRouter } from './server/workspace/router.ts';
import { createTokenVerifier, requireUser } from './serverAuth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

// Shared standard Gemini client (Interactions API)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta Gemini Audio client for gemini-3.8-flash-tts & gemini-3.5-transcribe
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function sanitizeText(value: unknown, maxLen = 6000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

/** The prompts ask for Polish; people who use the English interface get English. */
function answerIn(req: express.Request, instruction: string): string {
  if (req.body?.uiLanguage !== 'en') return instruction;
  return `${instruction}\n\nThe user works in English. Write the whole answer, including headings and explanations, in English, even where the instructions above or below ask for Polish.`;
}

function handleAiError(res: express.Response, err: unknown, fallbackLabel: string) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[AI Route Error] ${fallbackLabel}:`, message);
  const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
    ? 429
    : message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY')
      ? 403
      : 500;
  // The full message stays in the server log; it can name keys and projects.
  const reason =
    status === 429
      ? 'wyczerpano limit zapytań, spróbuj później'
      : status === 403
        ? 'serwer nie ma dostępu do modelu, sprawdź GEMINI_API_KEY'
        : 'spróbuj ponownie za chwilę';
  res.status(status).json({ error: `Błąd usługi AI (${fallbackLabel}): ${reason}.` });
}

async function createServer() {
  const app = express();
  // Check the login before reading the body, so strangers cannot send big uploads.
  const verifyToken = createTokenVerifier(firebaseConfig.projectId);
  app.use('/api/ai', requireUser(verifyToken));
  // Publication Workspace has its own limits; one agent run makes many small calls.
  app.use('/api/workspace', requireUser(verifyToken, 60), workspaceRouter);
  // Room for the 14 MB of base64 audio that the transcription route accepts.
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // 1. Automatic Deanery Activity Report
  app.post('/api/ai/deanery-report', async (req, res) => {
    try {
      const circleName = sanitizeText(req.body?.circleName, 160);
      const academicYear = sanitizeText(req.body?.academicYear, 30) || '2025/2026';
      const faculty = sanitizeText(req.body?.faculty, 140);
      const metrics = sanitizeText(req.body?.metricsSummary, 3000);
      const highlights = sanitizeText(req.body?.highlights, 2000);

      if (!circleName) {
        return res.status(400).json({ error: 'Wymagana nazwa koła naukowego lub jednostki.' });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          answerIn(req, 'Jesteś doświadczonym koordynatorem ds. nauki w polskim dziekanacie uczelni wyższej. Piszesz oficjalne, zwięzłe, merytoryczne sprawozdania z działalności kół naukowych po polsku w przejrzystej strukturze sekcji (bez zbędnych wstępów i bez komentarzy metatekstowych).'),
        input: `Przygotuj oficjalny raport roczny dla Dziekanatu za rok akademicki ${academicYear}.\nJednostka / Koło: ${circleName}\nWydział: ${faculty || 'Wydział Nauk Technicznych i Ścisłych'}\nDane liczbowe i budżetowe:\n${metrics}\nKluczowe osiągnięcia:\n${highlights || 'Realizacja projektów badawczych, udział w konferencjach i nabór nowych członków.'}\n\nUwzględnij sekcje: 1. Podsumowanie zarządcze, 2. Realizacja projektów i grantów, 3. Rozliczenie budżetu i gospodarność, 4. Aktywność publikacyjna i konferencyjna, 5. Rekomendacje na kolejny semestr.`,
        store: false,
      });

      res.json({ reportText: interaction.output_text ?? '' });
    } catch (err) {
      handleAiError(res, err, 'Raport dziekanatu');
    }
  });

  // 2. Grant Matcher & Proposal Reviewer (Poland + EU)
  app.post('/api/ai/grant-advisor', async (req, res) => {
    try {
      const mode = sanitizeText(req.body?.mode, 30) || 'match';
      const topic = sanitizeText(req.body?.topic, 2500);
      const applicantRole = sanitizeText(req.body?.applicantRole, 80) || 'student / młody naukowiec';
      const budgetNeed = sanitizeText(req.body?.budgetNeed, 60) || 'do 100 000 PLN';

      if (!topic) {
        return res.status(400).json({ error: 'Opisz temat badania lub wklej fragment wniosku grantowego.' });
      }

      const prompt =
        mode === 'review'
          ? `Oceń poniższy szkic wniosku grantowego pod kątem kryteriów NCN / NCBR / Horyzont Europa (innowacyjność, metodologia, wykonalność, budżet, wpływ). Podaj konkretne 5 zaleceń redakcyjnych po polsku.\n\nRola wnioskodawcy: ${applicantRole}\nSzkic wniosku:\n${topic}`
          : `Dobierz najlepsze polskie i zagraniczne programy grantowe (NCN PRELUDIUM/OPUS/SONATA, NCBR LIDER, MNiSW SKN Tworzą Innowacje / Perły Nauki, NAWA, FNP, Horyzont Europa ERC/MSCA, Erasmus+, COST) dla poniższego pomysłu badawczego. Dla każdego z 4 rekomendowanych programów podaj: nazwę, instytucję, typowe finansowanie i konkretny powód dopasowania.\n\nRola: ${applicantRole}\nSzacowany budżet: ${budgetNeed}\nTemat badawczy:\n${topic}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          answerIn(req, 'Jesteś ekspertem ds. pozyskiwania grantów naukowych w Polsce i Unii Europejskiej. Odpowiadasz konkretnie, rzeczowo, wyłącznie po polsku.'),
        input: prompt,
        store: false,
      });

      res.json({ advice: interaction.output_text ?? '' });
    } catch (err) {
      handleAiError(res, err, 'Doradca grantowy');
    }
  });

  // 3. AI Scientific Podcast Script Generator
  app.post('/api/ai/podcast-script', async (req, res) => {
    try {
      const articleTitle = sanitizeText(req.body?.articleTitle, 240);
      const articleContent = sanitizeText(req.body?.articleContent, 5000);
      const hostName = sanitizeText(req.body?.hostName, 80) || 'Marta';
      const guestName = sanitizeText(req.body?.guestName, 80) || 'Dr Marek';
      const language = sanitizeText(req.body?.language, 10) || 'pl';

      if (!articleTitle && !articleContent) {
        return res.status(400).json({ error: 'Podaj tytuł lub treść artykułu naukowego.' });
      }

      const langLabel = language === 'en' ? 'po angielsku (English)' : 'po polsku';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Tworzysz naturalne, merytoryczne scenariusze podcastów naukowych dla dwóch rozmówców. Zwracaj WYŁĄCZNIE poprawny JSON zgodny ze schematem.',
        input: `Na podstawie artykułu naukowego stwórz angażujący dialog podcastowy (6–8 krótkich, dynamicznych kwestii na zmianę między prowadzącą a gościem) ${langLabel}. Każda kwestia max 2–3 zdania, brzmiąca naturalnie do przeczytania na głos.\n\nProwadzący: ${hostName}\nGość: ${guestName}\nTytuł artykułu: ${articleTitle}\nTreść / abstrakt:\n${articleContent}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              episodeTitle: { type: 'string' },
              summary: { type: 'string' },
              turns: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    speaker: { type: 'string' },
                    role: { type: 'string' },
                    line: { type: 'string' },
                  },
                  required: ['speaker', 'role', 'line'],
                },
              },
            },
            required: ['episodeTitle', 'summary', 'turns'],
          },
        },
        store: false,
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      handleAiError(res, err, 'Generator scenariusza podcastu');
    }
  });

  // 4. AI Dual-Speaker Podcast Audio Generation (gemini-3.8-flash-tts)
  app.post('/api/ai/podcast-audio', async (req, res) => {
    try {
      const rawTurns = Array.isArray(req.body?.turns) ? req.body.turns.slice(0, 10) : [];
      if (rawTurns.length === 0) {
        return res.status(400).json({ error: 'Brak kwestii dialogowych do wygenerowania nagrania audio.' });
      }

      const normalizedTurns: Array<{ speaker: string; line: string }> = rawTurns
        .map((t: { speaker?: unknown; line?: unknown }, idx: number) => ({
          speaker: sanitizeText(t.speaker, 40) || (idx % 2 === 0 ? 'Host' : 'Guest'),
          line: sanitizeText(t.line, 450),
        }))
        .filter((t: { speaker: string; line: string }) => t.line.length > 0);

      if (normalizedTurns.length === 0) {
        return res.status(400).json({ error: 'Kwestie dialogowe są puste.' });
      }

      const uniqueSpeakers: string[] = Array.from(
        new Set<string>(normalizedTurns.map((t) => t.speaker))
      ).slice(0, 2);
      const speaker1: string = uniqueSpeakers[0] || 'Host';
      const speaker2: string = uniqueSpeakers[1] || 'Guest';

      const inputBlocks = normalizedTurns.map((t) => ({
        type: 'text' as const,
        text: `${t.speaker}: ${t.line}`,
        annotations: [
          {
            type: 'speech_metadata' as const,
            speaker: t.speaker,
            style: t.speaker === speaker1
              ? 'Warm, articulate academic podcast host, clear broadcast voice'
              : 'Thoughtful university researcher and guest expert, natural conversational tone',
          },
        ],
      }));

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: inputBlocks,
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: speaker1, voice: 'Kore' },
              { speaker: speaker2, voice: 'Puck' },
            ],
          },
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ error: 'Model TTS nie zwrócił strumienia audio.' });
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err) {
      handleAiError(res, err, 'Synteza audio podcastu');
    }
  });

  // 5. Presentation Slide Deck Generator
  app.post('/api/ai/presentation-deck', async (req, res) => {
    try {
      const topic = sanitizeText(req.body?.topic, 300);
      const audience = sanitizeText(req.body?.audience, 120) || 'Komisja naukowa / konferencja';
      const keyFindings = sanitizeText(req.body?.keyFindings, 2500);

      if (!topic) {
        return res.status(400).json({ error: 'Podaj temat prezentacji badawczej.' });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          answerIn(req, 'Jesteś trenerem wystąpień naukowych i konferencyjnych. Tworzysz klarowne, strukturalne prezentacje badawcze po polsku. Zwróć wyłącznie JSON.'),
        input: `Zaprojektuj 6-slajdową prezentację naukową.\nTemat: ${topic}\nOdbiorcy: ${audience}\nKluczowe wyniki / tezy:\n${keyFindings || 'Przedstaw problem badawczy, metodologię, wstępne wyniki i wnioski.'}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              deckTitle: { type: 'string' },
              slides: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    slideNumber: { type: 'integer' },
                    title: { type: 'string' },
                    bullets: { type: 'array', items: { type: 'string' } },
                    speakerNotes: { type: 'string' },
                    estimatedSeconds: { type: 'integer' },
                  },
                  required: ['slideNumber', 'title', 'bullets', 'speakerNotes', 'estimatedSeconds'],
                },
              },
              defenseQuestions: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['deckTitle', 'slides', 'defenseQuestions'],
          },
        },
        store: false,
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      handleAiError(res, err, 'Generator prezentacji');
    }
  });

  // 6. Presentation Pitch Coach
  app.post('/api/ai/presentation-coach', async (req, res) => {
    try {
      const speechText = sanitizeText(req.body?.speechText, 4000);
      const durationSeconds = Number(req.body?.durationSeconds) || 60;
      const audience = sanitizeText(req.body?.audience, 120) || 'Konferencja naukowa';

      if (!speechText) {
        return res.status(400).json({ error: 'Wpisz lub nagraj fragment swojego wystąpienia.' });
      }

      const words = speechText.split(/\s+/).filter(Boolean).length;
      const wpm = Math.round((words / Math.max(durationSeconds, 10)) * 60);

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          answerIn(req, 'Jesteś coachem akademickich wystąpień publicznych. Oceniasz jasność wywodu, tempo mówienia, retorykę i przygotowanie do pytań recenzentów. Odpowiadasz zwięźle i konkretnie po polsku.'),
        input: `Przeanalizuj próbę prezentacji naukowej.\nOdbiorcy: ${audience}\nCzas: ${durationSeconds} s, Liczba słów: ${words}, Tempo: ${wpm} słów/min.\nTekst wystąpienia:\n${speechText}\n\nPodaj: 1. Ocenę tempa i klarowności, 2. Mocne strony, 3. Trzy konkretne poprawki zdań, 4. Dwa trudne pytania, jakie może zadać komisja.`,
        store: false,
      });

      res.json({
        wpm,
        words,
        feedback: interaction.output_text ?? '',
      });
    } catch (err) {
      handleAiError(res, err, 'Trener wystąpień');
    }
  });

  // 7. Audio Transcription (gemini-3.5-transcribe)
  app.post('/api/ai/transcribe', async (req, res) => {
    try {
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const mimeType = sanitizeText(req.body?.mimeType, 40) || 'audio/webm';
      const languageHint = sanitizeText(req.body?.languageHint, 40) || 'polski lub angielski';

      if (!audioBase64 || audioBase64.length > 14_000_000) {
        return res.status(400).json({ error: 'Brak pliku audio lub plik przekracza dopuszczalny rozmiar.' });
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: `Dokonaj dokładnej, wiernej transkrypcji tego nagrania akademickiego (język: ${languageHint}). Zachowaj interpunkcję i terminologię naukową.`,
          },
        ],
        store: false,
      });

      res.json({ transcript: interaction.output_text ?? '' });
    } catch (err) {
      handleAiError(res, err, 'Transkrypcja audio');
    }
  });

  // 8. Automatic Academic Translation
  app.post('/api/ai/translate', async (req, res) => {
    try {
      const text = sanitizeText(req.body?.text, 5000);
      const targetLang = sanitizeText(req.body?.targetLang, 40) || 'English';

      if (!text) {
        return res.status(400).json({ error: 'Wprowadź tekst do przetłumaczenia.' });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Jesteś tłumaczem tekstów naukowych i grantowych. Zwracaj wyłącznie naturalne, precyzyjne tłumaczenie z zachowaniem akademickiej terminologii, bez komentarzy dodatkowych.',
        input: `Przetłumacz poniższy tekst akademicki na język: ${targetLang}.\n\n${text}`,
        store: false,
      });

      res.json({ translatedText: interaction.output_text ?? '' });
    } catch (err) {
      handleAiError(res, err, 'Tłumacz akademicki');
    }
  });

  // 9. Foreign Language Academic Tutor
  app.post('/api/ai/language-tutor', async (req, res) => {
    try {
      const targetLanguage = sanitizeText(req.body?.targetLanguage, 40) || 'English (Academic C1)';
      const taskType = sanitizeText(req.body?.taskType, 40) || 'proofread';
      const userText = sanitizeText(req.body?.userText, 2500);

      if (!userText) {
        return res.status(400).json({ error: 'Wpisz zdanie, abstrakt lub pytanie językowe.' });
      }

      const prompt =
        taskType === 'vocab'
          ? `Przygotuj 6 kluczowych akademickich kolokacji i zwrotów grantowych w języku ${targetLanguage} dla dziedziny: "${userText}". Podaj zwrot, polskie tłumaczenie i 1 przykład użycia w abstrakcie naukowym.`
          : `Popraw i podnieś rejestr akademicki poniższego tekstu w języku ${targetLanguage}. Zwróć poprawioną wersję oraz 3 zwięzłe wyjaśnienia gramatyczno-stylistyczne po polsku.\n\nTekst:\n${userText}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Jesteś lektorem akademickich języków obcych specjalizującym się w publikacjach naukowych i wnioskach grantowych.' +
          (req.body?.uiLanguage === 'en' ? ' Write translations and explanations in English instead of Polish.' : ''),
        input: prompt,
        store: false,
      });

      res.json({ response: interaction.output_text ?? '' });
    } catch (err) {
      handleAiError(res, err, 'Lektor językowy AI');
    }
  });

  // 10. AI Content Recommendation Engine
  app.post('/api/ai/recommendations', async (req, res) => {
    try {
      const faculty = sanitizeText(req.body?.faculty, 140) || 'Informatyka i Robotyka';
      const role = sanitizeText(req.body?.role, 60) || 'researcher';
      const interests = sanitizeText(req.body?.interests, 600) || 'granty NCN, AI w badaniach, publikacje open access';

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          answerIn(req, 'Tworzysz spersonalizowane rekomendacje naukowe dla użytkowników polskiej platformy uczelnianej. Zwróć wyłącznie poprawny JSON.'),
        input: `Wygeneruj 4 spersonalizowane rekomendacje treści akademickich (grant, podcast, szkolenie/baza wiedzy, publikacja/konferencja) dla użytkownika:\nWydział: ${faculty}\nRola: ${role}\nZainteresowania i bieżące projekty: ${interests}.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: { type: 'string' },
                    title: { type: 'string' },
                    rationale: { type: 'string' },
                    actionModule: { type: 'string' },
                  },
                  required: ['type', 'title', 'rationale', 'actionModule'],
                },
              },
            },
            required: ['items'],
          },
        },
        store: false,
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{"items":[]}');
      res.json(parsed);
    } catch (err) {
      handleAiError(res, err, 'Rekomendacje treści AI');
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Nie ma takiego adresu API.' });
  });
  app.use('/api', (err: { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err.status ?? 500;
    res.status(status).json({
      error: status === 413 ? 'Plik jest zbyt duży (limit ok. 10 MB).' : 'Nieprawidłowe zapytanie.',
    });
  });

  // Vite middleware in dev / static files in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AkademiaOS server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start AkademiaOS server:', err);
  process.exit(1);
});
