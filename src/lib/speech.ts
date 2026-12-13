export type SpokenLanguage = 'en' | 'hi' | 'mr';
export type SpeechAction = 'pause' | 'resume' | 'stop';
export type SpeechPort = Pick<SpeechSynthesis, 'cancel' | 'getVoices' | 'pause' | 'resume' | 'speak'>;
export type SpeechFactory = ((text: string) => SpeechSynthesisUtterance) | null;
export type SpeechCallbacks = { onStart?: () => void; onEnd?: () => void; onError?: () => void };
export type SpeechStyle = 'default' | 'documentary';

export type RecognitionResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
export type RecognitionErrorEvent = { error?: string };
export type RecognitionPort = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
export type RecognitionFactory = (() => RecognitionPort) | null;
export type RecognitionCallbacks = { onResult: (transcript: string) => void; onError: (error?: string) => void; onEnd: () => void };

export const SPEECH_LANGUAGE_NAMES: Record<SpokenLanguage, string> = { en: 'English', hi: 'Hindi', mr: 'Marathi' };
const VOICE_LANGUAGES: Record<SpokenLanguage, string> = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

function matchingVoice(voices: SpeechSynthesisVoice[], language: SpokenLanguage, locale: string) {
  const target = locale.toLowerCase();
  const prefix = `${language}-`;
  const name = SPEECH_LANGUAGE_NAMES[language].toLowerCase();
  return voices.find((item) => item.lang.toLowerCase() === target)
    || voices.find((item) => item.lang.toLowerCase() === language || item.lang.toLowerCase().startsWith(prefix))
    || voices.find((item) => item.name?.toLowerCase().includes(name));
}

export function browserSpeechPort(): SpeechPort | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

export function browserSpeechFactory(): SpeechFactory {
  return typeof SpeechSynthesisUtterance === 'undefined' ? null : (text) => new SpeechSynthesisUtterance(text);
}

export function isSpeechAvailable(port = browserSpeechPort(), factory = browserSpeechFactory()) {
  return Boolean(port && factory);
}

export function browserRecognitionFactory(): RecognitionFactory {
  if (typeof window === 'undefined') return null;
  const browser = window as Window & { SpeechRecognition?: new () => RecognitionPort; webkitSpeechRecognition?: new () => RecognitionPort };
  const Constructor = browser.SpeechRecognition || browser.webkitSpeechRecognition;
  return Constructor ? () => new Constructor() : null;
}

export function isSpeechRecognitionAvailable(factory = browserRecognitionFactory()) {
  return Boolean(factory);
}

export function startSpeechRecognition(
  language: SpokenLanguage,
  callbacks: RecognitionCallbacks,
  factory = browserRecognitionFactory(),
): RecognitionPort | null {
  if (!factory) return null;
  const recognition = factory();
  recognition.lang = VOICE_LANGUAGES[language];
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const transcript = event.results[0]?.[0]?.transcript?.trim();
    if (transcript) callbacks.onResult(transcript);
  };
  recognition.onerror = (event) => callbacks.onError(event.error);
  recognition.onend = callbacks.onEnd;
  recognition.start();
  return recognition;
}

export function speakText(
  text: string,
  language: SpokenLanguage,
  port = browserSpeechPort(),
  factory = browserSpeechFactory(),
  callbacks: SpeechCallbacks = {},
  style: SpeechStyle = 'default',
): 'started' | 'missing-voice' | 'unavailable' {
  if (!text.trim() || !port || !factory) return 'unavailable';
  const utterance = factory(text);
  utterance.lang = VOICE_LANGUAGES[language];
  if (style === 'documentary') {
    utterance.rate = 0.9;
    utterance.pitch = 0.88;
  }
  const voice = matchingVoice(port.getVoices(), language, utterance.lang);
  if (!voice) {
    port.cancel();
    return 'missing-voice';
  }
  utterance.voice = voice;
  utterance.onstart = callbacks.onStart ? () => callbacks.onStart?.() : null;
  utterance.onend = callbacks.onEnd ? () => callbacks.onEnd?.() : null;
  utterance.onerror = callbacks.onError ? () => callbacks.onError?.() : null;
  port.cancel();
  port.speak(utterance);
  return 'started';
}

export function controlSpeech(action: SpeechAction, port = browserSpeechPort()) {
  if (!port) return false;
  if (action === 'pause') port.pause();
  else if (action === 'resume') port.resume();
  else port.cancel();
  return true;
}
