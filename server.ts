import 'dotenv/config';
import http from 'http';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '16mb' }));

const apiKey = process.env.GEMINI_API_KEY || '';
const commonHeaders = { 'User-Agent': 'aistudio-build' };

// Default client for standard gemini-helium interactions & Maps Grounding
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { headers: commonHeaders },
});

// Live API (BidiGenerateContent) requires v1beta
const liveAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: { headers: commonHeaders },
});

// Audio transcription & TTS require v1beta
const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: { headers: commonHeaders },
});

interface ChatTurn {
  role: 'user' | 'bot';
  text: string;
}

interface AssistantRequestBody {
  message?: string;
  history?: ChatTurn[];
  preferredLanguage?: string;
  customLanguage?: string;
  ecoMode?: boolean;
}

interface AssistantPayload {
  reply: string;
  detectedLanguageCode: string;
  detectedLanguageName: string;
  isRtl: boolean;
  suggestedCategory?: string;
  ecoNote?: string;
  extracted?: {
    name?: string;
    location?: string;
    incidentType?: string;
    dateTime?: string;
    description?: string;
    sentiment?: string;
    urgency?: 'Low' | 'Medium' | 'High' | 'Critical';
  };
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description:
        'Helpful, empathetic assistant response written strictly in the requested or detected user language.',
    },
    detectedLanguageCode: {
      type: 'string',
      description: 'ISO 639-1 or BCP-47 code of the language used in the reply (e.g., en, te, hi, ar, es, zh).',
    },
    detectedLanguageName: {
      type: 'string',
      description: 'Human-readable English name of the language used in the reply.',
    },
    isRtl: {
      type: 'boolean',
      description: 'True if the reply language is written right-to-left (e.g., Arabic, Urdu, Hebrew, Persian).',
    },
    suggestedCategory: {
      type: 'string',
      description:
        'Suggested police complaint category if the user describes an incident (Theft, Harassment, Cybercrime, Assault, Missing Person, Environmental, Other), else empty string.',
    },
    ecoNote: {
      type: 'string',
      description:
        'Optional short tip (under 15 words) about paperless digital filing or energy/resource safety if directly helpful; otherwise empty string.',
    },
    extracted: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        location: { type: 'string' },
        incidentType: { type: 'string' },
        dateTime: { type: 'string' },
        description: {
          type: 'string',
          description: 'Concise incident summary translated into English for official FIR form auto-fill.',
        },
        sentiment: { type: 'string' },
        urgency: {
          type: 'string',
          enum: ['Low', 'Medium', 'High', 'Critical'],
        },
      },
    },
  },
  required: ['reply', 'detectedLanguageCode', 'detectedLanguageName', 'isRtl'],
};

const ALLOWED_PRESET_VOICES = new Set(['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir', 'Fola']);

function sanitizeString(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

function mapUpstreamError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = (err as { status?: number })?.status;
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || statusMatch === 403) {
    return {
      status: 403,
      message: 'Gemini API access was rejected. Please verify the API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || statusMatch === 429) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  if (raw.includes('NOT_FOUND') || statusMatch === 404) {
    return {
      status: 404,
      message: 'The configured AI model could not be found. Please check model settings.',
    };
  }
  return {
    status: 500,
    message: 'Unable to reach the AI service right now. Please try again.',
  };
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/assistant/chat', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  const body = (req.body || {}) as AssistantRequestBody;
  const message = sanitizeString(body.message, 4000);
  if (!message) {
    res.status(400).json({ error: 'Please enter a message.' });
    return;
  }

  const ecoMode = body.ecoMode !== false;
  const preferredLanguage = sanitizeString(body.preferredLanguage, 32) || 'auto';
  const customLanguage = sanitizeString(body.customLanguage, 64);
  const maxHistory = ecoMode ? 4 : 8;
  const history = Array.isArray(body.history)
    ? body.history
        .filter((t) => t && (t.role === 'user' || t.role === 'bot') && typeof t.text === 'string')
        .slice(-maxHistory)
        .map((t) => ({ role: t.role, text: sanitizeString(t.text, ecoMode ? 450 : 900) }))
    : [];

  const languageDirective =
    preferredLanguage === 'auto'
      ? 'Automatically detect the exact language (and script/dialect) of the user message and reply in that exact language. If the message mixes languages, mirror the user cleanly.'
      : preferredLanguage === 'custom' && customLanguage
      ? `Reply strictly in ${customLanguage}, regardless of input language, unless the user explicitly asks to switch.`
      : `Reply strictly in the language matching code "${preferredLanguage}" (unless the user explicitly asks to switch languages).`;

  const ecoDirective = ecoMode
    ? 'ECO MODE IS ON: Keep your reply concise (1 to 3 short sentences or tight bullet points) to minimize tokens, bandwidth, and energy while staying warm, clear, and complete.'
    : 'Provide clear, thorough guidance with simple step-by-step wording suitable for everyday and rural users.';

  const systemInstruction = [
    'You are Rakshak AI, a compassionate, plain-language multilingual assistant for a digital police complaint portal.',
    'You support ALL world languages, dialects, and scripts (including Indian regional languages, RTL languages like Arabic/Urdu/Hebrew/Persian, East/Southeast Asian, European, African, and Indigenous languages).',
    languageDirective,
    ecoDirective,
    'When the user describes an incident or wants to file a complaint: ask politely for missing details (Name, Location, Incident Type, Date/Time, Description), suggest the proper category, and fill `extracted` fields only with facts actually stated by the user (translate `extracted.description` into clear English for official processing). Never invent names, dates, or locations.',
    'If the user reports immediate life-threatening danger, clearly advise using the emergency SOS button or calling local emergency services first.',
    'You can also answer general questions about how to use the portal, digital paperless complaint filing, safety, and eco-friendly digital practices.',
    'Return valid JSON matching the requested schema.',
  ].join(' ');

  const conversationLines = history.map(
    (turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`
  );
  const promptInput = [
    conversationLines.length > 0 ? `Recent conversation:\n${conversationLines.join('\n')}` : '',
    `User message: ${message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const inputChars = systemInstruction.length + promptInput.length;

  try {
    let interaction;
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: promptInput,
          system_instruction: systemInstruction,
          store: false,
          generation_config: {
            thinking_level: ecoMode ? 'minimal' : 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: RESPONSE_SCHEMA,
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        if (attempt === 0 && (status === 500 || status === 503)) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        throw err;
      }
    }

    if (!interaction) {
      throw lastError || new Error('No response from AI model');
    }

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'The AI assistant returned an empty response. Please try again.' });
      return;
    }

    let parsed: AssistantPayload;
    try {
      parsed = JSON.parse(rawText) as AssistantPayload;
    } catch {
      parsed = {
        reply: rawText,
        detectedLanguageCode: preferredLanguage === 'auto' ? 'en' : preferredLanguage,
        detectedLanguageName: preferredLanguage === 'auto' ? 'Auto' : preferredLanguage,
        isRtl: false,
      };
    }

    const cleanedExtracted: Record<string, string> = {};
    if (parsed.extracted && typeof parsed.extracted === 'object') {
      const allowedKeys = ['name', 'location', 'incidentType', 'dateTime', 'description', 'sentiment', 'urgency'] as const;
      for (const key of allowedKeys) {
        const val = parsed.extracted[key];
        if (typeof val === 'string' && val.trim().length > 0) {
          cleanedExtracted[key] = val.trim();
        }
      }
    }

    const outputChars = rawText.length;
    const approxTokens = estimateTokens(promptInput) + estimateTokens(parsed.reply || rawText);
    const savedByCombining = Math.round(estimateTokens(systemInstruction) * 0.65);

    res.json({
      reply: parsed.reply,
      detectedLanguageCode: parsed.detectedLanguageCode || 'en',
      detectedLanguageName: parsed.detectedLanguageName || 'English',
      isRtl: Boolean(parsed.isRtl),
      suggestedCategory: parsed.suggestedCategory || undefined,
      ecoNote: parsed.ecoNote || undefined,
      extracted: cleanedExtracted,
      usage: {
        ecoMode,
        inputChars,
        outputChars,
        approxTokens,
        savedTokensEst: ecoMode ? savedByCombining + 140 : savedByCombining,
        historyTurnsSent: history.length,
      },
    });
  } catch (err) {
    const mapped = mapUpstreamError(err);
    console.error('Gemini assistant error:', err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Pre-recorded / uploaded audio transcription via gemini-3.5-transcribe (v1beta)
app.post('/api/audio/transcribe', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
  const mimeType = sanitizeString(req.body?.mimeType, 80) || 'audio/webm';
  const languageHint = sanitizeString(req.body?.languageHint, 64);

  if (!audioBase64 || audioBase64.length < 16) {
    res.status(400).json({ error: 'Please provide a valid audio recording or file.' });
    return;
  }
  if (!mimeType.startsWith('audio/') && mimeType !== 'application/octet-stream') {
    res.status(400).json({ error: 'Unsupported audio MIME type.' });
    return;
  }

  const instructionText =
    languageHint && languageHint !== 'auto'
      ? `Transcribe this audio accurately in its spoken language (hint: ${languageHint}). Return only the clean transcript text.`
      : 'Transcribe this audio accurately in its original spoken language. Return only the clean transcript text.';

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType === 'application/octet-stream' ? 'audio/mp3' : mimeType,
        },
        {
          type: 'text',
          text: instructionText,
        },
      ],
      store: false,
    });

    const transcript = (interaction.output_text || '').trim();
    if (!transcript) {
      res.status(502).json({ error: 'No speech was detected in the audio file.' });
      return;
    }

    res.json({ transcript });
  } catch (err) {
    const mapped = mapUpstreamError(err);
    console.error('Audio transcribe error:', err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Google Maps Grounding via gemini-helium (no JSON response_format, no google_search)
app.post('/api/maps/nearby', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  const query = sanitizeString(req.body?.query, 500);
  if (!query) {
    res.status(400).json({ error: 'Please describe what place or service you are looking for.' });
    return;
  }

  const lat = Number(req.body?.latitude);
  const lng = Number(req.body?.longitude);
  const hasCoords =
    Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  const language = sanitizeString(req.body?.language, 32);

  const mapsTool: { type: 'google_maps'; latitude?: number; longitude?: number } = hasCoords
    ? { type: 'google_maps', latitude: lat, longitude: lng }
    : { type: 'google_maps' };

  const languageNote =
    language && language !== 'auto' ? ` Respond in language code "${language}".` : '';
  const prompt = `${query}${languageNote} Provide concise, practical details (name, area/address, helpful notes) suitable for someone seeking civic or emergency assistance.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      tools: [mapsTool],
      store: false,
    });

    const placesByUrl = new Map<
      string,
      { name?: string; url: string; reviewSnippets?: string[] }
    >();

    const extractSnippetStrings = (raw: unknown): string[] | undefined => {
      if (!Array.isArray(raw)) return undefined;
      const list = raw
        .map((item) => {
          if (typeof item === 'string') return item;
          if (item && typeof item === 'object') {
            const obj = item as { text?: string; snippet?: string; content?: string };
            return obj.text || obj.snippet || obj.content || '';
          }
          return '';
        })
        .filter((s) => s.trim().length > 0)
        .slice(0, 2);
      return list.length > 0 ? list : undefined;
    };

    for (const step of (interaction.steps ?? []) as any[]) {
      if (step?.type === 'google_maps_result') {
        for (const resultItem of step.result ?? []) {
          for (const place of resultItem?.places ?? []) {
            if (place?.url && !placesByUrl.has(place.url)) {
              placesByUrl.set(place.url, {
                name: place.name || 'View on Google Maps',
                url: place.url,
                reviewSnippets: extractSnippetStrings(place.review_snippets),
              });
            }
          }
        }
      } else if (step?.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block?.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann?.type === 'place_citation' && ann?.url && !placesByUrl.has(ann.url)) {
                placesByUrl.set(ann.url, {
                  name: ann.name || 'View place',
                  url: ann.url,
                  reviewSnippets: extractSnippetStrings(ann.review_snippets),
                });
              } else if (ann?.type === 'url_citation' && ann?.url && !placesByUrl.has(ann.url)) {
                placesByUrl.set(ann.url, {
                  name: ann.title || 'Source link',
                  url: ann.url,
                });
              }
            }
          }
        }
      }
    }

    res.json({
      answer: (interaction.output_text || '').trim(),
      places: Array.from(placesByUrl.values()),
      usedCoordinates: hasCoords,
    });
  } catch (err) {
    const mapped = mapUpstreamError(err);
    console.error('Maps grounding error:', err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

function safeSendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function attachLiveWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (url.pathname !== '/api/live') {
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, url);
    });
  });

  wss.on('connection', async (clientWs: WebSocket, _req: http.IncomingMessage, url: URL) => {
    if (!process.env.GEMINI_API_KEY) {
      safeSendJson(clientWs, {
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      clientWs.close();
      return;
    }

    const mode = url.searchParams.get('mode') || 'voice';
    const lang = sanitizeString(url.searchParams.get('lang'), 32) || 'auto';
    const targetLang = sanitizeString(url.searchParams.get('targetLang'), 32) || 'en';
    const voice = sanitizeString(url.searchParams.get('voice'), 40);
    const ecoMode = url.searchParams.get('ecoMode') !== 'false';

    let session: any = null;
    let closed = false;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      try {
        session?.close?.();
      } catch {
        // Ignore close errors
      }
      session = null;
    };

    try {
      const callbacks = {
        onopen: () => {
          safeSendJson(clientWs, { status: 'connected', mode });
        },
        onmessage: (message: LiveServerMessage) => {
          const content = message.serverContent as any;
          if (!content) return;

          if (content.interimInputTranscription?.text) {
            safeSendJson(clientWs, {
              interimTranscript: content.interimInputTranscription.text,
            });
          }
          if (content.inputTranscription?.text) {
            safeSendJson(clientWs, {
              inputTranscript: content.inputTranscription.text,
            });
          }
          if (content.outputTranscription?.text) {
            safeSendJson(clientWs, {
              outputTranscript: content.outputTranscription.text,
            });
          }
          for (const part of content.modelTurn?.parts ?? []) {
            if (part?.inlineData?.data) {
              safeSendJson(clientWs, { audio: part.inlineData.data });
            }
          }
          if (content.interrupted) {
            safeSendJson(clientWs, { interrupted: true });
          }
          if (content.turnComplete) {
            safeSendJson(clientWs, { turnComplete: true });
          }
        },
        onerror: (err: unknown) => {
          console.error(`Live API (${mode}) error:`, err);
          const mapped = mapUpstreamError(err);
          safeSendJson(clientWs, { error: mapped.message });
        },
        onclose: () => {
          safeSendJson(clientWs, { status: 'closed' });
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
        },
      };

      let sessionPromise: Promise<any>;

      if (mode === 'translate') {
        const translateConfig: Record<string, any> = {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode: targetLang === 'auto' ? 'en' : targetLang,
            echoTargetLanguage: false,
          },
        };
        if (voice && voice !== 'mirror' && ALLOWED_PRESET_VOICES.has(voice)) {
          translateConfig.speechConfig = {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
          };
        }
        sessionPromise = liveAi.live.connect({
          model: 'gemini-4-live-translate',
          config: translateConfig,
          callbacks,
        });
      } else if (mode === 'transcribe') {
        sessionPromise = liveAi.live.connect({
          model: 'gemini-3.5-transcribe-live',
          config: {
            responseModalities: [Modality.TEXT],
            inputAudioTranscription: {
              languageCodes: lang && lang !== 'auto' ? [lang] : [],
            },
          },
          callbacks,
        });
      } else {
        const chosenVoice = ALLOWED_PRESET_VOICES.has(voice) ? voice : 'Zephyr';
        const langInstruction =
          lang && lang !== 'auto'
            ? `Respond in language code "${lang}" unless the user switches languages.`
            : 'Detect the user language automatically and reply in that exact language.';
        const ecoInstruction = ecoMode
          ? 'Keep spoken answers warm, concise, and direct (1-2 short sentences) to save user time and energy.'
          : 'Speak calmly, clearly, and thoroughly in everyday language suitable for all citizens.';
        const voiceConfig: Record<string, any> = {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: chosenVoice } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: `You are Rakshak AI, a helpful multilingual voice assistant for a digital police complaint portal. ${langInstruction} ${ecoInstruction} Help users describe incidents clearly (name, location, type, date/time) and remind them to use SOS or call 112 in immediate emergencies.`,
        };
        if (ecoMode) {
          voiceConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
        }
        sessionPromise = liveAi.live.connect({
          model: 'gemini-4-live',
          config: voiceConfig,
          callbacks,
        });
      }

      session = await sessionPromise;
      safeSendJson(clientWs, { status: 'ready', mode });

      clientWs.on('message', (rawData) => {
        if (closed || !session) return;
        try {
          const payload = JSON.parse(rawData.toString());
          if (payload.audio) {
            session.sendRealtimeInput({
              audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (payload.text && mode === 'voice') {
            session.sendRealtimeInput({ text: String(payload.text).slice(0, 2000) });
          } else if (payload.stop) {
            cleanup();
          }
        } catch (err) {
          console.error('Live WS message error:', err);
        }
      });

      clientWs.on('close', cleanup);
      clientWs.on('error', cleanup);
    } catch (err) {
      console.error(`Failed to start Live session (${mode}):`, err);
      const mapped = mapUpstreamError(err);
      safeSendJson(clientWs, { error: mapped.message });
      cleanup();
      clientWs.close();
    }
  });
}

async function startServer() {
  const server = http.createServer(app);
  attachLiveWebSocketServer(server);

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Rakshak AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
