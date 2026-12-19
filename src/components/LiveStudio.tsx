import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Languages,
  FileAudio,
  Upload,
  Save,
  Copy,
  Check,
  Download,
  ArrowRight,
  Loader2,
  Volume2,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { LANGUAGE_OPTIONS } from '../lib/languages';
import { buildLiveWsUrl, PcmAudioPlayer, startMicPcmStream } from '../lib/liveAudio';
import { saveRecord } from '../services/recordsService';
import { Complaint, Language } from '../types';
import { cn } from '../lib/utils';

type StudioTab = 'voice' | 'translate' | 'transcribe';

interface Props {
  language: Language;
  ecoMode: boolean;
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  onSendToFir?: (text: string) => void;
  onDataExtracted?: (data: Partial<Complaint>) => void;
}

const PRESET_VOICES = ['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir', 'Fola'];
const TARGET_LANGUAGES = LANGUAGE_OPTIONS.filter((l) => l.code !== 'auto');

export const LiveStudio: React.FC<Props> = ({
  language,
  ecoMode,
  isAuthenticated,
  onRequireSignIn,
  onSendToFir,
}) => {
  const [tab, setTab] = useState<StudioTab>('voice');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  // Settings
  const [voiceName, setVoiceName] = useState('Zephyr');
  const [translateVoice, setTranslateVoice] = useState('mirror');
  const [targetLang, setTargetLang] = useState(language && language !== 'auto' ? language : 'en');
  const [transcribeLang, setTranscribeLang] = useState(language || 'auto');

  // Transcripts
  const [inputLines, setInputLines] = useState<string[]>([]);
  const [outputLines, setOutputLines] = useState<string[]>([]);
  const [interimText, setInterimText] = useState('');
  const [fileTranscript, setFileTranscript] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  // Refs to avoid stale closures in audio/ws callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const stopMicRef = useRef<(() => void) | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopSession = useCallback(() => {
    stopMicRef.current?.();
    stopMicRef.current = null;

    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ stop: true }));
        }
        wsRef.current.close();
      } catch {
        // Ignore close errors
      }
      wsRef.current = null;
    }

    playerRef.current?.stopAll();
    setInterimText('');
    setStatus('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopSession();
      playerRef.current?.close();
    };
  }, [stopSession]);

  // Ensure any running live session closes cleanly when switching studio mode
  const handleSwitchTab = (next: StudioTab) => {
    if (status === 'live' || status === 'connecting') {
      stopSession();
    }
    setErrorMsg('');
    setTab(next);
  };

  const startLiveSession = async () => {
    setErrorMsg('');
    setStatus('connecting');

    if (tab !== 'transcribe') {
      if (!playerRef.current) {
        playerRef.current = new PcmAudioPlayer();
      }
    }

    const params: Record<string, string> = {
      mode: tab,
      ecoMode: String(ecoMode),
    };
    if (tab === 'voice') {
      params.lang = language || 'auto';
      params.voice = voiceName;
    } else if (tab === 'translate') {
      params.targetLang = targetLang;
      params.voice = translateVoice;
    } else {
      params.lang = transcribeLang;
    }

    const ws = new WebSocket(buildLiveWsUrl(params));
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.error) {
          setErrorMsg(msg.error);
          toast.error(msg.error);
          stopSession();
          setStatus('error');
          return;
        }
        if (msg.status === 'ready') {
          setStatus('live');
        }
        if (msg.audio && playerRef.current) {
          playerRef.current.enqueue(msg.audio);
        }
        if (msg.interrupted && playerRef.current) {
          playerRef.current.stopAll();
        }
        if (msg.interimTranscript) {
          setInterimText(msg.interimTranscript);
        }
        if (msg.inputTranscript) {
          setInterimText('');
          setInputLines((prev) => {
            const text = String(msg.inputTranscript).trim();
            if (!text) return prev;
            return [...prev, text];
          });
        }
        if (msg.outputTranscript) {
          setOutputLines((prev) => {
            const text = String(msg.outputTranscript).trim();
            if (!text) return prev;
            return [...prev, text];
          });
        }
        if (msg.status === 'closed') {
          stopSession();
        }
      } catch {
        // Ignore malformed payloads
      }
    };

    ws.onerror = () => {
      setErrorMsg('Connection to live audio service failed.');
      stopSession();
      setStatus('error');
    };

    ws.onclose = () => {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setInterimText('');
      setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
    };

    ws.onopen = async () => {
      try {
        const stopMic = await startMicPcmStream((base64Pcm) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ audio: base64Pcm }));
          }
        });
        stopMicRef.current = stopMic;
      } catch {
        setErrorMsg('Microphone permission is required for live audio.');
        toast.error('Please allow microphone access.');
        stopSession();
        setStatus('error');
      }
    };
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Please choose an audio file under 10 MB.');
      e.target.value = '';
      return;
    }

    setUploadingFile(true);
    setErrorMsg('');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Could not read audio file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/audio/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: file.type || 'audio/mp3',
          languageHint: transcribeLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Audio transcription failed.');
      }
      setFileTranscript(data.transcript || '');
      toast.success('Audio transcribed successfully.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Transcription failed.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const combinedInput = inputLines.join(' ').trim();
  const combinedOutput = outputLines.join(' ').trim();
  const activeTranscript =
    tab === 'transcribe'
      ? [combinedInput, fileTranscript].filter(Boolean).join('\n\n')
      : combinedInput;

  const handleSave = async () => {
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }
    if (!activeTranscript && !combinedOutput) {
      toast.error('Nothing to save yet.');
      return;
    }
    setSaving(true);
    try {
      await saveRecord({
        kind: tab === 'voice' ? 'voice' : tab === 'translate' ? 'translation' : 'transcription',
        title:
          tab === 'voice'
            ? 'Live voice session'
            : tab === 'translate'
            ? `Live translation → ${targetLang}`
            : 'Audio transcript',
        sourceLanguage: tab === 'transcribe' ? transcribeLang : language,
        targetLanguage: tab === 'translate' ? targetLang : undefined,
        sourceText: activeTranscript || '(no input speech captured)',
        outputText: tab === 'transcribe' ? '' : combinedOutput,
      });
      toast.success('Saved to your account history.');
    } catch {
      toast.error('Could not save record.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    const text = [
      activeTranscript ? `Input:\n${activeTranscript}` : '',
      combinedOutput ? `Output:\n${combinedOutput}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Could not copy text.');
    }
  };

  const handleDownload = () => {
    const text = [
      `Rakshak AI — ${tab === 'voice' ? 'Voice Conversation' : tab === 'translate' ? 'Live Translation' : 'Audio Transcription'}`,
      activeTranscript ? `\nSource:\n${activeTranscript}` : '',
      combinedOutput ? `\nOutput:\n${combinedOutput}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    if (!text.trim()) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rakshak-${tab}-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setInputLines([]);
    setOutputLines([]);
    setInterimText('');
    setFileTranscript('');
    setErrorMsg('');
  };

  return (
    <div className="space-y-6">
      {/* Header + Segmented Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Voice & Live Studio
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time speech conversations, live translation across 70+ languages, and audio transcription.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 self-start">
          <button
            type="button"
            onClick={() => handleSwitchTab('voice')}
            className={cn(
              'px-3.5 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0',
              tab === 'voice'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <Volume2 size={14} />
            <span>Voice Chat</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('translate')}
            className={cn(
              'px-3.5 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0',
              tab === 'translate'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <Languages size={14} />
            <span>Live Translate</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('transcribe')}
            className={cn(
              'px-3.5 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0',
              tab === 'transcribe'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <FileAudio size={14} />
            <span>Transcribe</span>
          </button>
        </div>
      </div>

      {/* Controls Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-wrap gap-3 flex-1">
            {tab === 'voice' && (
              <label className="block min-w-[180px]">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Assistant voice
                </span>
                <select
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  disabled={status === 'live'}
                  className="mt-1 block w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:opacity-50"
                >
                  {PRESET_VOICES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {tab === 'translate' && (
              <>
                <label className="block min-w-[190px]">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Translate spoken audio to
                  </span>
                  <select
                    value={targetLang}
                    onChange={(e) => setTargetLang(e.target.value)}
                    disabled={status === 'live'}
                    className="mt-1 block w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:opacity-50"
                  >
                    {TARGET_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label} ({l.nativeLabel})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-[180px]">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Output voice
                  </span>
                  <select
                    value={translateVoice}
                    onChange={(e) => setTranslateVoice(e.target.value)}
                    disabled={status === 'live'}
                    className="mt-1 block w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:opacity-50"
                  >
                    <option value="mirror">Mirror speaker voice</option>
                    {PRESET_VOICES.map((v) => (
                      <option key={v} value={v}>
                        Preset: {v}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {tab === 'transcribe' && (
              <label className="block min-w-[190px]">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Spoken language hint
                </span>
                <select
                  value={transcribeLang}
                  onChange={(e) => setTranscribeLang(e.target.value)}
                  disabled={status === 'live'}
                  className="mt-1 block w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:opacity-50"
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label} ({l.nativeLabel})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {tab === 'transcribe' && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingFile || status === 'live'}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-teal-600 text-sm font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {uploadingFile ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Upload size={16} />
                  )}
                  <span>{uploadingFile ? 'Transcribing...' : 'Upload Audio'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={status === 'live' || status === 'connecting' ? stopSession : startLiveSession}
              className={cn(
                'min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap',
                status === 'live' || status === 'connecting'
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white'
              )}
            >
              {status === 'connecting' ? (
                <Loader2 size={16} className="animate-spin" />
              ) : status === 'live' ? (
                <MicOff size={16} />
              ) : (
                <Mic size={16} />
              )}
              <span>
                {status === 'connecting'
                  ? 'Connecting...'
                  : status === 'live'
                  ? 'Stop Session'
                  : tab === 'voice'
                  ? 'Start Voice Chat'
                  : tab === 'translate'
                  ? 'Start Live Translation'
                  : 'Start Live Mic'}
              </span>
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {status === 'live'
            ? tab === 'translate'
              ? 'Listening continuously at 16kHz PCM and playing translated speech at 24kHz.'
              : tab === 'voice'
              ? 'Speak naturally. You can interrupt Rakshak AI at any time by speaking.'
              : 'Streaming live microphone audio to text with automatic language detection.'
            : tab === 'voice'
            ? 'Powered by Gemini Live real-time voice audio (16kHz mic input, 24kHz playback).'
            : tab === 'translate'
            ? 'Dedicated real-time speech-to-speech interpreter across 70+ languages with live transcripts.'
            : 'Use live microphone streaming or upload a pre-recorded audio clip (up to 10 MB).'}
        </p>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Transcript Output Area */}
        <div
          className={cn(
            'grid gap-4 pt-2 border-t border-slate-100 dark:border-slate-800',
            tab === 'transcribe' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
          )}
        >
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {tab === 'transcribe' ? 'Transcript' : 'Spoken input'}
            </h3>
            <div
              dir="auto"
              className="min-h-[160px] max-h-[300px] overflow-y-auto p-4 rounded-xl bg-[#f6f8f7] dark:bg-[#0c1210] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed"
            >
              {activeTranscript || interimText ? (
                <>
                  <span>{activeTranscript}</span>
                  {interimText && (
                    <span className="text-slate-400 dark:text-slate-500 italic">
                      {activeTranscript ? ' ' : ''}
                      {interimText}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-slate-400 dark:text-slate-500">
                  {tab === 'transcribe'
                    ? 'Start the live microphone or upload an audio file to see the transcript here.'
                    : 'Your spoken words will appear here in real time.'}
                </span>
              )}
            </div>
          </div>

          {tab !== 'transcribe' && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {tab === 'translate' ? `Translated output (${targetLang})` : 'Rakshak AI response'}
              </h3>
              <div
                dir="auto"
                className="min-h-[160px] max-h-[300px] overflow-y-auto p-4 rounded-xl bg-[#f6f8f7] dark:bg-[#0c1210] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed"
              >
                {combinedOutput || (
                  <span className="text-slate-400 dark:text-slate-500">
                    {tab === 'translate'
                      ? 'Translated speech and captions will stream here.'
                      : 'Rakshak AI spoken replies and captions will appear here.'}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Utility Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || (!activeTranscript && !combinedOutput)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              <span>{isAuthenticated ? 'Save to account' : 'Sign in to save'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!activeTranscript && !combinedOutput}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!activeTranscript && !combinedOutput}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <Download size={13} />
              <span>Save .txt</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={!activeTranscript && !combinedOutput && !errorMsg}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600 inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <Trash2 size={13} />
              <span>Clear</span>
            </button>
          </div>

          {onSendToFir && (activeTranscript || combinedOutput) && (
            <button
              type="button"
              onClick={() => onSendToFir(tab === 'translate' && combinedOutput ? combinedOutput : activeTranscript)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-950 transition-colors"
            >
              <span>Use in FIR Draft</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
