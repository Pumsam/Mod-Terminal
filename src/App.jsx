import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Icon from './components/Icons';
import ModCard from './components/ModCard';
import ModIcon from './components/ModIcon';
import { clearModIconCache } from './components/ModIcon';
import CachedImage from './components/CachedImage';
import { clearCachedImageCache } from './components/CachedImage';
import DetailPanel from './components/DetailPanel';
import SettingsPanel from './components/SettingsPanel';
import InstallTray from './components/InstallTray';
import Welcome from './components/Welcome';
import Lightbox from './components/Lightbox';
import UpdatePanel from './components/UpdatePanel';
import LaunchOverlay from './components/LaunchOverlay';
import { clock, formatCount, formatBytes } from './lib/format';
import { useGameTheme } from './lib/gameTheme';
import { makeT } from './lib/i18n';
import { fontPresetStyle } from './lib/fonts';

const api = window.terminal;

const TAG_RU = {
  Type: 'Тип', 'SDK Version': 'Версия SDK', Avatars: 'Аватары', Levels: 'Уровни',
  'Spawnable Items (Non-SDK)': 'Объекты', Style: 'Стиль', Utilities: 'Утилиты', Misc: 'Разное', 'Lava Gang': 'Lava Gang',
  Avatar: 'Аватар', Level: 'Уровень', Spawnable: 'Объект',
  Male: 'Мужской', Female: 'Женский', 'Non-binary/Agender': 'Небинарный', 'Human-sized': 'Рост человека', Human: 'Человек', 'Non-human': 'Не человек',
  Fast: 'Быстрый', Heavy: 'Тяжёлый', Light: 'Лёгкий', Tall: 'Высокий', Short: 'Низкий', Strong: 'Сильный', Weak: 'Слабый', Balanced: 'Сбалансированный', 'Softbody Physics': 'Мягкая физика',
  Sandbox: 'Песочница', Racetrack: 'Трасса', Arena: 'Арена', 'Tac Trial': 'Испытание', Parkour: 'Паркур', Experimental: 'Экспериментальный', 'Campaign-style': 'Кампания',
  Guns: 'Оружие', Melee: 'Холодное оружие', Props: 'Предметы', Gadgets: 'Гаджеты', NPCs: 'NPC', Vehicles: 'Транспорт',
  Realistic: 'Реализм', 'Lore-friendly': 'По вселенной', 'Cartoon/Anime': 'Мультфильм/Аниме', Fantasy: 'Фэнтези', 'Sci-fi': 'Фантастика', Horror: 'Хоррор', Cursed: 'Жуткое', 'Original Content': 'Оригинал',
  Tools: 'Инструменты', Files: 'Файлы', Resources: 'Ресурсы',
  'Quest Optimized': 'Для Quest', Replacer: 'Замена', 'Work-in-progress': 'В разработке', Approved: 'Одобрено',
};

const SORT_IDS = ['new', 'updated', 'popular', 'rating', 'name'];
const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_SEEN_TTL = 2 * DAY_MS;
const FIRST_SEEN_MAX = 200;
const PAGE_SIZE = 24;

function compactFirstSeen(map, now) {
  return Object.fromEntries(
    Object.entries(map || {})
      .filter(([, at]) => Number(at) > now - FIRST_SEEN_TTL)
      .sort((a, b) => Number(b[1]) - Number(a[1]))
      .slice(0, FIRST_SEEN_MAX),
  );
}

function scrollFeedTop() {
  document.querySelector('.feed-scroll')?.scrollTo?.({ top: 0, behavior: 'smooth' });
}

function capMap(map, max = 32) {
  const keys = Object.keys(map || {});
  if (keys.length <= max) return map || {};
  const out = {};
  for (const key of keys.slice(keys.length - max)) out[key] = map[key];
  return out;
}

function compactQueue(queue) {
  const entries = Object.entries(queue || {});
  const terminal = (v) => ['done', 'error', 'canceled'].includes(v.phase);
  return Object.fromEntries([
    ...entries.filter(([, v]) => !terminal(v)),
    ...entries.filter(([, v]) => terminal(v)).slice(-12),
  ]);
}

export default function App() {
  const [config, setConfig] = useState(null);
  const [catalog, setCatalog] = useState({ ts: null, mio: null });
  const [errors, setErrors] = useState({});
  const [view, setView] = useState('feed');
  const [source, setSource] = useState('all');
  const [sort, setSort] = useState('new');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [settings, setSettings] = useState(false);
  const [queue, setQueue] = useState({});
  const [log, setLog] = useState([]);
  const [trayOpen, setTrayOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [updates, setUpdates] = useState([]);
  const [descriptions, setDescriptions] = useState({});
  const [tagGroups, setTagGroups] = useState([]);
  const [activeTags, setActiveTags] = useState([]);
  const [hideNsfw, setHideNsfw] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [feedOffset, setFeedOffset] = useState(0);
  const [sizeInfo, setSizeInfo] = useState({ sizes: {}, total: 0 });
  const [railWidth, setRailWidth] = useState(96);
  const [heroHeight, setHeroHeight] = useState(144);
  const [screenshots, setScreenshots] = useState({});
  const [gallery, setGallery] = useState(null);
  const [installedQuery, setInstalledQuery] = useState('');
  const [installedOffset, setInstalledOffset] = useState(0);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [gamePicker, setGamePicker] = useState(false);
  const [gameQuery, setGameQuery] = useState('');
  const [gamesList, setGamesList] = useState(null);
  const [gamesLoading, setGamesLoading] = useState(false);
  const [gamesVisible, setGamesVisible] = useState(60);
  const [profileName, setProfileName] = useState('');
  const [appUpdate, setAppUpdate] = useState(null);
  const [launchOverlay, setLaunchOverlay] = useState('');
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updatePercent, setUpdatePercent] = useState(-1);
  const [modioSubscribed, setModioSubscribed] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [showTop, setShowTop] = useState(false);
  const restoredViewRef = useRef(false);

  const lang = (config && config.language) || 'en';
  const t = useMemo(() => makeT(lang), [lang]);
  const tagLabel = useCallback((name) => (lang === 'ru' ? TAG_RU[name] || name : name), [lang]);

  // При смене языка старые переводы не должны оставаться на экране.
  useEffect(() => { setDescriptions({}); }, [lang]);

  // Type presets are CSS variables on :root so body + overlays update too.
  useEffect(() => {
    const root = document.documentElement;
    const style = fontPresetStyle(config && config.fontPreset);
    for (const [name, value] of Object.entries(style)) root.style.setProperty(name, value);
    return () => {
      for (const name of Object.keys(style)) root.style.removeProperty(name);
    };
  }, [config && config.fontPreset]);

  const toast = useCallback((title, text, tone = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((list) => [...list.slice(-2), { id, title, text, tone }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 5000);
  }, []);

  const translateBatch = useCallback(async (texts, userConsent = false) => {
    if (!api || userConsent !== true) return texts;
    try { return await api.translate(texts, lang, true); } catch (_) { return texts; }
  }, [lang]);

  const openGallery = useCallback((images, index = 0) => {
    if (images && images.length) setGallery({ images, index });
  }, []);

  const loadDetail = useCallback(async (id) => {
    if (!api) return null;
    return api.modioDetail(id);
  }, []);

  const scan = useCallback(async (announce = true) => {
    if (!api) return;
    setScanning(true);
    try {
      const r = await api.scanInstalled();
      setConfig(await api.bootstrap());
      if (announce) toast(t('toast.scanDone'), t('toast.scanDoneText', { added: r.added, total: r.total }), 'good');
    } catch (e) {
      toast(t('toast.scanError'), e.message || String(e), 'bad');
    } finally { setScanning(false); }
  }, [toast, t]);

  const sync = useCallback(async (force = false, which = 'all') => {
    if (!api) return null;
    setRefreshing(true);
    try {
      const r = await api.refresh(which, force);
      setCatalog({ ts: r.ts || null, mio: r.mio || null });
      if (r.tags) setTagGroups(r.tags);
      setErrors(r.errors || {});
      if (force && r.errors && r.errors.mio) {
        toast('mod.io', r.errors.mio === 'MODIO_KEY_MISSING' ? t('toast.syncKeyHint') : r.errors.mio, 'bad');
      }
      return r;
    } catch (e) {
      toast(t('toast.syncError'), e.message || String(e), 'bad');
      return null;
    } finally { setRefreshing(false); setNow(Date.now()); }
  }, [toast, t]);

  useEffect(() => {
    const clockTimer = setInterval(() => setNow(Date.now()), 30000);
    if (!api) {
      setLoading(false);
      clearInterval(clockTimer);
      return undefined;
    }
    const offs = [
      api.on('terminal:line', (p) => setLog((l) => [...l.slice(-23), p])),
      api.on('install:progress', (p) => {
        setQueue((q) => compactQueue({ ...q, [p.key]: p }));
        if (p.phase === 'done') {
          toast(t('toast.done'), t('toast.installDone'), 'good');
          api.bootstrap().then(setConfig);
          api.checkUpdates().then((r) => setUpdates(r.updates || []));
        }
        if (p.phase === 'error') toast(t('toast.installFailed'), p.detail || t('toast.tryAgain'), 'bad');
      }),
      api.on('app:state', (c) => setConfig(c)),
      api.on('update:progress', (p) => setUpdatePercent(p.percent)),
      api.on('catalog:updated', (p) => {
        setCatalog({ ts: p.ts || null, mio: p.mio || null });
        if (p.tags) setTagGroups(p.tags);
        setErrors(p.errors || {});
        setNow(Date.now());
        setLoading(false);
      }),
    ];
    (async () => {
      try {
        const c = await api.bootstrap();
        setConfig(c);
        await sync(false);
        await scan(false);
        const u = await api.checkUpdates();
        setUpdates(u.updates || []);
      } catch (e) {
        toast(t('toast.bootError'), e.message || String(e), 'bad');
      } finally { setLoading(false); }
    })();
    return () => { clearInterval(clockTimer); offs.forEach((f) => f && f()); };
  }, [sync, scan, toast, t]);

  useEffect(() => {
    if (!config || !api) return undefined;
    const sec = Math.max(30, Number(config.refreshSeconds) || 120);
    const id = setInterval(async () => {
      await sync(false);
      const u = await api.checkUpdates();
      setUpdates(u.updates || []);
    }, sec * 1000);
    return () => clearInterval(id);
  }, [config && config.refreshSeconds, sync]);

  useEffect(() => {
    if (!config || !api || loading || !catalog.ts) return;
    const all = [...(catalog.ts.items || []), ...((catalog.mio && catalog.mio.items) || [])];
    if (!all.length) return;
    const seen = config.firstSeen || {};
    const now = Date.now();
    if (!config.onboarded) {
      // Only genuinely recent mods are marked; no 17k-key timestamp map.
      const map = {};
      all.forEach((m) => {
        const at = Number(m.created) || 0;
        if (at > now - FIRST_SEEN_TTL) map[m.key] = at;
      });
      api.setConfig({ firstSeen: map, onboarded: true }).then(setConfig);
      return;
    }
    const fresh = all.filter((m) => !seen[m.key] && (Number(m.created) || 0) > now - FIRST_SEEN_TTL);
    if (fresh.length) {
      const map = { ...compactFirstSeen(seen, now) };
      fresh.forEach((m) => { map[m.key] = Date.now(); });
      api.setConfig({ firstSeen: compactFirstSeen(map, now) }).then(setConfig);
      if (config.notifyNew) {
        toast(t('toast.newMods'), t('toast.newModsText', { count: fresh.length }), 'cyan');
        api.notify({ title: t('toast.newMods'), body: t('toast.newModsText', { count: fresh.length }) });
      }
    }
  }, [catalog, config && config.onboarded, loading, toast, t]);

  const deferredQuery = useDeferredValue(query);

  const items = useMemo(() => {
    let arr = [];
    const subscribedIds = new Set((modioSubscribed || []).map(String));
    if (source === 'subscriptions') {
      // A dedicated mod.io view for everything this account follows, not only
      // locally installed mods. Query + sort still apply; catalog tag filters don't.
      arr = ((catalog.mio && catalog.mio.items) || []).filter((m) => subscribedIds.has(String(m.id)));
    } else {
      if (source !== 'modio' && source !== 'subscriptions' && catalog.ts) arr = arr.concat(catalog.ts.items || []);
      if (source !== 'thunderstore' && catalog.mio) arr = arr.concat(catalog.mio.items || []);
    }
    // Защита от гонки: элементы другой игры в текущем списке не показываем.
    const activeId = (config && config.activeGame) || '';
    arr = arr.filter((m) => !m.gameId || m.gameId === activeId);
    const q = deferredQuery.trim().toLowerCase();
    if (q) arr = arr.filter((m) => [m.name, m.owner, m.description, m.version, ...(m.tags || [])].join(' ').toLowerCase().includes(q));
    if (hideNsfw) arr = arr.filter((m) => !(Number(m.mature) > 0));
    if (activeTags.length && source !== 'thunderstore' && source !== 'subscriptions') arr = arr.filter((m) => (m.tags || []).some((tag) => activeTags.includes(tag)));
    const sorters = {
      new: (a, b) => (b.created || b.updated || 0) - (a.created || a.updated || 0),
      updated: (a, b) => (b.updated || b.created || 0) - (a.updated || a.created || 0),
      popular: (a, b) => (b.downloads || 0) - (a.downloads || 0),
      rating: (a, b) => (b.rating || 0) - (a.rating || 0),
      name: (a, b) => String(a.name).localeCompare(String(b.name)),
    };
    return arr.slice().sort(sorters[sort] || sorters.new);
  }, [catalog, source, deferredQuery, sort, activeTags, hideNsfw, modioSubscribed, config && config.activeGame]);

  useEffect(() => { setFeedOffset(0); }, [source, sort, deferredQuery, activeTags, hideNsfw]);
  useEffect(() => { setFeedOffset((offset) => (offset >= items.length ? Math.max(0, Math.floor((items.length - 1) / PAGE_SIZE) * PAGE_SIZE) : offset)); }, [items.length]);
  useEffect(() => {
    if (source === 'thunderstore') { setFiltersOpen(false); setActiveTags([]); }
  }, [source]);

  // Third-party translation is never started automatically. DetailPanel asks
  // for it only after an explicit user action and passes userConsent=true.
  const visibleCardsKey = items.slice(feedOffset, feedOffset + PAGE_SIZE).map((m) => m.key).join('|');
  useEffect(() => {
    if (!api) return undefined;
    const needed = items.slice(feedOffset, feedOffset + PAGE_SIZE).filter((m) => m.source === 'modio' && !screenshots[m.key]);
    if (!needed.length) return undefined;
    let cancelled = false;
    (async () => {
      const pairs = [];
      let next = 0;
      const worker = async () => {
        while (next < needed.length) {
          const m = needed[next++];
          try { const images = await api.modioImages(m.id); pairs.push([m.key, images || []]); }
          catch (_) { pairs.push([m.key, null]); }
        }
      };
      // Bounded concurrency avoids mod.io 429 bursts on large catalogs.
      await Promise.all(Array.from({ length: Math.min(4, needed.length) }, () => worker()));
      if (!cancelled && pairs.length) setScreenshots((prev) => capMap({ ...prev, ...Object.fromEntries(pairs) }));
    })();
    return () => { cancelled = true; };
  }, [visibleCardsKey, feedOffset]);

  const installed = config && config.installed ? config.installed : {};
  const games = (config && config.games) || [];
  const activeGameId = (config && config.activeGame) || '';
  // Game artwork/screenshot caches are per-game; release them when switching.
  useEffect(() => {
    setScreenshots({});
    setDescriptions({});
    clearModIconCache();
    clearCachedImageCache();
  }, [activeGameId]);
  const activeGame = games.find((g) => g.id === activeGameId) || games[0] || null;
  const modioConnected = !!(config && config.modioConnected);
  const modioSubscribedSet = useMemo(() => new Set(modioSubscribed.map(String)), [modioSubscribed]);
  const subscribedGameRef = useRef('');

  const refreshModioSubscriptions = useCallback(async (connectedOverride) => {
    const canFetch = connectedOverride === undefined ? modioConnected : connectedOverride === true;
    if (!api || !canFetch) { setModioSubscribed([]); subscribedGameRef.current = ''; return false; }
    const game = games.find((g) => g.id === activeGameId) || games[0] || {};
    if (!game.modioGameId) { setModioSubscribed([]); subscribedGameRef.current = ''; return false; }
    if (subscribedGameRef.current && subscribedGameRef.current !== activeGameId) {
      setModioSubscribed([]); subscribedGameRef.current = ''; return true;
    }
    try {
      const ids = await api.modioSubscriptions();
      const known = (Array.isArray(ids) ? ids : []).map(String);
      setModioSubscribed(known);
      subscribedGameRef.current = activeGameId;
      // Real check-endpoint truth: a live mod.io subscription API call corrects
      // the optimistic list. Only reconcile ids present in our list.
      try {
        const sub = await api.modioIsSubscribed(game.modioGameId, known[0]);
        if (sub && sub !== undefined && !known.includes(sub)) {
          setModioSubscribed((prev) => prev.map((x) => x === known[0] ? sub : x));
        }
      } catch (_) { /* keep optimistic list on check-endpoint failure */ }
      return true;
    } catch (_) {
      // Transient mod.io failures (including 429) must not erase last-known state.
      return false;
    }
  }, [modioConnected, activeGameId, games]);

  useEffect(() => { refreshModioSubscriptions(); }, [refreshModioSubscriptions, activeGameId, catalog.mio]);

  const themeStyle = useGameTheme(activeGame && activeGame.icon, activeGame, activeGameId);
  const updateMap = useMemo(() => {
    const out = {};
    (updates || []).forEach((u) => { out[u.key] = u.to; });
    return out;
  }, [updates]);
  const seen = config && config.firstSeen ? config.firstSeen : {};
  const DAY = 24 * 60 * 60 * 1000;
  // «Новое» = недавно появилось в каталоге или впервые замечено приложением.
  const isNew = (m) => ((m.created || 0) > 0 && now - m.created < DAY) || (!!seen[m.key] && now - seen[m.key] < DAY);
  const newCount = items.filter(isNew).length;
  const tsCount = catalog.ts ? (catalog.ts.items || []).length : 0;
  const mioCount = catalog.mio ? (catalog.mio.items || []).length : 0;
  const installedList = Object.values(installed)
    .filter((r) => (r.gameId || 'bonelab') === activeGameId)
    .sort((a, b) => (b.installedAt || 0) - (a.installedAt || 0));
  const installedSig = installedList.map((r) => r.key).join('|');
  const filteredInstalled = installedList.filter((r) => !installedQuery
    || [r.name, r.owner, r.source, r.version].join(' ').toLowerCase().includes(installedQuery.toLowerCase()));
  useEffect(() => { setInstalledOffset(0); }, [installedQuery, view]);
  useEffect(() => { setInstalledOffset((offset) => (offset >= filteredInstalled.length ? Math.max(0, Math.floor((filteredInstalled.length - 1) / PAGE_SIZE) * PAGE_SIZE) : offset)); }, [filteredInstalled.length]);
  // Размеры считаем только для выбранной игры. Иначе install:sizes без ключей
  // возвращает сумму по всем играм и цифра не меняется при переключении.
  useEffect(() => {
    if (!api || view !== 'installed' || !installedList.length) {
      setSizeInfo({ sizes: {}, total: 0 });
      return;
    }
    const keys = installedList.map((r) => r.key);
    let cancelled = false;
    api.sizes(keys).then((info) => {
      if (cancelled) return;
      const sizes = (info && info.sizes) || {};
      setSizeInfo({ sizes, total: keys.reduce((sum, key) => sum + (Number(sizes[key]) || 0), 0) });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [view, activeGameId, installedSig]);
  const activeJobs = Object.values(queue).filter((v) => !['done', 'error', 'canceled'].includes(v.phase)).length;
  const hasModioKeyOrLogin = !!(config && (config.apiKeySet || config.modioConnected));
  const rawMioError = errors.mio;
  // An API key is enough for reading. Never turn "not logged in" into a
  // blocking mod.io error for people who deliberately use read-only mode.
  const mioError = !config || !hasModioKeyOrLogin
    ? 'MODIO_KEY_MISSING'
    : rawMioError === 'MODIO_KEY_MISSING' ? null
      : rawMioError === 'MODIO_LOGIN_REQUIRED' && !!(config && config.apiKeySet) ? null : rawMioError;
  const mioErrorDetail = mioError && errors.mioDetail ? String(errors.mioDetail) : '';
  const mioNoticeText = mioError === 'MODIO_KEY_MISSING' ? t('mio.keyMissing')
    : mioErrorDetail || (mioError === 'MODIO_GAME_UNAVAILABLE' ? t('mio.gameUnavailable') : `mod.io: ${mioError}`);

  const melonMod = useMemo(() => {
    const list = (catalog.ts && catalog.ts.items) || [];
    return list.find((m) => /^LavaGang-MelonLoader$/i.test(m.fullName || '')) || null;
  }, [catalog.ts]);

  const installMelonLoader = () => {
    if (melonMod) doInstall(melonMod);
    else toast(t('melon.notFound'), '', 'bad');
  };

  const doInstall = useCallback(async (mod) => {
    if (!api) return;
    setTrayOpen(true);
    try {
      const r = await api.install(mod.source, mod.key);
      if (!r || !r.ok) toast(t('toast.installFailed'), (r && r.error) || t('toast.tryAgain'), 'bad');
      else {
        // mod.io installs also attempt a subscription in the main process when
        // logged in. Re-read actual state instead of assuming it succeeded.
        await refreshModioSubscriptions();
      }
    } catch (e) {
      toast(t('toast.installFailed'), e.message || String(e), 'bad');
    }
  }, [toast, t, refreshModioSubscriptions]);

  const updateAll = useCallback(async () => {
    if (!api || !updates.length) return;
    setTrayOpen(true);
    let done = 0;
    let failed = 0;
    let canceled = 0;
    for (const item of updates) {
      try {
        const r = await api.install('all', item.key);
        if (r && r.ok) done++;
        else if (r && r.canceled) canceled++;
        else failed++;
      } catch (_) { failed++; }
    }
    if (done > 0) toast(t('toast.updatesDone'), t('toast.updatesDoneText', { count: done }), 'good');
    if (failed > 0) toast(t('toast.updateError'), `${failed}/${updates.length}: ${t('toast.tryAgain')}`, 'bad');
    if (canceled > 0) toast(t('tray.canceled'), String(canceled), 'info');
    await refreshModioSubscriptions();
  }, [updates, toast, t, refreshModioSubscriptions]);

  const removeAllModio = useCallback(async () => {
    if (!api) return;
    const keys = Object.values(installed).filter((r) => r.source === 'modio').map((r) => r.key);
    if (!keys.length) { setConfirmRemove(false); return; }
    const r = await api.removeMany(keys);
    setConfirmRemove(false);
    setSelected(null);
    toast(t('toast.done'), t('toast.removedModio', { count: r.removed }), 'good');
  }, [installed, toast, t]);

  const doUninstall = async (key) => {
    if (!api) return;
    try {
      const r = await api.uninstall(key);
      if (!r || !r.ok) toast(t('toast.error'), (r && r.error) || t('toast.tryAgain'), 'bad');
      else { setSelected(null); toast(t('toast.modRemoved'), t('toast.filesDeleted'), 'good'); }
    } catch (e) { toast(t('toast.error'), e.message || String(e), 'bad'); }
  };

  const doToggle = async (key) => {
    if (!api) return;
    try {
      const r = await api.toggle(key);
      if (!r || r.ok === false) toast(t('toast.error'), (r && r.error) || t('toast.tryAgain'), 'bad');
      else toast(r.enabled ? t('toast.modOn') : t('toast.modOff'), t('toast.stateChanged'), 'info');
    } catch (e) { toast(t('toast.error'), e.message || String(e), 'bad'); }
  };

  const toggleAllMods = async (enabled) => {
    if (!api) return;
    try {
      const r = await api.toggleAll(enabled);
      if (!r || !r.ok) toast(t('toast.error'), (r && r.error) || t('toast.tryAgain'), 'bad');
      else toast(enabled ? t('toast.allOn') : t('toast.allOff'), t('installed.changedCount', { count: r.changed }), 'info');
    } catch (e) { toast(t('toast.error'), e.message || String(e), 'bad'); }
  };

  const detectAsset = async () => {
    if (!api) return;
    const r = await api.detectAsset();
    setConfig(r.config);
    toast(r.found ? t('toast.pathFound') : t('toast.pathNotFound'), r.found || t('toast.pickManually'), r.found ? 'good' : 'bad');
  };

  const applyProfile = async (id) => {
    if (!api) return;
    const r = await api.profilesApply(id);
    if (!r.ok) toast(t('toast.error'), r.error, 'bad');
    else toast(t('profiles.applied'), t('profiles.appliedText', { count: r.changed }), 'good');
  };

  const createProfile = async () => {
    if (!api) return;
    const name = profileName.trim() || t('profiles.defaultName', { n: ((config && config.profiles) || []).length + 1 });
    const mods = installedList.filter((r) => !r.disabled).map((r) => r.key);
    const r = await api.profilesSave({ name, mods });
    if (r.ok) { setProfileName(''); toast(t('profiles.created'), name, 'good'); }
  };

  const deleteProfile = async (id) => {
    if (!api) return;
    await api.profilesDelete(id);
    toast(t('profiles.deleted'), '', 'info');
  };

  // The main process pushes the live Thunderstore + mod.io game list once the
  // background refresh finishes; the library is already usable with the fast list.
  useEffect(() => {
    if (!api || typeof api.on !== 'function') return undefined;
    return api.on('games:sources-updated', (list) => {
      if (Array.isArray(list) && list.length) setGamesList(list);
    });
  }, []);

  const openGamePicker = useCallback(() => {
    setGamePicker(true);
    setGamesVisible(60);
  }, []);

  const openLibrary = useCallback(() => {
    setView('library');
    setGamePicker(false);
  }, []);

  // Load the game list lazily whenever the Games screen is visible — including
  // when the last opened tab was restored on startup (which used to leave the
  // library stuck on skeletons until the user clicked "Games" again).
  useEffect(() => {
    if (!api || gamesList) return undefined;
    if (view !== 'library' && !gamePicker) return undefined;
    let cancelled = false;
    setGamesLoading(true);
    api.gamesSources()
      .then((list) => { if (!cancelled && Array.isArray(list) && list.length) setGamesList(list); })
      .catch(() => { /* offline fallback stays available */ })
      .finally(() => { if (!cancelled) setGamesLoading(false); });
    return () => { cancelled = true; };
  }, [view, gamePicker, !!gamesList]);

  const selectGame = async (entry, added, keepView = false) => {
    if (!api) return;
    setGamePicker(false);
    if (!keepView) setView('feed');
    // Сразу чистим список: моды предыдущей игры не должны мелькать.
    setCatalog({ ts: null, mio: null });
    setActiveTags([]);
    setSource('all');
    try {
      const next = added ? await api.gamesSelect(added.id) : await api.gamesAdd(entry);
      setConfig(next);
      setSelected(null);
      setActiveTags([]);
      setSource('all');
      await sync(false);
      await scan(false);
      toast(t('games.switched'), entry.name, 'good');
    } catch (e) {
      toast(t('toast.error'), e.message || String(e), 'bad');
    }
  };

  const removeGame = async (game) => {
    if (!api) return;
    try {
      const next = await api.gamesRemove(game.id);
      setConfig(next);
      if (activeGameId === game.id) { setCatalog({ ts: null, mio: null }); setView('library'); }
      toast(t('toast.done'), `${game.name} · ${t('games.removed')}`, 'info');
    } catch (e) {
      toast(t('toast.error'), e.message || String(e), 'bad');
    }
  };

  const openFolder = async (rec) => {
    if (!api) return;
    const p = rec && rec.kind === 'asset' ? config.assetModsFolder : config.gameFolder;
    const ok = await api.openPath(p);
    if (!ok) toast(t('common.folder'), t('toast.folderError'), 'bad');
  };

  const openUrl = async (url) => {
    if (!url || !api) return;
    const ok = await api.openExternal(url);
    if (!ok) toast('Link', t('toast.linkError'), 'bad');
  };

  const changeConfig = async (patch) => {
    if (!api) return;
    setConfig(await api.setConfig(patch));
  };

  const panelDrag = useRef(null);

  useEffect(() => {
    if (!config) return;
    setRailWidth(Math.min(280, Math.max(96, Math.round(Number(config.railWidth) || 96))));
    setHeroHeight(Math.min(240, Math.max(112, Math.round(Number(config.heroHeight) || 144))));
  }, [config && config.railWidth, config && config.heroHeight]);

  useEffect(() => {
    const move = (event) => {
      const drag = panelDrag.current;
      if (!drag) return;
      event.preventDefault();
      const delta = drag.key === 'railWidth' ? event.clientX - drag.x : event.clientY - drag.y;
      const next = Math.min(drag.max, Math.max(drag.min, Math.round(drag.start + delta)));
      drag.value = next;
      drag.set(next);
    };
    const stop = () => {
      const drag = panelDrag.current;
      if (!drag) return;
      panelDrag.current = null;
      document.body.classList.remove('panel-resizing');
      if (api) api.setConfig({ [drag.key]: drag.value }).then(setConfig).catch(() => {});
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, []);

  const startPanelDrag = (event, key, min, max, setter) => {
    event.preventDefault();
    event.stopPropagation();
    const start = key === 'railWidth' ? railWidth : heroHeight;
    panelDrag.current = { key, min, max, start, value: start, x: event.clientX, y: event.clientY, set: setter };
    document.body.classList.add('panel-resizing');
  };

  const setModioSubscription = useCallback(async (mod, subscribed) => {
    if (!api || !mod || mod.source !== 'modio') return;
    if (!modioConnected) {
      // Read-only API-key users are not in an error state. Open the login
      // section so they can connect OAuth when they want to change subscriptions.
      setSettings(true);
      toast('mod.io', t('modio.loginRequired'), 'bad');
      return;
    }
    const id = String(mod.id || '').trim();
    if (!id) { toast(t('toast.error'), 'MODIO_MOD_ID_MISSING', 'bad'); return; }
    const wasSubscribed = modioSubscribedSet.has(id);
    const setSubscriptionState = (on) => setModioSubscribed((prev) => {
      const list = prev.map(String).filter((x) => x !== id);
      return on ? [...list, id] : list;
    });
    const restoreKnownState = () => setSubscriptionState(wasSubscribed);

    // Optimistic immediate feedback; server truth replaces it when reachable.
    setSubscriptionState(subscribed);
    try {
      const result = await (subscribed ? api.modioSubscribe(id) : api.modioUnsubscribe(id));
      if (result && !result.ok && result.error === 'MODIO_LOGIN_REQUIRED') {
        restoreKnownState();
        setSettings(true);
        await refreshModioSubscriptions();
        return;
      }
      if (!result || !result.ok) throw new Error((result && result.error) || t('toast.tryAgain'));
      toast(t('toast.done'), subscribed ? t('modio.subscribed') : t('modio.unsubscribed'), 'good');
      await refreshModioSubscriptions();
    } catch (e) {
      restoreKnownState();
      if (e && e.message === 'MODIO_LOGIN_REQUIRED') {
        setSettings(true);
        await refreshModioSubscriptions();
        return;
      }
      toast(t('toast.error'), e.message || String(e), 'bad');
      await refreshModioSubscriptions(); // when available, server truth wins; on failure restored known state stays
    }
  }, [modioConnected, modioSubscribedSet, refreshModioSubscriptions, toast, t]);

  const toggleModioSubscription = useCallback(async (mod) => {
    if (!api || !mod || mod.source !== 'modio') return;
    await setModioSubscription(mod, !modioSubscribedSet.has(String(mod.id)));
  }, [api, modioSubscribedSet, setModioSubscription]);

  // A successful account login is final as soon as the token is stored.
  // Subscriptions and the catalog are refreshed independently so a slow or
  // broken mod.io endpoint can never make the login look like it failed.
  const afterModioLogin = useCallback((result) => {
    if (result && result.config) setConfig(result.config);
    if (result && result.ok) {
      void (async () => {
        await refreshModioSubscriptions(true);
        await sync(true, 'modio');
      })().catch(() => {});
    }
    return result;
  }, [refreshModioSubscriptions, sync]);

  const modioDeviceLogin = useCallback(async (onCode) => {
    if (!api || !api.modioDeviceLogin) return { ok: false, error: 'NO_API' };
    let offCode = null;
    if (onCode) offCode = api.on('modio:device-login-code', onCode);
    try {
      return afterModioLogin(await api.modioDeviceLogin());
    } finally {
      if (offCode) offCode();
    }
  }, [afterModioLogin]);

  const modioConnectToken = useCallback(async (token) => {
    if (!api || !api.modioConnectToken) return { ok: false, error: 'NO_API' };
    try { return afterModioLogin(await api.modioConnectToken(token)); }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  }, [afterModioLogin]);

  const modioEmailRequest = useCallback(async (email) => {
    if (!api || !api.modioEmailRequest) return { ok: false, error: 'NO_API' };
    try { return await api.modioEmailRequest(email); }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  }, []);

  const modioEmailExchange = useCallback(async (code) => {
    if (!api || !api.modioEmailExchange) return { ok: false, error: 'NO_API' };
    try { return afterModioLogin(await api.modioEmailExchange(code)); }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  }, [afterModioLogin]);

  const checkModioKey = useCallback(async () => {
    if (!api || !api.modioCheckKey) return { ok: false, error: 'NO_API' };
    try { return await api.modioCheckKey(); }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  }, []);

  const modioLogout = useCallback(async () => {
    if (!api) return { ok: false, error: 'NO_API' };
    const result = await api.modioLogout();
    if (result && result.ok) setConfig(result.config);
    setModioSubscribed([]);
    subscribedGameRef.current = '';
    return result;
  }, []);

  useEffect(() => {
    if (!config) return;
    if (!restoredViewRef.current) {
      restoredViewRef.current = true;
      if (config.activeGame && ['library', 'feed', 'installed'].includes(config.lastView)) {
        setView(config.lastView);
        return;
      }
    }
    if (!config.activeGame) setView('library');
  }, [!!config]);

  useEffect(() => {
    if (!config || !restoredViewRef.current) return;
    if (config.lastView !== view) changeConfig({ lastView: view });
  }, [view, !!config]);

  const browse = async (which) => {
    if (!api) return;
    const gameName = String((activeGame && activeGame.name) || '').trim() || t('games.title');
    const title = which === 'gameFolder'
      ? t('toast.pickGameFolder', { game: gameName })
      : t('toast.pickAssetFolder', { game: gameName });
    const p = await api.pickFolder(title);
    if (p) await changeConfig({ [which]: p });
  };

  const detect = async () => {
    if (!api) return;
    const r = await api.detectGame();
    setConfig(r.config);
    toast(r.found ? t('toast.pathFound') : t('toast.pathNotFound'), r.found || t('toast.pickManually'), r.found ? 'good' : 'bad');
  };

  const launch = async () => {
    if (!api) return;
    const r = await api.launchGame();
    const gameName = String((activeGame && activeGame.name) || (config && config.activeGameName) || '').trim()
      || t('header.launch');
    if (!r.ok) toast(t('toast.launchFailed'), r.error, 'bad');
    else {
      toast(t('toast.launching'), t('toast.launched', { game: gameName }), 'good');
      setLaunchOverlay(gameName);
      setTimeout(() => setLaunchOverlay(''), 2600);
    }
  };

  const checkAppUpdate = useCallback(async (announce = false) => {
    if (!api) return;
    try {
      const r = await api.updaterCheck();
      if (r.ok && r.newer) {
        setAppUpdate(r);
        toast(t('toast.updateAvailable'), t('toast.updateVersion', { version: r.latest }), 'cyan');
      } else if (announce) {
        toast(t('toast.updateCheck'), r.ok ? t('toast.updateCurrent') : (r.reason || t('toast.updateError')), r.ok ? 'good' : 'bad');
      }
    } catch (e) {
      if (announce) toast(t('toast.updateError'), e.message || String(e), 'bad');
    }
  }, [toast, t]);

  const installAppUpdate = useCallback(async () => {
    if (!api || !appUpdate) return;
    setUpdateBusy(true);
    setUpdatePercent(-1);
    try {
      const r = await api.updaterInstall();
      if (!r.ok) toast(t('toast.updateError'), r.error, 'bad');
    } catch (e) {
      toast(t('toast.updateError'), e.message || String(e), 'bad');
    } finally {
      setUpdateBusy(false);
    }
  }, [appUpdate, toast, t]);

  useEffect(() => {
    if (config) checkAppUpdate();
  }, [!!config, checkAppUpdate]);

  useEffect(() => {
    const onVis = () => document.body.classList.toggle('app-idle', document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (!e.ctrlKey && !e.metaKey) {
        if (e.key === 'Escape') { setSelected(null); setSettings(false); setFiltersOpen(false); }
        return;
      }
      const k = String(e.key || '').toLowerCase();
      if (k === 'k') { e.preventDefault(); setView('feed'); setTimeout(() => document.querySelector('.search input')?.focus(), 30); }
      if (k === ',') { e.preventDefault(); setSettings(true); }
      if (k === 'r') { e.preventDefault(); sync(true); }
      if (k === 'l') { e.preventDefault(); launch(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sync, launch]);

  const selectedFromCatalog = selected ? findByKey(selected, catalog) : null;
  const selectedRec = installed[selected] || null;
  // Installed-only mods (not present in the current catalog snapshot) still open
  // the same detail sheet, built from the local install record.
  const selectedMod = selectedFromCatalog || (selectedRec ? { ...selectedRec, key: selectedRec.key || selected, tags: selectedRec.tags || [], dependencies: selectedRec.dependencies || [] } : null);

  return (
    <div className={`app-shell ${config && config.motion === 'off' ? 'motion-off' : config && config.motion === 'calm' ? 'motion-calm' : ''}`} style={{ ...themeStyle, '--rail': `${railWidth}px`, '--hero-h': `${heroHeight}px` }}>
      <div className="ambient ambient-a" /><div className="ambient ambient-b" /><div className="ambient ambient-c" />
      <div className="hero-scan" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      <nav className="app-rail" aria-label="Navigation">
        <div className="rail-logo" title="MOD TERMINAL"><Icon name="logo" size={22} /></div>
        <div className="rail-nav">
          <button className={view === 'library' ? 'on' : ''} onClick={openLibrary} title={t('nav.library')}>
            <Icon name="grid" size={19} /><span>{t('nav.library')}</span>
          </button>
          <button className={view === 'feed' ? 'on' : ''} onClick={() => setView('feed')} disabled={!activeGameId} title={t('nav.mods')}>
            <Icon name="bolt" size={19} /><span>{t('nav.mods')}</span>
          </button>
          <button className={view === 'installed' ? 'on' : ''} onClick={() => setView('installed')} title={t('nav.installed')}>
            <Icon name="box" size={19} /><span>{t('nav.installed')}</span>
            {installedList.length > 0 && <em>{installedList.length}</em>}
          </button>
        </div>
        <div className="rail-bottom">
          <button onClick={() => setTrayOpen(!trayOpen)} title={t('header.downloads')}>
            <Icon name="download" size={19} /><span>{t('header.downloads')}</span>
            {activeJobs > 0 && <em>{activeJobs}</em>}
          </button>
          <button onClick={() => setSettings(true)} title={t('header.settings')}>
            <Icon name="settings" size={19} /><span>{t('header.settings')}</span>
          </button>
        </div>
        <div className="panel-grip rail-grip" onPointerDown={(e) => startPanelDrag(e, 'railWidth', 96, 280, setRailWidth)} title={t('settings.railWidth')} aria-label={t('settings.railWidth')} />
      </nav>

      <header className="masthead">
        <div className="mast-brand"><span className="mast-mark"><Icon name="logo" size={20} /></span><b>MOD TERMINAL</b></div>
        <nav className="mast-nav">
          <button className={view === 'library' ? 'on' : ''} onClick={openLibrary}>{t('nav.library')}</button>
          <button className={view === 'feed' ? 'on' : ''} onClick={() => setView('feed')} disabled={!activeGameId}>{t('nav.mods')}</button>
          <button className={view === 'installed' ? 'on' : ''} onClick={() => setView('installed')}>{t('nav.installed')}{installedList.length > 0 && <em>{installedList.length}</em>}</button>
        </nav>
        <div className="mast-actions">
          {appUpdate && <button className="mast-pill mint" onClick={() => setAppUpdate(appUpdate)}>{t('header.manager', { version: appUpdate.latest })}</button>}
          {updates.length > 0 && <button className="mast-pill" onClick={() => setView('feed')}>{t('header.updates', { count: updates.length })}</button>}
          <span className="mast-status"><i />{refreshing ? t('header.refreshing') : t('header.online')}</span>
          <button className="mast-icon rail-dup" onClick={() => setTrayOpen(!trayOpen)} title={t('header.downloads')}><Icon name="download" size={18} />{activeJobs > 0 && <em>{activeJobs}</em>}</button>
          <button className="mast-icon rail-dup" onClick={() => setSettings(true)} title={t('header.settings')}><Icon name="settings" size={18} /></button>
          <button className="mast-support" onClick={() => openUrl('https://dalink.to/pumsamm')}><Icon name="heart" size={13} />{t('donate.button')}</button>
          <button className="mast-launch" onClick={launch}><Icon name="launch" size={15} />{t('header.launch')}</button>
        </div>
      </header>

      <section className="hero" key={activeGameId || view}>
        <div className="panel-grip hero-grip" onPointerDown={(e) => startPanelDrag(e, 'heroHeight', 112, 240, setHeroHeight)} title={t('settings.heroHeight')} aria-label={t('settings.heroHeight')} />
        <div className="hero-art" /><div className="hero-veil" /><div className="hero-mesh" />
        <div className="hero-orbits"><i /><i /><i /></div>
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-kicker"><i />{t('games.kicker')} / {String(Math.max(1, games.findIndex((g) => g.id === activeGameId) + 1)).padStart(2, '0')}</span>
            <h1 className="hero-title">
              {view === 'library'
                ? <AccentTitle text={t('nav.library')} />
                : view === 'feed'
                  ? <AccentTitle text={t('hero.titleFor', { game: activeGame ? activeGame.name : t('games.title') })} />
                  : <AccentTitle text={t('installed.title')} />}
            </h1>
            <p className="hero-text">{view === 'library' ? t('library.text') : view === 'feed' ? t('hero.text') : t('installed.text')}</p>
            {view !== 'library' && <div className="hero-chips">
              {activeGame && activeGame.tsCommunity && <span>Thunderstore</span>}
              {activeGame && activeGame.modioGameId && <span>mod.io</span>}
              {activeGame && activeGame.loader && <span>{activeGame.loader}</span>}
              <span className={config && config.gameFolder ? '' : 'missing'}>{config && config.gameFolder ? t('settings.gameFolder') : t('toast.pickManually')}</span>
            </div>}
          </div>
          <div className="hero-foot">
            <div className="hero-stats">
              {view === 'library' ? (
                <>
                  <div><b>{(gamesList || []).length || games.length}</b><span>{t('games.title')}</span></div>
                  <div><b>{(gamesList || []).filter((g) => g.tsCommunity).length}</b><span>Thunderstore</span></div>
                  <div><b>{(gamesList || []).filter((g) => g.modioGameId).length}</b><span>mod.io</span></div>
                </>
              ) : (
                <>
                  <div><b>{tsCount + mioCount}</b><span>{t('hero.statCatalog')}</span></div>
                  <div><b>{newCount}</b><span>{t('hero.statNew')}</span></div>
                  <div><b>{installedList.length}</b><span>{t('hero.statInstalled')}</span></div>
                </>
              )}
            </div>
            {view !== 'library' && <div className="game-strip">
              {games.slice(0, 15).map((g) => (
                <div key={g.id} className={`strip-card ${g.id === activeGameId ? 'on' : ''}`} style={{ '--art': g.icon ? `url("${g.icon}")` : 'none' }}>
                  <button className="strip-open" onClick={() => selectGame(g, g, true)} title={g.name}>
                    <span className="strip-art"><ModIcon mod={{ icon: g.icon, name: g.name, key: g.id }} /></span>
                    <span className="strip-name">{g.name}</span>
                  </button>
                  <button className="strip-remove" onClick={() => removeGame(g)} title={`${t('games.remove')}: ${g.name}`}><Icon name="close" size={10} /></button>
                </div>
              ))}
              <button className="strip-add" onClick={openGamePicker} title={games.length >= 15 ? t('games.limit') : t('games.change')}>
                <Icon name="plus" size={18} />
                {games.length > 15 && <em>+{games.length - 15}</em>}
              </button>
            </div>}
          </div>
        </div>
      </section>

      <main className="feed-scroll" onScroll={(e) => setShowTop(e.currentTarget.scrollTop > 360)}>
        <div className="toolbar">
          <div className="toolbar-main">
            <div className="search"><span className="search-prefix">&gt;</span>
              <input
                value={view === 'library' ? gameQuery : view === 'feed' ? query : installedQuery}
                onChange={(e) => {
                  if (view === 'library') { setGameQuery(e.target.value); setGamesVisible(60); }
                  else if (view === 'feed') setQuery(e.target.value);
                  else setInstalledQuery(e.target.value);
                }}
                placeholder={view === 'library' ? t('games.search') : view === 'feed' ? t('search.placeholder') : t('installed.search')}
              />
              {(view === 'library' ? gameQuery : view === 'feed' ? query : installedQuery) && (
                <button onClick={() => view === 'library' ? setGameQuery('') : view === 'feed' ? setQuery('') : setInstalledQuery('')} aria-label={t('search.clear')}><Icon name="close" size={14} /></button>
              )}
            </div>
            {view === 'feed' && source === 'modio' && (
              <button className={`tool-btn ${activeTags.length || filtersOpen ? 'on' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)}>
                <Icon name="grid" size={15} />{t('filters.button')}{activeTags.length > 0 && <em>{activeTags.length}</em>}
              </button>
            )}
            {view === 'feed' && (
              <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
                {SORT_IDS.map((id) => <option value={id} key={id}>{t('sort.' + id)}</option>)}
              </select>
            )}
            {view === 'installed' && (
              <>
                <button className="tool-btn" onClick={() => scan(true)} disabled={scanning}><Icon name="refresh" size={15} />{scanning ? t('installed.scanning') : t('installed.scan')}</button>
                <button className="tool-btn" disabled={!installedList.length} onClick={() => toggleAllMods(!installedList.some((r) => !r.disabled))}><Icon name="off" size={15} />{installedList.some((r) => !r.disabled) ? t('installed.disableAll') : t('installed.enableAll')}</button>
                <button className="tool-btn danger" disabled={!installedList.some((r) => r.source === 'modio')} onClick={() => setConfirmRemove(true)}><Icon name="trash" size={15} />{t('installed.removeAllModio')}</button>
              </>
            )}
          </div>
          {view === 'feed' && (
            <div className="toolbar-tabs">
              <div className="source-tabs">
                {[
                  ['all', t('source.all'), tsCount + mioCount],
                  ...(activeGame && activeGame.tsCommunity ? [['thunderstore', t('source.thunderstore'), tsCount]] : []),
                  ...(activeGame && activeGame.modioGameId ? [['modio', t('source.modio'), mioCount]] : []),
                  ...(activeGame && activeGame.modioGameId && modioConnected ? [['subscriptions', t('modio.subscriptions'), modioSubscribed.length]] : []),
                ].map(([id, label, count]) => (
                  <button key={id} className={`source-tab ${source === id ? 'on' : ''}`} onClick={() => setSource(id)}>{label}<span>{count}</span></button>
                ))}
              </div>
              <span className="sync-note">{t('source.synced', { time: clock(catalog.ts?.at || catalog.mio?.at), seconds: config?.refreshSeconds || 120 })}</span>
            </div>
          )}
        </div>

        {view === 'library' ? (
          <section className="content library" key="view-library">
            <div className="section-head big">
              <div><span className="section-kicker">{t('games.kicker')}</span><h2>{t('games.title')}</h2></div>
              <span className="section-count mono">{String((gamesList || []).filter((g) => !gameQuery || g.name.toLowerCase().includes(gameQuery.toLowerCase())).length).padStart(2, '0')}</span>
            </div>
            {gamesLoading || !gamesList ? (
              <div className="library-grid">{Array.from({ length: 8 }, (_, i) => <div className="library-skeleton" key={i} />)}</div>
            ) : (
              <>
                <div className="library-grid">
                  {gamesList
                    .filter((g) => !gameQuery || g.name.toLowerCase().includes(gameQuery.toLowerCase()))
                    .slice(0, gamesVisible)
                    .map((g, i) => {
                      const added = games.find((x) => (g.tsCommunity && x.tsCommunity === g.tsCommunity) || (g.modioGameId && x.modioGameId === g.modioGameId));
                      return (
                        <div
                          key={g.id}
                          className={`library-card ${added && added.id === activeGameId ? 'active' : ''}`}
                          style={{ '--i': Math.min(i, 15), '--art': g.icon ? `url("${g.icon}")` : 'none' }}
                        >
                          <button className="library-open" onClick={() => selectGame(g, added)} title={gameSourcesText(g, t)}>
                            <span className="library-art"><ModIcon mod={{ icon: g.icon, name: g.name, key: g.id }} /></span>
                            <span className="library-veil" />
                            <span className="library-info">
                              <span className="library-name">{g.name}</span>
                              <span className="library-tags">{g.tsCommunity && <em>TS</em>}{g.modioGameId && <em>MIO</em>}{added && <b><Icon name="check" size={10} /></b>}</span>
                            </span>
                          </button>
                          {added && (
                            <button className="library-remove" onClick={() => removeGame(added)} title={`${t('games.remove')}: ${added.name}`}>
                              <Icon name="close" size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                </div>
                {gamesList.filter((g) => !gameQuery || g.name.toLowerCase().includes(gameQuery.toLowerCase())).length > gamesVisible && (
                  <div className="load-more"><button className="tool-btn" onClick={() => setGamesVisible((v) => v + 60)}>{t('games.showMore')}</button></div>
                )}
                <p className="hint-text game-hint">{t('games.hint')}</p>
              </>
            )}
          </section>
        ) : view === 'feed' ? (
          <section className="content" key="view-feed">
            {filtersOpen && source === 'modio' && (
              <div className="filter-panel">
                <div className="filter-head">
                  <div><Icon name="grid" size={15} /><b>{t('filters.title')}</b><span>{t('filters.subtitle')}</span></div>
                  <button className="link-btn" onClick={() => setActiveTags([])}>{t('filters.reset')}</button>
                </div>
                <div className="filter-group">
                  <span className="filter-title">{t('filters.content')}</span>
                  <div className="filter-chips"><button className={`tag-chip ${hideNsfw ? 'on' : ''}`} onClick={() => setHideNsfw(!hideNsfw)}>{t('filters.hideNsfw')}</button></div>
                </div>
                {tagGroups.filter((g) => !g.hidden && g.tags && g.tags.length).map((g) => (
                  <div className="filter-group" key={g.name}>
                    <span className="filter-title">{tagLabel(g.name)}</span>
                    <div className="filter-chips">
                      {g.tags.map((tag) => {
                        const isOn = activeTags.includes(tag);
                        const count = g.tag_count_map && g.tag_count_map[tag];
                        return <button key={tag} className={`tag-chip ${isOn ? 'on' : ''}`} onClick={() => setActiveTags((prev) => isOn ? prev.filter((x) => x !== tag) : [...prev, tag])}>{tagLabel(tag)}{count ? <span>{formatCount(count)}</span> : null}</button>;
                      })}
                    </div>
                  </div>
                ))}
                {!tagGroups.length && <p className="hint-text">{t('filters.empty')}</p>}
              </div>
            )}

            {updates.length > 0 && <div className="notice"><span className="notice-label">UPDATE</span><span>{t('updates.available', { count: updates.length })}</span><button className="text-btn" onClick={updateAll}>{t('updates.updateAll')}</button></div>}
            {mioError && (
              <div className="notice">
                <span className="notice-label">mod.io</span>
                <span>{mioNoticeText}</span>
                <button className="text-btn" onClick={() => setSettings(true)}>{t('mio.openSettings')}</button>
              </div>
            )}
            {activeGame && activeGame.tsCommunity && melonMod && config && config.gameFolder && !config.melonLoader && (
              <div className="notice"><span className="notice-label">MELONLOADER</span><span>{t('melon.text')}</span><button className="text-btn" onClick={installMelonLoader}>{t('melon.install')}</button></div>
            )}

            {loading ? (
              <div className="card-grid">{Array.from({ length: 8 }, (_, i) => <div className="card-skeleton" key={i} style={{ '--i': i }}><i /><b /><b /><b /></div>)}</div>
            ) : items.length ? (
              <>
                <div className="section-head big">
                  <div><span className="section-kicker">{source === 'subscriptions' ? 'mod.io' : t('catalog.eyebrow')}</span><h2>{source === 'subscriptions' ? t('modio.subscriptions') : t('nav.mods')}</h2></div>
                  <span className="section-count mono">{String(items.length).padStart(2, '0')}</span>
                </div>
                {source === 'subscriptions' && <p className="subscriptions-hint">{t('modio.subscriptionsHint')}</p>}
                <div className="card-grid" key={`feed-${feedOffset}`}>
                  {items.slice(feedOffset, feedOffset + PAGE_SIZE).map((m, i) => (
                    <ModCard
                      key={m.key}
                      index={i}
                      mod={m}
                      description={descriptions[m.key]}
                      screenshots={screenshots[m.key] || m.screenshots || []}
                      onOpenGallery={openGallery}
                      installed={installed[m.key]}
                      isNew={isNew(m)}
                      queue={queue[m.key]}
                      update={updateMap[m.key]}
                      onSelect={(x) => setSelected(x.key)}
                      onInstall={doInstall}
                      subscribed={m.source === 'modio' && modioSubscribedSet.has(String(m.id))}
                      onToggleModioSubscription={toggleModioSubscription}
                      t={t}
                    />
                  ))}
                </div>
                {(feedOffset > 0 || feedOffset + PAGE_SIZE < items.length) && (
                  <div className="load-more pagination">
                    {feedOffset > 0 && (
                      <button className="tool-btn" onClick={() => { setFeedOffset((v) => Math.max(0, v - PAGE_SIZE)); scrollFeedTop(); }}>
                        <Icon name="chevron" size={14} />{t('feed.prev')}
                      </button>
                    )}
                    <span className="pagination-label">{t('feed.page', { page: Math.floor(feedOffset / PAGE_SIZE) + 1, total: Math.ceil(items.length / PAGE_SIZE) })}</span>
                    {feedOffset + PAGE_SIZE < items.length && (
                      <button className="tool-btn" onClick={() => { setFeedOffset((v) => v + PAGE_SIZE); scrollFeedTop(); }}>
                        {t('feed.next')}<Icon name="chevron" size={14} />
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : source === 'subscriptions' && modioSubscribed.length === 0 ? (
              <div className="empty"><div className="empty-icon"><Icon name="check" size={28} /></div><h3>{t('modio.subscriptions')}</h3><p>{t('modio.noSubscriptions')}</p><button className="tool-btn" onClick={() => setSource('modio')}>{t('source.modio')}</button></div>
            ) : source === 'subscriptions' ? (
              <div className="empty"><div className="empty-icon"><Icon name="search" size={28} /></div><h3>{t('modio.subscriptions')}</h3><p>{t('empty.text')}</p><button className="tool-btn" onClick={() => setQuery('')}>{t('empty.reset')}</button></div>
            ) : (
              <div className="empty"><div className="empty-icon"><Icon name="search" size={28} /></div><h3>{t('empty.title')}</h3><p>{t('empty.text')}</p><button className="tool-btn" onClick={() => { setQuery(''); setSource('all'); }}>{t('empty.reset')}</button></div>
            )}
          </section>
        ) : (
          <section className="content" key="view-installed">
            {installedList.length === 0 ? (
              <div className="empty"><div className="empty-icon"><Icon name="box" size={28} /></div><h3>{t('installed.emptyTitle')}</h3><p>{t('installed.emptyText')}</p><button className="tool-btn" onClick={() => setView('feed')}>{t('installed.emptyCta')}</button></div>
            ) : (
              <>
                <div className="summary-grid">
                  <div className="summary-card"><b>{installedList.length}</b><span>{t('installed.sumInstalled')}</span></div>
                  <div className="summary-card"><b>{formatBytes(sizeInfo.total || 0, t)}</b><span>{t('installed.sumSize')}</span></div>
                  <div className="summary-card"><b>{installedList.filter((r) => r.source === 'modio').length}</b><span>{t('installed.sumModio')}</span></div>
                  <div className="summary-card"><b>{installedList.filter((r) => r.source === 'thunderstore').length}</b><span>{t('installed.sumTs')}</span></div>
                </div>
                <div className="profile-bar">
                  <div className="profile-chips">
                    <span className="profile-label"><Icon name="grid" size={13} />{t('profiles.title')}</span>
                    {((config && config.profiles) || []).filter((p) => (p.gameId || 'bonelab') === activeGameId).map((p) => (
                      <button key={p.id} className={`profile-chip ${config.activeProfile === p.id ? 'on' : ''}`} onClick={() => applyProfile(p.id)} title={p.name}>{p.name}<em>{p.mods.length}</em><i onClick={(e) => { e.stopPropagation(); deleteProfile(p.id); }}>×</i></button>
                    ))}
                    {!((config && config.profiles) || []).length && <span className="profile-hint">{t('profiles.hint')}</span>}
                  </div>
                  <div className="profile-actions">
                    <input className="profile-input" value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder={t('profiles.namePlaceholder')} />
                    <button className="tool-btn" onClick={createProfile}><Icon name="plus" size={14} />{t('profiles.create')}</button>
                  </div>
                </div>
                <div className="section-head big"><div><span className="section-kicker">{activeGame ? activeGame.name : ''}</span><h2>{t('installed.title')}</h2></div><span className="section-count mono">{String(filteredInstalled.length).padStart(2, '0')}</span></div>
                <div className="card-grid" key={`installed-${installedOffset}`}>
                  {filteredInstalled.slice(installedOffset, installedOffset + PAGE_SIZE).map((r, i) => (
                    <article className={`mod-card installed-card clickable ${r.disabled ? 'off' : ''}`} key={r.key} style={{ '--i': Math.min(i, 15) }} onClick={() => setSelected(r.key)} title={t('detail.head')}>
                      <div className="card-cover"><ModIcon mod={r} /><div className="cover-shade" /><span className={`cover-badge ${r.source === 'modio' ? 'blue' : ''}`}>{r.source === 'modio' ? 'mod.io' : 'Thunderstore'}</span>{r.detected && <span className="cover-badge fresh">{t('installed.found')}</span>}<span className="cover-count">{formatBytes(sizeInfo.sizes[r.key] || r.bytes || 0, t)}</span></div>
                      <div className="card-body"><h3 className="card-title">{r.name}</h3><p className="card-by">{r.owner || '—'}</p><div className="card-tags"><span>{t('installed.version', { version: r.version || '—' })}</span><span className={r.disabled ? 'state-off' : 'state-on'}>{r.disabled ? t('installed.disabled') : t('installed.active')}</span></div></div>
                      <div className="card-actions" onClick={(e) => e.stopPropagation()}>
                        <button className="mini-btn" onClick={() => doToggle(r.key)} title={r.disabled ? t('common.enable') : t('common.disable')}><Icon name="off" size={14} />{r.disabled ? t('common.enable') : t('common.disable')}</button>
                        {r.source === 'modio' && (() => {
                          const subscribed = modioSubscribedSet.has(String(r.id));
                          const label = subscribed ? t('modio.unsubscribe') : t('modio.subscribe');
                          return (
                            <button
                              className={`mini-btn modio-unsubscribe ${subscribed ? 'on' : ''}`}
                              onClick={() => setModioSubscription({ ...r, source: 'modio', id: r.id }, !subscribed)}
                              title={label}
                            >
                              <Icon name={subscribed ? 'close' : 'plus'} size={14} />{label}
                            </button>
                          );
                        })()}
                        <button className="mini-btn" onClick={() => openFolder(r)} title={t('common.folder')}><Icon name="folder" size={14} />{t('common.folder')}</button>
                        <button className="mini-btn danger" onClick={() => doUninstall(r.key)} title={t('common.delete')}><Icon name="trash" size={14} /></button>
                      </div>
                    </article>
                  ))}
                </div>
                {(installedOffset > 0 || installedOffset + PAGE_SIZE < filteredInstalled.length) && (
                  <div className="load-more pagination">
                    {installedOffset > 0 && (
                      <button className="tool-btn" onClick={() => { setInstalledOffset((v) => Math.max(0, v - PAGE_SIZE)); scrollFeedTop(); }}>
                        <Icon name="chevron" size={14} />{t('feed.prev')}
                      </button>
                    )}
                    <span className="pagination-label">{t('feed.page', { page: Math.floor(installedOffset / PAGE_SIZE) + 1, total: Math.ceil(filteredInstalled.length / PAGE_SIZE) })}</span>
                    {installedOffset + PAGE_SIZE < filteredInstalled.length && (
                      <button className="tool-btn" onClick={() => { setInstalledOffset((v) => v + PAGE_SIZE); scrollFeedTop(); }}>
                        {t('feed.next')}<Icon name="chevron" size={14} />
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        )}
        {showTop && (
          <button className="scroll-top-btn" onClick={() => {
            document.querySelector('.feed-scroll')?.scrollTo?.({ top: 0, behavior: config?.motion === 'off' ? 'auto' : 'smooth' });
            setShowTop(false);
          }} title={t('common.top')} aria-label={t('common.top')}>↑</button>
        )}
      </main>

      {selectedMod && (
        <DetailPanel
          mod={selectedMod}
          inCatalog={!!selectedFromCatalog}
          installed={selectedRec}
          isNew={isNew(selectedMod)}
          update={updateMap[selected]}
          onTranslate={(texts) => translateBatch(texts, true)}
          onLoadDetail={loadDetail}
          onOpenGallery={openGallery}
          onClose={() => setSelected(null)}
          onInstall={doInstall}
          onUninstall={doUninstall}
          onToggle={doToggle}
          onOpenUrl={openUrl}
          onOpenFolder={openFolder}
          subscribed={selectedMod.source === 'modio' && modioSubscribedSet.has(String(selectedMod.id))}
          onToggleModioSubscription={toggleModioSubscription}
          gameName={activeGame && activeGame.name}
          gameFolder={config && config.gameFolder}
          assetFolder={config && config.assetModsFolder}
          t={t}
          lang={lang}
        />
      )}

      {settings && config && (
        <SettingsPanel
          config={config}
          onClose={() => setSettings(false)}
          onChange={changeConfig}
          onBrowse={browse}
          onDetect={detect}
          onDetectAsset={detectAsset}
          onOpenExternal={openUrl}
          onModioDeviceLogin={modioDeviceLogin}
          onModioConnectToken={modioConnectToken}
          onModioEmailRequest={modioEmailRequest}
          onModioEmailExchange={modioEmailExchange}
          onModioCheckKey={checkModioKey}
          onModioRevealApiKey={async () => {
            if (!api || !api.modioRevealApiKey) return '';
            try { return String(await api.modioRevealApiKey() || ''); } catch (_) { return ''; }
          }}
          onModioLogout={modioLogout}
          onResetSeen={async () => { await changeConfig({ firstSeen: {}, onboarded: false }); toast(t('toast.done'), t('toast.markersReset'), 'info'); }}
          onForceRefresh={async () => { await sync(true); setSettings(false); toast(t('toast.done'), t('toast.catalogUpdated'), 'good'); }}
          onCheckUpdate={() => checkAppUpdate(true)}
          t={t}
        />
      )}

      {confirmRemove && (
        <div className="overlay" onClick={() => setConfirmRemove(false)}>
          <section className="confirm" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-icon"><Icon name="warn" size={26} /></div>
            <h2>{t('confirm.removeTitle')}</h2>
            <p>{t('confirm.removeText', { count: installedList.filter((r) => r.source === 'modio').length })}</p>
            <div className="confirm-actions"><button className="tool-btn" onClick={() => setConfirmRemove(false)}>{t('common.cancel')}</button><button className="accent-btn danger" onClick={removeAllModio}><Icon name="trash" size={15} />{t('confirm.removeAll')}</button></div>
          </section>
        </div>
      )}

      <InstallTray
        queue={queue}
        log={log}
        open={trayOpen}
        setOpen={setTrayOpen}
        onCancel={(key) => { if (api && api.cancelInstall) api.cancelInstall(key).catch(() => {}); }}
        t={t}
      />
      {config && !config.welcomed && <Welcome onDone={() => changeConfig({ welcomed: true })} t={t} />}
      <UpdatePanel info={appUpdate} percent={updatePercent} busy={updateBusy} onClose={() => setAppUpdate(null)} onInstall={installAppUpdate} t={t} />
      <LaunchOverlay game={launchOverlay} onClose={() => setLaunchOverlay('')} t={t} />

      {gallery && <Lightbox images={gallery.images} index={gallery.index} onClose={() => setGallery(null)} onChange={(i) => setGallery((g) => ({ ...g, index: i }))} t={t} />}

      {gamePicker && (
        <div className="overlay" onClick={() => setGamePicker(false)}>
          <section className="sheet game-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head"><div><span className="head-kicker">{t('games.kicker')}</span><b>{t('games.title')}</b></div><button className="icon-btn" onClick={() => setGamePicker(false)} aria-label={t('common.close')}><Icon name="close" size={18} /></button></div>
            <div className="sheet-body">
              <div className="search game-search"><span className="search-prefix">&gt;</span><input value={gameQuery} onChange={(e) => { setGameQuery(e.target.value); setGamesVisible(60); }} placeholder={t('games.search')} />{gameQuery && <button onClick={() => setGameQuery('')} aria-label={t('search.clear')}><Icon name="close" size={13} /></button>}</div>
              {gamesLoading || !gamesList ? (
                <div className="game-grid">{Array.from({ length: 8 }, (_, i) => <div className="game-skeleton" key={i} />)}</div>
              ) : (
                <>
                  <div className="game-grid">
                    {gamesList.filter((g) => !gameQuery || g.name.toLowerCase().includes(gameQuery.toLowerCase())).slice(0, gamesVisible).map((g) => {
                      const added = games.find((x) => (g.tsCommunity && x.tsCommunity === g.tsCommunity) || (g.modioGameId && x.modioGameId === g.modioGameId));
                      return (
                        <button key={g.id} className={`game-card ${added ? 'added' : ''} ${added && added.id === activeGameId ? 'active' : ''}`} onClick={() => selectGame(g, added)} title={gameSourcesText(g, t)}>
                          <span className="game-card-art"><ModIcon mod={{ icon: g.icon, name: g.name, key: g.id }} /></span>
                          <span className="game-card-body"><span className="game-name">{g.name}</span><span className="game-tags">{g.tsCommunity && <em>TS</em>}{g.modioGameId && <em>MIO</em>}{added && <b><Icon name="check" size={10} /></b>}</span></span>
                        </button>
                      );
                    })}
                  </div>
                  {gamesList.filter((g) => !gameQuery || g.name.toLowerCase().includes(gameQuery.toLowerCase())).length > gamesVisible && <div className="load-more"><button className="tool-btn" onClick={() => setGamesVisible((v) => v + 60)}>{t('games.showMore')}</button></div>}
                  <p className="hint-text game-hint">{t('games.hint')}</p>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      <div className="toasts">
        {toasts.map((item) => (
          <div className={`toast t-${item.tone}`} key={item.id}>
            <Icon name={item.tone === 'bad' ? 'warn' : item.tone === 'good' ? 'check' : item.tone === 'cyan' ? 'pulse' : 'info'} size={17} />
            <div><b>{item.title}</b><span>{item.text}</span></div>
            <button onClick={() => setToasts((x) => x.filter((y) => y.id !== item.id))} aria-label={t('common.close')}><Icon name="close" size={12} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function gameSourcesText(entry, t) {
  const parts = [];
  if (entry.tsCommunity) parts.push('Thunderstore');
  if (entry.modioGameId) parts.push('mod.io');
  return parts.join(' · ') || t('games.none');
}

function AccentTitle({ text }) {
  const value = String(text || '');
  const idx = value.lastIndexOf(' ');
  if (idx < 0) return <span>{value}</span>;
  return <>{value.slice(0, idx)} <span>{value.slice(idx + 1)}</span></>;
}

function findByKey(key, catalog) {
  for (const list of [catalog.ts, catalog.mio]) {
    if (!list || !list.items) continue;
    const hit = list.items.find((m) => m.key === key);
    if (hit) return hit;
  }
  return null;
}
