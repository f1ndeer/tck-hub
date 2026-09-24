// Бесплатный перевод через MyMemory API (без ключа, 1000 запросов/день)
// Документация: https://mymemory.translated.net/doc/spec.php

const CACHE_KEY = 'translate_cache_v1';

type CacheEntry = { text: string; from: string; to: string; result: string; ts: number };
let cache: Record<string, string> = {};

try {
  const raw = localStorage.getItem(CACHE_KEY);
  if (raw) cache = JSON.parse(raw);
} catch {}

function saveCache() {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch {}
}

function cacheKey(text: string, from: string, to: string) {
  return `${from}::${to}::${text.substring(0, 100)}`;
}

/**
 * Определяет язык текста (простая эвристика)
 */
export function detectLang(text: string): string {
  if (/[а-яё]/i.test(text) && !/[іїєґ]/i.test(text)) return 'ru';
  if (/[іїєґ]/i.test(text)) return 'uk';
  if (/[ąćęłńóśźż]/i.test(text)) return 'pl';
  if (/[äöüß]/i.test(text)) return 'de';
  if (/[àâçéèêëîïôùû]/i.test(text)) return 'fr';
  if (/[áéíóúñ¿¡]/i.test(text)) return 'es';
  return 'en';
}

const LANG_NAMES: Record<string, string> = {
  ru: 'Русский', uk: 'Українська', en: 'English', pl: 'Polski',
  de: 'Deutsch', fr: 'Français', es: 'Español', it: 'Italiano',
};

export function langName(code: string): string {
  return LANG_NAMES[code] || code.toUpperCase();
}

/**
 * Переводит текст. Кэширует результат.
 */
export async function translateText(text: string, from = 'auto', to = 'ru'): Promise<string> {
  if (!text.trim()) return '';
  
  if (from === 'auto') from = detectLang(text);
  if (from === to) return text;

  const key = cacheKey(text, from, to);
  if (cache[key]) return cache[key];

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.substring(0, 500))}&langpair=${from}|${to}`;
    const res = await fetch(url);
    const data = await res.json();
    const result = data?.responseData?.translatedText || text;
    cache[key] = result;
    saveCache();
    return result;
  } catch (e) {
    console.warn('Translate error:', e);
    return text;
  }
}

/**
 * Очистить кэш переводов
 */
export function clearTranslateCache() {
  cache = {};
  localStorage.removeItem(CACHE_KEY);
}