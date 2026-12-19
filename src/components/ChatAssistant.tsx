import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Loader2,
  Leaf,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Download,
  RotateCcw,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';
import { geminiService } from '../services/geminiService';
import { ChatMessage, Complaint, Language } from '../types';
import { getGreeting, isRtlLanguage } from '../lib/languages';
import { VoiceInput } from './VoiceInput';
import { LanguageSelector } from './LanguageSelector';
import { cn } from '../lib/utils';

interface Props {
  language: Language;
  customLanguage?: string;
  onLanguageChange: (lang: string, customName?: string) => void;
  ecoMode: boolean;
  onEcoModeChange: (enabled: boolean) => void;
  onDataExtracted?: (data: Partial<Complaint>) => void;
  onOpenForm?: () => void;
  extractedFieldCount?: number;
  compact?: boolean;
  onClose?: () => void;
}

const STARTER_PROMPTS: Array<{ label: string; prompt: string }> = [
  { label: 'Report a theft', prompt: 'I want to report a theft that happened near the market.' },
  { label: 'Online fraud help', prompt: 'Someone scammed me online and took money from my bank account.' },
  { label: 'Ask in any language', prompt: 'Can you help me file a complaint in my own language?' },
];

export const ChatAssistant: React.FC<Props> = ({
  language,
  customLanguage,
  onLanguageChange,
  ecoMode,
  onEcoModeChange,
  onDataExtracted,
  onOpenForm,
  extractedFieldCount = 0,
  compact = false,
  onClose,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const greet = getGreeting(language, customLanguage);
    return [
      {
        id: 'welcome',
        role: 'bot',
        text: greet.text,
        languageCode: language === 'auto' ? 'en' : language,
        isRtl: greet.isRtl,
      },
    ];
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [sessionStats, setSessionStats] = useState({ tokens: 0, savedEst: 0, turns: 0 });
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: ecoMode ? 'auto' : 'smooth',
    });
  }, [messages, isLoading, ecoMode]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Update welcome greeting if user switches language before sending any messages
  useEffect(() => {
    if (messages.length === 1 && messages[0].id === 'welcome') {
      const greet = getGreeting(language, customLanguage);
      setMessages([
        {
          id: 'welcome',
          role: 'bot',
          text: greet.text,
          languageCode: language === 'auto' ? 'en' : language,
          isRtl: greet.isRtl,
        },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, customLanguage]);

  const handleSend = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      isRtl: isRtlLanguage(language),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLastFailedText(null);
    setIsLoading(true);

    try {
      const result = await geminiService.sendMessage({
        message: text,
        history: messages,
        preferredLanguage: language,
        customLanguage,
        ecoMode,
      });

      const botMsg: ChatMessage = {
        id: `b-${Date.now()}`,
        role: 'bot',
        text: result.reply,
        languageCode: result.detectedLanguageCode,
        languageName: result.detectedLanguageName,
        isRtl: result.isRtl || isRtlLanguage(result.detectedLanguageCode),
        suggestedCategory: result.suggestedCategory,
        ecoNote: result.ecoNote,
        approxTokens: result.usage?.approxTokens,
      };

      setMessages((prev) => [...prev, botMsg]);

      if (result.usage) {
        setSessionStats((prev) => ({
          tokens: prev.tokens + result.usage.approxTokens,
          savedEst: prev.savedEst + result.usage.savedTokensEst,
          turns: prev.turns + 1,
        }));
      }

      if (result.extracted && Object.keys(result.extracted).length > 0 && onDataExtracted) {
        onDataExtracted(result.extracted);
      }
    } catch (err) {
      const errMessage =
        err instanceof Error ? err.message : 'Unable to reach Rakshak AI right now.';
      setLastFailedText(text);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'bot',
          text: errMessage,
          error: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast.error('Could not copy text.');
    }
  };

  const handleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      toast.error('Text-to-speech is not supported in this browser.');
      return;
    }

    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(msg.text.replace(/[*_`#]/g, ''));
    if (msg.languageCode && msg.languageCode !== 'auto') {
      utterance.lang = msg.languageCode;
    }
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleDownloadTranscript = () => {
    const content = messages
      .filter((m) => !m.error)
      .map((m) => `${m.role === 'user' ? 'You' : 'Rakshak AI'}: ${m.text}`)
      .join('\n\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rakshak-ai-chat-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Paperless transcript downloaded.');
  };

  const handleReset = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setLastFailedText(null);
    setSessionStats({ tokens: 0, savedEst: 0, turns: 0 });
    const greet = getGreeting(language, customLanguage);
    setMessages([
      {
        id: 'welcome',
        role: 'bot',
        text: greet.text,
        languageCode: language === 'auto' ? 'en' : language,
        isRtl: greet.isRtl,
      },
    ]);
  };

  return (
    <div
      className={cn(
        'flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden',
        compact ? 'h-full rounded-none sm:rounded-2xl border-0 sm:border' : 'h-[min(640px,calc(100vh-220px))] min-h-[460px]'
      )}
    >
      {/* Assistant Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
            Rakshak AI Assistant
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            All languages supported · {ecoMode ? 'Eco low-carbon mode' : 'Detailed mode'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onEcoModeChange(!ecoMode)}
            aria-pressed={ecoMode}
            title={
              ecoMode
                ? 'Eco mode active: concise replies, shorter history, minimal thinking depth to save energy'
                : 'Switch to Eco mode to lower token and energy usage'
            }
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600',
              ecoMode
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            )}
          >
            <Leaf size={14} />
            <span>Eco</span>
          </button>

          <LanguageSelector
            current={language}
            customLanguage={customLanguage}
            onSelect={onLanguageChange}
            compact
          />

          <button
            type="button"
            onClick={handleReset}
            title="Clear chat"
            aria-label="Clear chat"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            <Trash2 size={15} />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px]"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#f6f8f7] dark:bg-[#0c1210]"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={cn('flex flex-col', m.role === 'user' ? 'items-end' : 'items-start')}
          >
            <div
              dir="auto"
              className={cn(
                'max-w-[88%] sm:max-w-[80%] px-4 py-3 rounded-2xl',
                m.role === 'user'
                  ? 'bg-teal-700 dark:bg-teal-600 text-white rounded-br-sm'
                  : m.error
                  ? 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-900 rounded-bl-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-bl-sm'
              )}
            >
              <div className={cn('prose-compact', m.isRtl && 'text-right')}>
                <ReactMarkdown>{m.text}</ReactMarkdown>
              </div>

              {m.ecoNote && (
                <p className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-emerald-700 dark:text-emerald-300">
                  {m.ecoNote}
                </p>
              )}

              {m.error && lastFailedText && (
                <button
                  type="button"
                  onClick={() => handleSend(lastFailedText)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium underline hover:opacity-80"
                >
                  <RotateCcw size={13} />
                  Retry message
                </button>
              )}
            </div>

            {/* Quiet unboxed metadata + lightweight local actions */}
            {m.role === 'bot' && !m.error && (
              <div className="mt-1.5 px-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                {m.languageName && <span>{m.languageName}</span>}
                {m.suggestedCategory && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Category: {m.suggestedCategory}</span>
                  </>
                )}
                {m.approxTokens ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">~{m.approxTokens} tokens</span>
                  </>
                ) : null}

                <div className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(m.id, m.text)}
                    aria-label="Copy reply"
                    title="Copy reply"
                    className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                  >
                    {copiedId === m.id ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSpeak(m)}
                    aria-label={speakingId === m.id ? 'Stop reading aloud' : 'Read reply aloud'}
                    title="Read aloud (device voice, zero cloud energy)"
                    className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                  >
                    {speakingId === m.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {messages.length === 1 && !isLoading && (
          <div className="pt-2 flex flex-wrap gap-2">
            {STARTER_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleSend(item.prompt)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-teal-600 dark:hover:border-teal-500 hover:text-teal-800 dark:hover:text-teal-200 transition-colors min-h-[38px]"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-2">
            <Loader2 className="animate-spin text-teal-700 dark:text-teal-400" size={16} />
            <span>Thinking{ecoMode ? ' efficiently' : ''}...</span>
          </div>
        )}
      </div>

      {/* Extracted Form Link & Eco Summary Strip */}
      {(extractedFieldCount > 0 || sessionStats.turns > 0) && (
        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2 tabular-nums">
            {sessionStats.turns > 0 && (
              <span>
                {sessionStats.tokens} est. tokens used · ~{sessionStats.savedEst} est. saved
              </span>
            )}
            {sessionStats.turns > 0 && extractedFieldCount > 0 && <span aria-hidden="true">·</span>}
            {extractedFieldCount > 0 && (
              <span className="text-teal-700 dark:text-teal-300 font-medium">
                {extractedFieldCount} form field{extractedFieldCount === 1 ? '' : 's'} ready
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {sessionStats.turns > 0 && (
              <button
                type="button"
                onClick={handleDownloadTranscript}
                className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 whitespace-nowrap"
              >
                <Download size={13} />
                Save text
              </button>
            )}
            {extractedFieldCount > 0 && onOpenForm && (
              <button
                type="button"
                onClick={onOpenForm}
                className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300 hover:underline whitespace-nowrap"
              >
                Review FIR
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(input);
        }}
        className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
      >
        <VoiceInput language={language} onTranscript={handleSend} disabled={isLoading} />
        <input
          type="text"
          dir="auto"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type or speak in any language..."
          className="flex-1 min-w-0 min-h-[44px] bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 rounded-xl px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          aria-label="Send message"
          className="min-h-[44px] min-w-[44px] bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
};
