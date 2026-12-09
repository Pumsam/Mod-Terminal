import en from './locales/en.json';

// Все словари подключаются сразу: их немного, и это работает без сети.
const files = import.meta.glob('./locales/*.json', { eager: true });
const catalogs = { en };
for (const [file, mod] of Object.entries(files)) {
  const code = file.match(/([^/]+)\.json$/)[1];
  catalogs[code] = mod.default || mod;
}

export const LANGS = [
  { id: 'en', name: 'English' },
  { id: 'ru', name: 'Русский' },
  { id: 'uk', name: 'Українська' },
  { id: 'de', name: 'Deutsch' },
  { id: 'fr', name: 'Français' },
  { id: 'es', name: 'Español' },
  { id: 'pt', name: 'Português (Brasil)' },
  { id: 'it', name: 'Italiano' },
  { id: 'pl', name: 'Polski' },
  { id: 'tr', name: 'Türkçe' },
  { id: 'zh-CN', name: '中文（简体）' },
  { id: 'ja', name: '日本語' },
  { id: 'ko', name: '한국어' },
];

export const LANG_IDS = LANGS.map((l) => l.id);

export function normalizeLang(code) {
  if (!code) return 'en';
  const raw = String(code);
  if (catalogs[raw]) return raw;
  const short = raw.split(/[-_]/)[0].toLowerCase();
  if (short === 'zh') return 'zh-CN';
  return LANG_IDS.find((id) => id.toLowerCase() === raw.toLowerCase() || id.split('-')[0] === short) || 'en';
}

export function makeT(lang) {
  const code = normalizeLang(lang);
  const table = catalogs[code] || en;
  return (key, vars) => {
    let text = table[key];
    if (text === undefined) text = en[key];
    if (text === undefined) return key;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        text = text.split(`{${name}}`).join(String(value));
      }
    }
    return text;
  };
}
