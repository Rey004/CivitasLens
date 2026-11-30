export interface DetectedLanguage {
  code: string;
  name: string;
  nativeName: string;
  speechLang: string;
}

const MARATHI_MARKERS = [
  "आहे",
  "नाही",
  "येथे",
  "माझ्या",
  "माझी",
  "रस्ता",
  "पाणी",
  "कुठे",
  "काय",
  "करा",
  "झाले",
  "झाला",
  "येत",
  "तक्रार",
  "कृपया",
];

const ROMAN_INDIAN_MARKERS = [
  "hai",
  "nahi",
  "nahin",
  "kya",
  "kahan",
  "idhar",
  "udhar",
  "bahut",
  "paani",
  "pani",
  "sadak",
  "rasta",
  "kachra",
  "ganda",
  "light",
  "kharab",
  "toota",
  "aahe",
  "mala",
  "khup",
  "bhi",
  "se",
  "mein",
  "karo",
  "bhai",
  "yaar",
  "jaldi",
  "nalla",
  "gaddha",
];

const INDIAN_LOCALE_BY_CODE: Record<string, DetectedLanguage> = {
  auto: {
    code: "auto",
    name: "Auto-Detect (All Indian Languages)",
    nativeName: "All Indian Languages",
    speechLang: "en-IN",
  },
  en: {
    code: "en",
    name: "English (India)",
    nativeName: "English",
    speechLang: "en-IN",
  },
  hi: {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    speechLang: "hi-IN",
  },
  mr: {
    code: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    speechLang: "mr-IN",
  },
  ta: {
    code: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    speechLang: "ta-IN",
  },
  te: {
    code: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    speechLang: "te-IN",
  },
  kn: {
    code: "kn",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    speechLang: "kn-IN",
  },
  ml: {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    speechLang: "ml-IN",
  },
  bn: {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    speechLang: "bn-IN",
  },
  gu: {
    code: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    speechLang: "gu-IN",
  },
  pa: {
    code: "pa",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    speechLang: "pa-IN",
  },
  or: {
    code: "or",
    name: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    speechLang: "or-IN",
  },
  ur: {
    code: "ur",
    name: "Urdu",
    nativeName: "اردو",
    speechLang: "ur-IN",
  },
  mixed: {
    code: "mixed",
    name: "Indian Code-Mixed",
    nativeName: "Hinglish / Code-Mixed",
    speechLang: "hi-IN",
  },
};

/**
 * Automatically detects the Indian language (or English / code-mixed) from input text.
 * Supports Devanagari (Hindi/Marathi), Tamil, Telugu, Kannada, Malayalam, Bengali,
 * Gujarati, Punjabi (Gurmukhi), Odia, Urdu, and Romanised Indian languages.
 */
export function detectIndianLanguage(text: string): DetectedLanguage {
  const trimmed = (text || "").trim();
  if (!trimmed) return INDIAN_LOCALE_BY_CODE.auto;

  // Script-based Unicode detection across Indian scripts
  if (/[\u0B80-\u0BFF]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.ta;
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.te;
  if (/[\u0C80-\u0CFF]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.kn;
  if (/[\u0D00-\u0D7F]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.ml;
  if (/[\u0980-\u09FF]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.bn;
  if (/[\u0A80-\u0AFF]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.gu;
  if (/[\u0A00-\u0A7F]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.pa;
  if (/[\u0B00-\u0B7F]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.or;
  if (/[\u0600-\u06FF]/.test(trimmed)) return INDIAN_LOCALE_BY_CODE.ur;

  // Devanagari: differentiate Marathi vs Hindi
  if (/[\u0900-\u097F]/.test(trimmed)) {
    const isMarathi = MARATHI_MARKERS.some((w) => trimmed.includes(w));
    return isMarathi ? INDIAN_LOCALE_BY_CODE.mr : INDIAN_LOCALE_BY_CODE.hi;
  }

  // Romanised / Code-mixed Indian language detection
  const words = trimmed.toLowerCase().split(/\s+/);
  const romanMatches = words.filter((w) =>
    ROMAN_INDIAN_MARKERS.includes(w.replace(/[^a-z]/g, ""))
  );
  if (romanMatches.length >= 2) {
    return INDIAN_LOCALE_BY_CODE.mixed;
  }

  return INDIAN_LOCALE_BY_CODE.en;
}

export function getDetectedLanguageByCode(code?: string | null): DetectedLanguage {
  if (!code) return INDIAN_LOCALE_BY_CODE.auto;
  const normalized = code.toLowerCase().split("-")[0];
  return (
    INDIAN_LOCALE_BY_CODE[normalized] || {
      code: normalized,
      name: normalized.toUpperCase(),
      nativeName: normalized.toUpperCase(),
      speechLang: `${normalized}-IN`,
    }
  );
}
