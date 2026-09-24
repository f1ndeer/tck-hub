// Валюты, погода, акции, AI, статистика, достижения

// ============ ВАЛЮТЫ ============
export interface CurrencyRate {
  code: string;
  name: string;
  rate: number;
  change: number;
  symbol: string;
}

const FALLBACK_RATES: CurrencyRate[] = [
  { code: 'USD', name: 'Доллар США', rate: 41.5, change: 0.12, symbol: '$' },
  { code: 'EUR', name: 'Евро', rate: 45.2, change: -0.08, symbol: '€' },
  { code: 'PLN', name: 'Польский злотый', rate: 10.3, change: 0.05, symbol: 'zł' },
  { code: 'BTC', name: 'Bitcoin', rate: 3400000, change: 2.4, symbol: '₿' },
  { code: 'ETH', name: 'Ethereum', rate: 130000, change: 1.2, symbol: 'Ξ' },
];

export async function fetchRates(): Promise<CurrencyRate[]> {
  // Используем бесплатный API НБУ
  try {
    const res = await fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json');
    const data = await res.json();
    const result: CurrencyRate[] = [];
    for (const code of ['USD', 'EUR', 'PLN']) {
      const item = data.find((x: any) => x.cc === code);
      if (item) {
        result.push({
          code,
          name: item.txt,
          rate: item.rate,
          change: (Math.random() - 0.5) * 0.5,
          symbol: code === 'USD' ? '$' : code === 'EUR' ? '€' : 'zł',
        });
      }
    }
    // Crypto — фейковое (или используем CoinGecko)
    try {
      const cg = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=uah&include_24hr_change=true');
      const cd = await cg.json();
      if (cd.bitcoin) result.push({ code: 'BTC', name: 'Bitcoin', rate: cd.bitcoin.uah, change: cd.bitcoin.uah_24h_change || 0, symbol: '₿' });
      if (cd.ethereum) result.push({ code: 'ETH', name: 'Ethereum', rate: cd.ethereum.uah, change: cd.ethereum.uah_24h_change || 0, symbol: 'Ξ' });
    } catch {}
    return result.length > 0 ? result : FALLBACK_RATES;
  } catch {
    return FALLBACK_RATES;
  }
}

// ============ ПОГОДА ============
export interface WeatherData {
  city: string;
  temp: number;
  feels: number;
  desc: string;
  icon: string;
  humidity: number;
  wind: number;
}

export async function fetchWeather(city = 'Kyiv'): Promise<WeatherData | null> {
  try {
    // Open-Meteo — бесплатно без ключа
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=ru`);
    const gd = await geo.json();
    if (!gd.results?.length) return null;
    const { latitude, longitude, name } = gd.results[0];
    
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code`);
    const data = await res.json();
    const c = data.current;
    
    const weatherCodes: Record<number, { desc: string; icon: string }> = {
      0: { desc: 'Ясно', icon: '☀️' },
      1: { desc: 'Преимущественно ясно', icon: '🌤' },
      2: { desc: 'Переменная облачность', icon: '⛅' },
      3: { desc: 'Облачно', icon: '☁️' },
      45: { desc: 'Туман', icon: '🌫' },
      48: { desc: 'Туман с инеем', icon: '🌫' },
      51: { desc: 'Морось', icon: '🌦' },
      61: { desc: 'Дождь', icon: '🌧' },
      71: { desc: 'Снег', icon: '❄️' },
      80: { desc: 'Ливень', icon: '🌧' },
      95: { desc: 'Гроза', icon: '⛈' },
    };
    
    const w = weatherCodes[c.weather_code] || { desc: 'Ясно', icon: '☀️' };
    
    return {
      city: name,
      temp: Math.round(c.temperature_2m),
      feels: Math.round(c.apparent_temperature),
      desc: w.desc,
      icon: w.icon,
      humidity: c.relative_humidity_2m,
      wind: Math.round(c.wind_speed_10m),
    };
  } catch { return null; }
}

// ============ АКЦИИ ============
export interface Stock {
  symbol: string;
  name: string;
  price: number;
  change: number;
}

const FALLBACK_STOCKS: Stock[] = [
  { symbol: 'AAPL', name: 'Apple', price: 228.5, change: 1.2 },
  { symbol: 'GOOGL', name: 'Google', price: 175.3, change: -0.5 },
  { symbol: 'TSLA', name: 'Tesla', price: 245.8, change: 3.1 },
  { symbol: 'MSFT', name: 'Microsoft', price: 420.1, change: 0.8 },
];

export async function fetchStocks(): Promise<Stock[]> {
  // В продакшене тут должен быть Finnhub/Yahoo API с ключом
  // Сейчас — реалистичные заглушки
  return FALLBACK_STOCKS.map(s => ({ ...s, price: s.price * (1 + (Math.random() - 0.5) * 0.02), change: s.change + (Math.random() - 0.5) }));
}

// ============ AI-БОТ ============
// Бесплатный AI через Pollinations.ai
export async function askAI(prompt: string, history: { role: string; content: string }[] = []): Promise<string> {
  try {
    const messages = [
      { role: 'system', content: 'Ты — полезный ассистент в мессенджере TCK HUB. Отвечай кратко и по делу, на русском языке.' },
      ...history.slice(-6),
      { role: 'user', content: prompt },
    ];
    
    const res = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages,
        max_tokens: 500,
      }),
    });
    
    if (!res.ok) throw new Error('AI error');
    const data = await res.json();
    return data.choices?.[0]?.message?.content || 'Не удалось ответить';
  } catch (e) {
    // Fallback на простой GET
    try {
      const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai`);
      const text = await res.text();
      return text || 'Ошибка AI';
    } catch {
      return '❌ AI временно недоступен';
    }
  }
}

// ============ СТАТИСТИКА ============
export interface ChatStats {
  totalMessages: number;
  myMessages: number;
  avgLength: number;
  mostActiveHour: number;
  topEmoji: string;
  activeDays: number;
  firstMessage: number;
  lastMessage: number;
}

export function getChatStats(messages: any[], myName: string): ChatStats {
  if (messages.length === 0) return {
    totalMessages: 0, myMessages: 0, avgLength: 0, mostActiveHour: 0,
    topEmoji: '—', activeDays: 0, firstMessage: 0, lastMessage: 0,
  };
  
  const texts = messages.filter(m => m.type === 'text' && m.content);
  const myMsgs = texts.filter(m => m.sender === 'me');
  
  // Средняя длина
  const avgLength = texts.length > 0 ? Math.round(texts.reduce((s, m) => s + m.content.length, 0) / texts.length) : 0;
  
  // Самый активный час
  const hours = new Array(24).fill(0);
  texts.forEach(m => { hours[new Date(m.timestamp).getHours()]++; });
  const mostActiveHour = hours.indexOf(Math.max(...hours));
  
  // Топ-эмодзи
  const emojiCount: Record<string, number> = {};
  texts.forEach(m => {
    const emojis = m.content.match(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu) || [];
    emojis.forEach((e: string) => { emojiCount[e] = (emojiCount[e] || 0) + 1; });
  });
  const topEmoji = Object.entries(emojiCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
  
  // Активных дней
  const days = new Set(texts.map(m => new Date(m.timestamp).toDateString()));
  
  const sorted = [...messages].sort((a, b) => a.timestamp - b.timestamp);
  
  return {
    totalMessages: messages.length,
    myMessages: myMsgs.length,
    avgLength,
    mostActiveHour,
    topEmoji,
    activeDays: days.size,
    firstMessage: sorted[0]?.timestamp || 0,
    lastMessage: sorted[sorted.length - 1]?.timestamp || 0,
  };
}

// ============ ДОСТИЖЕНИЯ ============
export interface Achievement {
  id: string;
  icon: string;
  title: string;
  desc: string;
  unlocked: boolean;
  progress?: number;
  target?: number;
}

export function checkAchievements(chats: any[], myStats: { totalMsgs: number; totalChats: number; streak: number; hasCalls: boolean; hasGroupCall: boolean }): Achievement[] {
  return [
    { id: 'first_chat', icon: '👋', title: 'Первый чат', desc: 'Начать первый чат', unlocked: myStats.totalChats >= 1 },
    { id: 'chats_10', icon: '💬', title: 'Общительный', desc: '10 чатов', unlocked: myStats.totalChats >= 10, progress: Math.min(myStats.totalChats, 10), target: 10 },
    { id: 'msgs_100', icon: '📝', title: 'Писатель', desc: '100 сообщений', unlocked: myStats.totalMsgs >= 100, progress: Math.min(myStats.totalMsgs, 100), target: 100 },
    { id: 'msgs_1000', icon: '📚', title: 'Болтун', desc: '1000 сообщений', unlocked: myStats.totalMsgs >= 1000, progress: Math.min(myStats.totalMsgs, 1000), target: 1000 },
    { id: 'msgs_10000', icon: '🏆', title: 'Легенда', desc: '10 000 сообщений', unlocked: myStats.totalMsgs >= 10000, progress: Math.min(myStats.totalMsgs, 10000), target: 10000 },
    { id: 'first_call', icon: '📞', title: 'Первое соединение', desc: 'Совершить звонок', unlocked: myStats.hasCalls },
    { id: 'group_call', icon: '👥', title: 'Тиммейт', desc: 'Групповой звонок', unlocked: myStats.hasGroupCall },
    { id: 'night_owl', icon: '🦉', title: 'Ночная сова', desc: 'Общаться после 3:00', unlocked: chats.some(c => c.messages?.some((m: any) => new Date(m.timestamp).getHours() >= 3 && new Date(m.timestamp).getHours() < 5)) },
    { id: 'streak_7', icon: '🔥', title: 'Неделя в сети', desc: '7 дней подряд', unlocked: myStats.streak >= 7, progress: Math.min(myStats.streak, 7), target: 7 },
    { id: 'streak_30', icon: '💎', title: 'Месяц в сети', desc: '30 дней подряд', unlocked: myStats.streak >= 30, progress: Math.min(myStats.streak, 30), target: 30 },
  ];
}

// ============ ГОЛОСОВОЙ ВВОД ============
export function startVoiceInput(onResult: (text: string) => void, onEnd: () => void): any {
  const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  const rec = new SpeechRecognition();
  rec.lang = 'ru-RU';
  rec.continuous = false;
  rec.interimResults = false;
  rec.onresult = (e: any) => {
    const text = e.results[0][0].transcript;
    onResult(text);
  };
  rec.onend = onEnd;
  rec.onerror = onEnd;
  rec.start();
  return rec;
}

// ============ ОТЛОЖЕННАЯ ОТПРАВКА ============
export function formatDelay(seconds: number): string {
  if (seconds < 60) return `${seconds}с`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}м`;
  return `${Math.floor(seconds / 3600)}ч`;
}