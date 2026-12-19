import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Globe, Search, Check, ChevronDown, X } from 'lucide-react';
import { LANGUAGE_OPTIONS, QUICK_LANGUAGES, getLanguageOption } from '../lib/languages';
import { cn } from '../lib/utils';

interface Props {
  current: string;
  customLanguage?: string;
  onSelect: (lang: string, customName?: string) => void;
  compact?: boolean;
}

export const LanguageSelector: React.FC<Props> = ({
  current,
  customLanguage,
  onSelect,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [customDraft, setCustomDraft] = useState(customLanguage || '');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const currentDisplay = useMemo(() => {
    if (current === 'custom' && customLanguage) return customLanguage;
    const found = getLanguageOption(current);
    if (!found) return current;
    return found.code === 'auto' ? 'All languages' : found.nativeLabel;
  }, [current, customLanguage]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGE_OPTIONS;
    return LANGUAGE_OPTIONS.filter(
      (l) =>
        l.label.toLowerCase().includes(q) ||
        l.nativeLabel.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [query]);

  const handleApplyCustom = () => {
    const trimmed = (customDraft || query).trim();
    if (!trimmed) return;
    onSelect('custom', trimmed);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-1.5">
      {!compact && (
        <div className="hidden sm:flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
          {QUICK_LANGUAGES.map((code) => {
            const opt = getLanguageOption(code);
            if (!opt) return null;
            const isActive = current === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => onSelect(code)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px]',
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                {code === 'auto' ? 'Auto' : opt.nativeLabel}
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-teal-600 dark:hover:border-teal-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600',
          compact ? 'px-2.5 py-1.5 text-xs min-h-[36px]' : 'px-3 py-2 text-xs font-medium min-h-[40px]'
        )}
      >
        <Globe size={15} className="text-teal-700 dark:text-teal-400 shrink-0" />
        <span className="max-w-[120px] truncate">{currentDisplay}</span>
        <ChevronDown size={14} className={cn('text-slate-400 transition-transform shrink-0', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose language"
          className="absolute right-0 top-full mt-2 w-[300px] sm:w-[320px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden"
        >
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <Search size={15} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or type any language..."
              autoFocus
              className="flex-1 text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5" role="listbox">
            {filtered.map((lang) => {
              const selected = current === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onSelect(lang.code);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-3 py-2 text-left rounded-lg text-sm transition-colors',
                    selected
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 font-medium'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  )}
                >
                  <span className="flex flex-col min-w-0">
                    <span className="truncate">{lang.nativeLabel}</span>
                    {lang.nativeLabel !== lang.label && (
                      <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {lang.label}
                      </span>
                    )}
                  </span>
                  {selected && <Check size={15} className="text-teal-700 dark:text-teal-400 shrink-0" />}
                </button>
              );
            })}

            {filtered.length === 0 && (
              <div className="p-3 text-center space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No preset match for "{query}". You can still use it with Rakshak AI.
                </p>
                <button
                  type="button"
                  onClick={handleApplyCustom}
                  className="w-full py-2 px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
                >
                  Use "{query}"
                </button>
              </div>
            )}
          </div>

          <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleApplyCustom()}
                placeholder="Any other language (e.g. Bhojpuri)"
                className="flex-1 min-w-0 text-xs px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="button"
                onClick={handleApplyCustom}
                disabled={!customDraft.trim()}
                className="px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                Set
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
