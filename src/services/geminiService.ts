import { AssistantResponse, ChatMessage, Language } from '../types';

interface SendMessageParams {
  message: string;
  history: ChatMessage[];
  preferredLanguage: Language;
  customLanguage?: string;
  ecoMode: boolean;
}

export const geminiService = {
  async sendMessage({
    message,
    history,
    preferredLanguage,
    customLanguage,
    ecoMode,
  }: SendMessageParams): Promise<AssistantResponse> {
    const compactHistory = history
      .filter((m) => !m.error)
      .slice(ecoMode ? -4 : -8)
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));

    const response = await fetch('/api/assistant/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        history: compactHistory,
        preferredLanguage,
        customLanguage,
        ecoMode,
      }),
    });

    let data: any = null;
    try {
      data = await response.json();
    } catch {
      throw new Error('Unexpected response from the server. Please try again.');
    }

    if (!response.ok) {
      throw new Error(data?.error || 'Could not reach Rakshak AI. Please try again.');
    }

    return data as AssistantResponse;
  },
};
