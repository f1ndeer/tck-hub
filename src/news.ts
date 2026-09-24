export interface NewsItem {
  id: string;
  title: string;
  description: string;
  content: string;
  link: string;
  source: string;
  category: string;
  pubDate: number;
  imageUrl?: string;
}

// ============ ПРОКСИ ============
// Если на Vercel — используем свой /api/rss
// Иначе — публичные CORS прокси
const IS_VERCEL = typeof window !== 'undefined' && 
  (window.location.hostname.includes('vercel.app') || window.location.hostname.includes('localhost') === false);

const PROXIES = IS_VERCEL ? [
  (url: string) => `/api/rss?url=${encodeURIComponent(url)}`,
  (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
] : [
  (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  (url: string) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
  (url: string) => `https://thingproxy.freeboard.io/fetch/${url}`,
];

export const RSS_SOURCES = [
  { url: 'https://www.pravda.com.ua/rss/', source: 'Українська Правда', category: 'Україна' },
  { url: 'https://tsn.ua/rss', source: 'ТСН', category: 'Україна' },
  { url: 'https://www.unian.ua/rss/all.xml', source: 'УНІАН', category: 'Україна' },
  { url: 'https://dou.ua/feed/', source: 'DOU', category: 'Технології' },
  { url: 'https://itc.ua/feed/', source: 'ITC.ua', category: 'Технології' },
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', source: 'BBC World', category: 'Світ' },
  { url: 'https://www.theguardian.com/world/rss', source: 'The Guardian', category: 'Світ' },
  { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', source: 'BBC Business', category: 'Бізнес' },
];

const DEMO_NEWS: NewsItem[] = [
  { id: 'demo1', title: 'Apple представила новое поколение iPhone с Apple Intelligence', description: '', content: 'Компания Apple анонсировала новую линейку iPhone. Главное — глубокое встраивание ИИ во все системы устройства.\n\nНовые чипы серии A18 позволяют обрабатывать запросы полностью локально.', link: 'https://www.apple.com', source: 'Apple News', category: 'Технології', pubDate: Date.now() - 60000, imageUrl: 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=800' },
  { id: 'demo2', title: 'WebRTC: как работают P2P звонки в браузере', description: '', content: 'WebRTC — технология для прямого соединения между браузерами без серверов.\n\nВ основе — STUN/TURN для обхода NAT.', link: 'https://habr.com', source: 'Habr', category: 'Технології', pubDate: Date.now() - 900000, imageUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800' },
  { id: 'demo3', title: 'Будущее защищённых мессенджеров', description: '', content: 'E2EE-шифрование становится стандартом. Всё больше приложений отказываются от центральных серверов.', link: 'https://techcrunch.com', source: 'TechCrunch', category: 'Світ', pubDate: Date.now() - 1800000, imageUrl: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=800' },
  { id: 'demo4', title: 'Український стартап залучив $5 млн на ШІ', description: '', content: 'Українська команда розробників залучила новий раунд інвестицій.', link: 'https://dou.ua', source: 'DOU', category: 'Україна', pubDate: Date.now() - 3600000, imageUrl: 'https://images.unsplash.com/photo-1526628953301-3e589a6a8b74?w=800' },
  { id: 'demo5', title: 'Новый алгоритм сжатия ускорит интернет', description: '', content: 'Исследователи MIT представили новый алгоритм сжатия трафика.', link: 'https://itc.ua', source: 'ITC.ua', category: 'Технології', pubDate: Date.now() - 7200000 },
];

function getTagText(item: Element, tag: string): string {
  const el = item.getElementsByTagName(tag)[0];
  return el?.textContent?.trim() || '';
}

function extractImage(item: Element, description: string): string | undefined {
  const enc = item.getElementsByTagName('enclosure')[0];
  if (enc) {
    const url = enc.getAttribute('url');
    const type = enc.getAttribute('type') || '';
    if (url && (type.startsWith('image') || /\.(jpg|jpeg|png|webp|gif)/i.test(url))) return url;
  }
  const media = item.getElementsByTagName('media:content')[0];
  if (media) { const url = media.getAttribute('url'); if (url) return url; }
  const thumb = item.getElementsByTagName('media:thumbnail')[0];
  if (thumb) { const url = thumb.getAttribute('url'); if (url) return url; }
  const imgMatch = description.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch) return imgMatch[1];
  return undefined;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRSS(xml: string, source: string, category: string): NewsItem[] {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror')) return [];
    const items = doc.getElementsByTagName('item');
    const result: NewsItem[] = [];
    for (let i = 0; i < items.length && i < 30; i++) {
      const it = items[i];
      const title = getTagText(it, 'title');
      const link = getTagText(it, 'link');
      const pubDateStr = getTagText(it, 'pubDate') || getTagText(it, 'dc:date');
      const descRaw = getTagText(it, 'description');
      const contentRaw = getTagText(it, 'content:encoded') || descRaw;
      if (!title || !link) continue;
      const description = stripHtml(descRaw).substring(0, 300);
      const content = stripHtml(contentRaw).substring(0, 3000);
      const imageUrl = extractImage(it, descRaw);
      let pubDate = Date.now();
      if (pubDateStr) { const d = new Date(pubDateStr); if (!isNaN(d.getTime())) pubDate = d.getTime(); }
      result.push({
        id: `${source}_${i}_${pubDate}_${title.substring(0, 20).replace(/\s/g, '')}`,
        title: stripHtml(title), description, content: content || description,
        link, source, category, pubDate, imageUrl,
      });
    }
    return result;
  } catch { return []; }
}

async function fetchSource(src: typeof RSS_SOURCES[0]): Promise<NewsItem[]> {
  // Прямой запрос
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(src.url, { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const text = await res.text();
      if (text && text.length > 100) {
        const items = parseRSS(text, src.source, src.category);
        if (items.length > 0) return items;
      }
    }
  } catch {}

  // Через прокси
  for (const proxy of PROXIES) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(proxy(src.url), { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) continue;
      const text = await res.text();
      if (!text || text.length < 100) continue;
      const items = parseRSS(text, src.source, src.category);
      if (items.length > 0) return items;
    } catch { continue; }
  }
  return [];
}

export async function fetchAllNews(onProgress?: (l: number, t: number) => void): Promise<NewsItem[]> {
  const results: NewsItem[] = [];
  let loaded = 0;
  const batchSize = 4;
  for (let i = 0; i < RSS_SOURCES.length; i += batchSize) {
    const batch = RSS_SOURCES.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(s => fetchSource(s).then(items => { loaded++; onProgress?.(loaded, RSS_SOURCES.length); return items; }))
    );
    batchResults.forEach(items => results.push(...items));
  }
  const seen = new Set<string>();
  const unique = results.filter(item => {
    const key = item.title.toLowerCase().substring(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  unique.sort((a, b) => b.pubDate - a.pubDate);
  if (unique.length === 0) return DEMO_NEWS;
  return unique;
}

export function timeAgo(ts: number): string {
  const d = Date.now() - ts;
  if (d < 60000) return 'только что';
  if (d < 3600000) return `${Math.floor(d / 60000)} мин`;
  if (d < 86400000) return `${Math.floor(d / 3600000)} ч`;
  if (d < 604800000) return `${Math.floor(d / 86400000)} дн`;
  return new Date(ts).toLocaleDateString();
}

const CACHE_KEY = 'news_cache_v2';
const CACHE_TTL = 10 * 60 * 1000;

export function saveNewsCache(items: NewsItem[]) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ items, ts: Date.now() })); } catch {}
}
export function loadNewsCache(): NewsItem[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { items, ts } = JSON.parse(raw);
    if (Date.now() - ts > CACHE_TTL) return null;
    return items;
  } catch { return null; }
}