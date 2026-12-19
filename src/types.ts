export type Language = string;

export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  speechLocale: string;
  rtl?: boolean;
  region: 'Auto' | 'India' | 'Global';
}

export interface Complaint {
  id?: string;
  userId: string;
  name: string;
  location: string;
  incidentType: string;
  dateTime: string;
  description: string;
  originalLanguage: Language;
  status: 'Pending' | 'In Progress' | 'Closed';
  createdAt: string;
  sentiment?: string;
  urgency?: 'Low' | 'Medium' | 'High' | 'Critical';
  geo?: {
    lat: number;
    lng: number;
  };
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface SavedRecord {
  id?: string;
  userId: string;
  kind: 'voice' | 'translation' | 'transcription';
  title: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  sourceText: string;
  outputText?: string;
  createdAt: string;
}

export interface AssistantUsage {
  ecoMode: boolean;
  inputChars: number;
  outputChars: number;
  approxTokens: number;
  savedTokensEst: number;
  historyTurnsSent: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  languageCode?: string;
  languageName?: string;
  isRtl?: boolean;
  suggestedCategory?: string;
  ecoNote?: string;
  approxTokens?: number;
  error?: boolean;
}

export interface AssistantResponse {
  reply: string;
  detectedLanguageCode: string;
  detectedLanguageName: string;
  isRtl: boolean;
  suggestedCategory?: string;
  ecoNote?: string;
  extracted?: Partial<Complaint>;
  usage: AssistantUsage;
}

export interface GroundedPlace {
  name?: string;
  url: string;
  reviewSnippets?: string[];
}

export interface MapsGroundingResponse {
  answer: string;
  places: GroundedPlace[];
  usedCoordinates: boolean;
}
