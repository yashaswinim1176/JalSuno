import { Language } from '../types';
import { TRANSLATIONS } from './i18n';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

// Preload browser speech voices immediately so Indian English voices are ready on first tap
let cachedVoices: SpeechSynthesisVoice[] = [];
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const loadVoices = () => {
    cachedVoices = window.speechSynthesis.getVoices();
  };
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

const INDIAN_VOICE_KEYWORDS = [
  'neerja',
  'heera',
  'veena',
  'rishi',
  'lekha',
  'prabhat',
  'ravi',
  'swara',
  'madhur',
  'sapna',
  'gagan',
  'india',
  'indian',
];

function pickBestIndianVoice(voices: SpeechSynthesisVoice[], language: Language): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const targetLang = TRANSLATIONS[language].speechLang.toLowerCase(); // en-in, hi-in, kn-in
  const targetPrefix = targetLang.slice(0, 2);

  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    const lang = voice.lang.toLowerCase().replace('_', '-');
    const name = voice.name.toLowerCase();
    let score = 0;

    if (lang === targetLang) {
      score += 100;
    } else if (lang.startsWith(`${targetPrefix}-in`)) {
      score += 95;
    } else if (lang.startsWith(targetPrefix)) {
      score += 40;
    } else if (lang === 'en-in') {
      score += 35;
    }

    if (INDIAN_VOICE_KEYWORDS.some((kw) => name.includes(kw))) {
      score += 60;
    }
    if (name.includes('natural') || name.includes('neural') || name.includes('online')) {
      score += 25;
    }
    if (name.includes('google')) {
      score += 15;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestScore > 0 ? bestVoice : null;
}

export function createRecognitionSession(language: Language): SpeechRecognitionInstance | null {
  const Ctor = getSpeechRecognitionConstructor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = TRANSLATIONS[language].speechLang;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  return recognition;
}

export function mapSpeechError(errorCode: string, language: Language): string {
  const errors = TRANSLATIONS[language].errors;
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return errors.micDenied;
    case 'no-speech':
    case 'aborted':
      return errors.noSpeech;
    case 'network':
      return errors.networkError;
    case 'audio-capture':
      return errors.micDenied;
    default:
      return errors.noSpeech;
  }
}

// Active audio playback & client-side natural Indian voice cache
let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeTtsAbort: AbortController | null = null;
let speakGeneration = 0;
let ttsCooldownUntil = 0;
const clientTtsCache = new Map<string, string>();

export function stopSpeaking(): void {
  speakGeneration += 1;
  if (activeTtsAbort) {
    activeTtsAbort.abort();
    activeTtsAbort = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl.src = '';
    } catch {
      // Ignore audio pause errors
    }
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserSynthesis(
  text: string,
  language: Language,
  generation: number,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
  },
): void {
  if (generation !== speakGeneration || !isSpeechSynthesisSupported()) {
    options?.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = TRANSLATIONS[language].speechLang;
    utterance.lang = targetLang;
    utterance.rate = language === 'en' ? 0.94 : 0.96;
    utterance.pitch = 1.02;

    const voices = cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
    const chosen = pickBestIndianVoice(voices, language);
    if (chosen) {
      utterance.voice = chosen;
    }

    utterance.onstart = () => {
      if (generation === speakGeneration) options?.onStart?.();
    };
    utterance.onend = () => {
      if (generation === speakGeneration) options?.onEnd?.();
    };
    utterance.onerror = () => {
      if (generation === speakGeneration) options?.onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  } catch {
    options?.onEnd?.();
  }
}

async function playBase64Wav(
  base64Audio: string,
  mimeType: string,
  generation: number,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
  },
): Promise<boolean> {
  if (generation !== speakGeneration || typeof window === 'undefined') return false;
  try {
    const binary = window.atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
    const objectUrl = URL.createObjectURL(blob);
    activeAudioUrl = objectUrl;

    const audio = new Audio(objectUrl);
    activeAudioEl = audio;

    audio.onplay = () => {
      if (generation === speakGeneration) options?.onStart?.();
    };
    audio.onended = () => {
      if (activeAudioUrl === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        activeAudioUrl = null;
      }
      if (activeAudioEl === audio) activeAudioEl = null;
      if (generation === speakGeneration) options?.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudioUrl === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        activeAudioUrl = null;
      }
      if (activeAudioEl === audio) activeAudioEl = null;
      if (generation === speakGeneration) options?.onEnd?.();
    };

    await audio.play();
    return true;
  } catch {
    return false;
  }
}

export function speakText(
  text: string,
  language: Language,
  options?: {
    muted?: boolean;
    onStart?: () => void;
    onEnd?: () => void;
  },
): void {
  const cleaned = text.trim();
  if (!cleaned || options?.muted) {
    options?.onEnd?.();
    return;
  }

  stopSpeaking();
  const myGen = speakGeneration;
  const cacheKey = `${language}:${cleaned}`;

  const cachedAudio = clientTtsCache.get(cacheKey);
  if (cachedAudio) {
    void playBase64Wav(cachedAudio, 'audio/wav', myGen, options).then((ok) => {
      if (!ok && myGen === speakGeneration) {
        speakWithBrowserSynthesis(cleaned, language, myGen, options);
      }
    });
    return;
  }

  if (Date.now() < ttsCooldownUntil) {
    speakWithBrowserSynthesis(cleaned, language, myGen, options);
    return;
  }

  const controller = new AbortController();
  activeTtsAbort = controller;
  const timeoutId = window.setTimeout(() => controller.abort(), 7000);

  void (async () => {
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleaned, language }),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      if (myGen !== speakGeneration) return;

      if (res.ok) {
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (data.audioBase64) {
          if (clientTtsCache.size >= 30) {
            const first = clientTtsCache.keys().next().value;
            if (first) clientTtsCache.delete(first);
          }
          clientTtsCache.set(cacheKey, data.audioBase64);
          const played = await playBase64Wav(
            data.audioBase64,
            data.mimeType || 'audio/wav',
            myGen,
            options,
          );
          if (played) return;
        }
      } else {
        ttsCooldownUntil = Date.now() + 5 * 60 * 1000;
      }
    } catch {
      window.clearTimeout(timeoutId);
      ttsCooldownUntil = Date.now() + 5 * 60 * 1000;
    }

    if (myGen === speakGeneration) {
      speakWithBrowserSynthesis(cleaned, language, myGen, options);
    }
  })();
}

/**
 * Extracts a JalSuno complaint ID such as JS1001 from spoken or typed input,
 * handling spaced characters, lowercase, and Devanagari/Kannada numerals.
 */
export function extractComplaintIdFromText(input: string): string | null {
  const normalizedDigits = input
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6))
    .toUpperCase();

  const jsMatch = normalizedDigits.match(/J\s*S\s*[- ]?\s*(\d{3,6})/);
  if (jsMatch) {
    return `JS${jsMatch[1]}`;
  }

  const plainNumberMatch = normalizedDigits.match(/\b(1\d{3,5})\b/);
  if (plainNumberMatch) {
    return `JS${plainNumberMatch[1]}`;
  }

  return null;
}
