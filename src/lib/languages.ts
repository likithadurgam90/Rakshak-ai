import { LanguageOption } from '../types';

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'auto', label: 'Auto-detect', nativeLabel: 'Auto (All Languages)', speechLocale: 'en-US', region: 'Auto' },

  // India & South Asia
  { code: 'en', label: 'English', nativeLabel: 'English', speechLocale: 'en-IN', region: 'India' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', speechLocale: 'te-IN', region: 'India' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', speechLocale: 'hi-IN', region: 'India' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', speechLocale: 'ta-IN', region: 'India' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechLocale: 'kn-IN', region: 'India' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', speechLocale: 'ml-IN', region: 'India' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', speechLocale: 'bn-IN', region: 'India' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', speechLocale: 'mr-IN', region: 'India' },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી', speechLocale: 'gu-IN', region: 'India' },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', speechLocale: 'pa-IN', region: 'India' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', speechLocale: 'ur-PK', rtl: true, region: 'India' },
  { code: 'or', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ', speechLocale: 'or-IN', region: 'India' },
  { code: 'as', label: 'Assamese', nativeLabel: 'অসমীয়া', speechLocale: 'as-IN', region: 'India' },
  { code: 'ne', label: 'Nepali', nativeLabel: 'नेपाली', speechLocale: 'ne-NP', region: 'India' },
  { code: 'si', label: 'Sinhala', nativeLabel: 'සිංහල', speechLocale: 'si-LK', region: 'India' },

  // Global Languages
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', speechLocale: 'es-ES', region: 'Global' },
  { code: 'fr', label: 'French', nativeLabel: 'Français', speechLocale: 'fr-FR', region: 'Global' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', speechLocale: 'ar-SA', rtl: true, region: 'Global' },
  { code: 'zh', label: 'Chinese (Simplified)', nativeLabel: '简体中文', speechLocale: 'zh-CN', region: 'Global' },
  { code: 'zh-TW', label: 'Chinese (Traditional)', nativeLabel: '繁體中文', speechLocale: 'zh-TW', region: 'Global' },
  { code: 'pt', label: 'Portuguese', nativeLabel: 'Português', speechLocale: 'pt-BR', region: 'Global' },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch', speechLocale: 'de-DE', region: 'Global' },
  { code: 'ja', label: 'Japanese', nativeLabel: '日本語', speechLocale: 'ja-JP', region: 'Global' },
  { code: 'ko', label: 'Korean', nativeLabel: '한국어', speechLocale: 'ko-KR', region: 'Global' },
  { code: 'ru', label: 'Russian', nativeLabel: 'Русский', speechLocale: 'ru-RU', region: 'Global' },
  { code: 'it', label: 'Italian', nativeLabel: 'Italiano', speechLocale: 'it-IT', region: 'Global' },
  { code: 'nl', label: 'Dutch', nativeLabel: 'Nederlands', speechLocale: 'nl-NL', region: 'Global' },
  { code: 'tr', label: 'Turkish', nativeLabel: 'Türkçe', speechLocale: 'tr-TR', region: 'Global' },
  { code: 'sw', label: 'Swahili', nativeLabel: 'Kiswahili', speechLocale: 'sw-KE', region: 'Global' },
  { code: 'id', label: 'Indonesian', nativeLabel: 'Bahasa Indonesia', speechLocale: 'id-ID', region: 'Global' },
  { code: 'ms', label: 'Malay', nativeLabel: 'Bahasa Melayu', speechLocale: 'ms-MY', region: 'Global' },
  { code: 'vi', label: 'Vietnamese', nativeLabel: 'Tiếng Việt', speechLocale: 'vi-VN', region: 'Global' },
  { code: 'th', label: 'Thai', nativeLabel: 'ไทย', speechLocale: 'th-TH', region: 'Global' },
  { code: 'tl', label: 'Filipino', nativeLabel: 'Filipino', speechLocale: 'fil-PH', region: 'Global' },
  { code: 'fa', label: 'Persian', nativeLabel: 'فارسی', speechLocale: 'fa-IR', rtl: true, region: 'Global' },
  { code: 'he', label: 'Hebrew', nativeLabel: 'עברית', speechLocale: 'he-IL', rtl: true, region: 'Global' },
  { code: 'uk', label: 'Ukrainian', nativeLabel: 'Українська', speechLocale: 'uk-UA', region: 'Global' },
  { code: 'pl', label: 'Polish', nativeLabel: 'Polski', speechLocale: 'pl-PL', region: 'Global' },
  { code: 'ro', label: 'Romanian', nativeLabel: 'Română', speechLocale: 'ro-RO', region: 'Global' },
  { code: 'el', label: 'Greek', nativeLabel: 'Ελληνικά', speechLocale: 'el-GR', region: 'Global' },
  { code: 'cs', label: 'Czech', nativeLabel: 'Čeština', speechLocale: 'cs-CZ', region: 'Global' },
  { code: 'sv', label: 'Swedish', nativeLabel: 'Svenska', speechLocale: 'sv-SE', region: 'Global' },
  { code: 'da', label: 'Danish', nativeLabel: 'Dansk', speechLocale: 'da-DK', region: 'Global' },
  { code: 'fi', label: 'Finnish', nativeLabel: 'Suomi', speechLocale: 'fi-FI', region: 'Global' },
  { code: 'no', label: 'Norwegian', nativeLabel: 'Norsk', speechLocale: 'nb-NO', region: 'Global' },
  { code: 'hu', label: 'Hungarian', nativeLabel: 'Magyar', speechLocale: 'hu-HU', region: 'Global' },
  { code: 'am', label: 'Amharic', nativeLabel: 'አማርኛ', speechLocale: 'am-ET', region: 'Global' },
  { code: 'yo', label: 'Yoruba', nativeLabel: 'Yorùbá', speechLocale: 'yo-NG', region: 'Global' },
  { code: 'ha', label: 'Hausa', nativeLabel: 'Hausa', speechLocale: 'ha-NG', region: 'Global' },
  { code: 'zu', label: 'Zulu', nativeLabel: 'isiZulu', speechLocale: 'zu-ZA', region: 'Global' },
  { code: 'my', label: 'Burmese', nativeLabel: 'မြန်မာ', speechLocale: 'my-MM', region: 'Global' },
  { code: 'km', label: 'Khmer', nativeLabel: 'ភាសាខ្មែរ', speechLocale: 'km-KH', region: 'Global' },
];

export const QUICK_LANGUAGES = ['auto', 'en', 'te', 'hi'];

const RTL_CODES = new Set(['ar', 'ur', 'fa', 'he', 'ps', 'sd', 'yi', 'ku']);

export function getLanguageOption(code: string): LanguageOption | undefined {
  return LANGUAGE_OPTIONS.find((l) => l.code === code);
}

export function isRtlLanguage(code?: string): boolean {
  if (!code) return false;
  const base = code.toLowerCase().split('-')[0];
  return RTL_CODES.has(base);
}

export function getSpeechLocale(code: string): string {
  if (code === 'auto') {
    return typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';
  }
  return getLanguageOption(code)?.speechLocale || code || 'en-US';
}

export function getGreeting(code: string, customLanguage?: string): { text: string; isRtl?: boolean } {
  const greetings: Record<string, { text: string; isRtl?: boolean }> = {
    auto: {
      text: 'Hello! I am Rakshak AI. Type or speak in any language — I will detect it automatically and help you file or answer your questions.',
    },
    en: {
      text: 'Hello! I am Rakshak AI. Tell me what happened or ask any question — I will help guide your report clearly.',
    },
    te: {
      text: 'నమస్కారం! నేను రక్షక్ AI. ఏమి జరిగిందో చెప్పండి లేదా మీ ప్రశ్న అడగండి — నేను మీకు సహాయం చేస్తాను.',
    },
    hi: {
      text: 'नमस्ते! मैं रक्षक AI हूँ। बताइए क्या हुआ या कोई भी सवाल पूछिए — मैं आपकी मदद करूँगा।',
    },
    ta: {
      text: 'வணக்கம்! நான் ரக்ஷக் AI. என்ன நடந்தது என்று கூறுங்கள், நான் உங்களுக்கு உதவுகிறேன்.',
    },
    kn: {
      text: 'ನಮಸ್ಕಾರ! ನಾನು ರಕ್ಷಕ್ AI. ಏನಾಯಿತು ಎಂದು ತಿಳಿಸಿ, ನಾನು ನಿಮಗೆ ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.',
    },
    ml: {
      text: 'നമസ്കാരം! ഞാൻ രക്ഷക് AI ആണ്. എന്താണ് സംഭവിച്ചതെന്ന് പറയൂ, ഞാൻ സഹായിക്കാം.',
    },
    bn: {
      text: 'নমস্কার! আমি রক্ষক AI। কী ঘটেছে জানান, আমি আপনাকে সাহায্য করব।',
    },
    mr: {
      text: 'नमस्कार! मी रक्षक AI आहे. काय झाले ते सांगा, मी तुम्हाला मदत करतो.',
    },
    gu: {
      text: 'નમસ્તે! હું રક્ષક AI છું. શું બન્યું તે જણાવો, હું તમને મદદ કરીશ.',
    },
    pa: {
      text: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਰਕਸ਼ਕ AI ਹਾਂ। ਦੱਸੋ ਕੀ ਹੋਇਆ, ਮੈਂ ਤੁਹਾਡੀ ਮਦਦ ਕਰਾਂਗਾ।',
    },
    ur: {
      text: 'السلام علیکم! میں رکشک AI ہوں۔ بتائیے کیا ہوا، میں آپ کی مدد کروں گا۔',
      isRtl: true,
    },
    es: {
      text: '¡Hola! Soy Rakshak AI. Cuéntame qué ocurrió o hazme cualquier pregunta en tu idioma.',
    },
    fr: {
      text: 'Bonjour ! Je suis Rakshak AI. Décrivez ce qui s’est passé ou posez votre question dans votre langue.',
    },
    ar: {
      text: 'مرحبًا! أنا راكشاك AI. أخبرني بما حدث أو اطرح أي سؤال وسأساعدك بلغتك.',
      isRtl: true,
    },
    zh: {
      text: '您好！我是 Rakshak AI。请用您的语言描述发生的事情或提出任何问题。',
    },
    de: {
      text: 'Hallo! Ich bin Rakshak AI. Beschreiben Sie, was passiert ist, oder stellen Sie Ihre Frage.',
    },
    ja: {
      text: 'こんにちは！Rakshak AIです。起きたことを教えていただくか、何でもご質問ください。',
    },
    ko: {
      text: '안녕하세요! Rakshak AI입니다. 발생한 일을 말씀하시거나 궁금한 점을 질문해 주세요.',
    },
    pt: {
      text: 'Olá! Sou o Rakshak AI. Conte o que aconteceu ou faça sua pergunta no seu idioma.',
    },
    ru: {
      text: 'Здравствуйте! Я Rakshak AI. Расскажите, что произошло, или задайте вопрос.',
    },
    fa: {
      text: 'سلام! من راکشاک AI هستم. هر اتفاقی افتاده را به زبان خودتان توضیح دهید تا کمکتان کنم.',
      isRtl: true,
    },
    he: {
      text: 'שלום! אני Rakshak AI. ספר לי מה קרה או שאל כל שאלה ואעזור לך.',
      isRtl: true,
    },
  };

  if (code === 'custom' && customLanguage) {
    return {
      text: `Hello! I am Rakshak AI. I will reply in ${customLanguage}. Type or speak below to get started.`,
    };
  }
  return greetings[code] || greetings.auto;
}
