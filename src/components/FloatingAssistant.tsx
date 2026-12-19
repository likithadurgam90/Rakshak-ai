import React from 'react';
import { MessageSquare, X } from 'lucide-react';
import { ChatAssistant } from './ChatAssistant';
import { Complaint, Language } from '../types';

interface Props {
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  language: Language;
  customLanguage?: string;
  onLanguageChange: (lang: string, customName?: string) => void;
  ecoMode: boolean;
  onEcoModeChange: (enabled: boolean) => void;
  onDataExtracted?: (data: Partial<Complaint>) => void;
  onOpenForm?: () => void;
  extractedFieldCount?: number;
}

export const FloatingAssistant: React.FC<Props> = ({
  isOpen,
  onToggle,
  language,
  customLanguage,
  onLanguageChange,
  ecoMode,
  onEcoModeChange,
  onDataExtracted,
  onOpenForm,
  extractedFieldCount = 0,
}) => {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-end justify-end sm:p-6 bg-black/30 dark:bg-black/50 sm:bg-transparent sm:dark:bg-transparent sm:pointer-events-none"
          role="dialog"
          aria-modal="true"
          aria-label="Rakshak AI Assistant"
        >
          <div className="w-full h-[88vh] sm:w-[420px] sm:h-[600px] sm:max-h-[calc(100vh-110px)] sm:pointer-events-auto shadow-2xl sm:rounded-2xl overflow-hidden bg-white dark:bg-slate-900">
            <ChatAssistant
              compact
              language={language}
              customLanguage={customLanguage}
              onLanguageChange={onLanguageChange}
              ecoMode={ecoMode}
              onEcoModeChange={onEcoModeChange}
              onDataExtracted={onDataExtracted}
              onOpenForm={
                onOpenForm
                  ? () => {
                      onToggle(false);
                      onOpenForm();
                    }
                  : undefined
              }
              extractedFieldCount={extractedFieldCount}
              onClose={() => onToggle(false)}
            />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => onToggle(!isOpen)}
        aria-label={isOpen ? 'Close AI assistant' : 'Open AI assistant'}
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 h-12 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white shadow-lg flex items-center gap-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
      >
        {isOpen ? <X size={18} /> : <MessageSquare size={18} />}
        <span>{isOpen ? 'Close' : 'AI Help'}</span>
      </button>
    </>
  );
};
