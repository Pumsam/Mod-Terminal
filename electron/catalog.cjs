'use strict';

const crypto = require('crypto');
const net = require('./net.cjs');
const { fetchJson, cachedJson, clearCache } = net;

const MODIO_PAGE_CAP = 200; // у крупных игр десятки тысяч проектов
const CACHE_TTL = 30 * 60 * 1000;

function tidy(text) {
  if (!text) return '';
  return String(text)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[`*_~>#]/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const modKey = (gameId, source, id) => `${gameId}::${source}:${id}`;

function mapThunderstore(p, gameId) {
  const versions = (p.versions || []).filter((v) => v.is_active !== false);
  const v = versions[0] || (p.versions || [])[0] || {};
  const totalDownloads = (p.versions || []).reduce((sum, x) => sum + (x.downloads || 0), 0);
  return {
    id: p.uuid4 || p.full_name,
    key: modKey(gameId, 'ts', p.full_name),
    gameId,
    source: 'thunderstore',
    name: p.name,
    owner: p.owner,
    fullName: p.full_name,
    url: p.package_url,
    rating: p.rating_score || 0,
    categories: p.categories || [],
    tags: (p.categories || []).map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean),
    deprecated: !!p.is_deprecated,
    created: Date.parse(p.date_created) || 0,
    updated: Date.parse(p.date_updated) || 0,
    downloads: totalDownloads,
    version: v.version_number || '',
    description: tidy(v.description),
    icon: v.icon || '',
    iconLarge: v.icon || '',
    downloadUrl: v.download_url || '',
    dependencies: v.dependencies || [],
    fileSize: v.file_size || 0,
    website: v.website_url || '',
  };
}

function mapModio(m, gameId) {
  const logo = m.logo || {};
  const stats = m.stats || {};
  const file = m.modfile || {};
  return {
    id: String(m.id),
    key: modKey(gameId, 'mio', m.id),
    gameId,
    source: 'modio',
    name: m.name || m.name_id || 'Untitled',
    nameId: m.name_id || '',
    owner: (m.submitted_by && (m.submitted_by.username || m.submitted_by.name)) || 'unknown',
    url: m.profile_url || `https://mod.io/mods/file/${m.id}`,
    rating: stats.ratings_weighted_aggregate || stats.ratings_percentage_positive || 0,
    created: (m.date_added || 0) * 1000,
    updated: (m.date_updated || 0) * 1000,
    downloads: stats.downloads_total || 0,
    description: tidy(m.summary || m.description_plaintext || ''),
    icon: logo.thumb_320x180 || logo.thumb_100x100 || logo.thumb_64x64 || '',
    iconLarge: logo.thumb_640x360 || logo.original || logo.thumb_320x180 || '',
    tags: (m.tags || []).map((t) => t.name || t).filter(Boolean),
    mature: Number(m.maturity_option) || 0,
    platforms: (m.platforms || []).map((p) => p.platform || '').filter(Boolean),
    version: file.version || '',
    fileSize: file.filesize || 0,
    fileDate: (file.date_added || 0) * 1000,
  };
}

async function getThunderstore(game, force) {
  if (!game.tsCommunity) throw new Error('NO_THUNDERSTORE');
  const cacheName = `thunderstore-${game.id}`;
  if (force) clearCache(cacheName);
  const result = await cachedJson(cacheName, CACHE_TTL, async () => {
    const raw = await fetchJson(`https://thunderstore.io/c/${encodeURIComponent(game.tsCommunity)}/api/v1/package/`, { timeout: 90000 });
    if (!Array.isArray(raw)) throw new Error('Unexpected Thunderstore response');
    return raw
      .filter((p) => !p.is_deprecated)
      .map((p) => mapThunderstore(p, game.id))
      .sort((a, b) => b.updated - a.updated);
  });
  return { items: result.data, at: result.at, fresh: result.fresh };
}

function modioCacheName(game, apiKey) {
  const fingerprint = crypto.createHash('sha256').update(String(apiKey || '').trim()).digest('hex').slice(0, 12);
  return `modio-${game.id}-${fingerprint}`;
}

function modioUrl(endpoint, query = {}, apiKey = '', gameId = 0) {
  // Некоторые игры (например 6657, 7025) доступны только на персональном
  // домене g-<id>.modapi.io: на api.mod.io тот же ключ отдаёт 404/14000.
  const match = /^\/games\/(\d+)/.exec(String(endpoint || ''));
  const id = Number(gameId) || (match ? Number(match[1]) : 0);
  const base = id > 0 ? `https://g-${id}.modapi.io/v1` : 'https://api.mod.io/v1';
  const url = new URL(`${base}${endpoint}`);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }
  // API keys go in X-API-KEY headers, never in query strings.
  return url.toString();
}

function modioHeaders(token, apiKey) {
  const headers = {};
  const auth = String(token || '').trim();
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const key = String(apiKey || '').trim();
  if (key) headers['X-API-KEY'] = key;
  return headers;
}

function modioTokenRejected(error) {
  const ref = Number(error && (error.errorRef || error.error_ref ||
    (error.response && error.response.error && error.response.error.error_ref)) || 0);
  return ref === 11005 || (Number(error && error.status) === 401 && !ref);
}

// An expired/invalid OAuth token must not take away read-only access when a
// working API key is still configured. mod.io prefers Bearer over api_key, so
// retry without Bearer when mod.io explicitly rejects the token.
async function fetchModioJson(url, options = {}, token = '', apiKey = '') {
  const baseHeaders = Object.assign({}, options.headers || {});
  const withToken = Object.assign({}, baseHeaders, modioHeaders(token, apiKey));
  try {
    // With an OAuth token the header must stay; without one net.fetchModioJson
    // may fall back to ?api_key= if mod.io rejects the X-API-KEY form.
    return await net.fetchModioJson(url, Object.assign({}, options, { headers: withToken }), token ? '' : apiKey);
  } catch (e) {
    if (!token || !modioTokenRejected(e)) throw e;
    const headers = Object.assign({}, baseHeaders, modioHeaders('', apiKey));
    return net.fetchModioJson(url, Object.assign({}, options, { headers }), apiKey);
  }
}

async function getModio(game, apiKey, force, onProgress, token = '') {
  if (!String(apiKey || '').trim() && !String(token || '').trim()) throw new Error('MODIO_KEY_MISSING');
  if (!game.modioGameId) throw new Error('NO_MODIO');
  const cacheName = modioCacheName(game, apiKey || token);
  if (force) clearCache(cacheName);
  const result = await cachedJson(cacheName, CACHE_TTL, async () => {
    const seen = new Set();
    const items = [];
    for (let page = 0; page < MODIO_PAGE_CAP; page++) {
      const url = modioUrl(`/games/${encodeURIComponent(game.modioGameId)}/mods`, {
        _limit: 100,
        _offset: page * 100,
        _sort: '-date_added',
      }, apiKey);
      const res = await fetchModioJson(url, { timeout: 45000 }, token, apiKey);
      const batch = res && Array.isArray(res.data) ? res.data : [];
      for (const m of batch) {
        if (!seen.has(m.id)) {
          seen.add(m.id);
          items.push(mapModio(m, game.id));
        }
      }
      if (page % 10 === 0 && onProgress) onProgress(items.length);
      if (batch.length < 100) break;
    }
    return items;
  });
  return { items: result.data, at: result.at, fresh: result.fresh };
}

async function getModioImages(game, modId, apiKey, token = '') {
  const url = modioUrl(`/games/${encodeURIComponent(game.modioGameId)}/mods/${encodeURIComponent(modId)}`, {}, apiKey);
  const res = await fetchModioJson(url, { timeout: 30000 }, token, apiKey);
  const m = res && (res.data || res.mod) ? (res.data || res.mod) : res;
  return ((m.media && m.media.images) || [])
    .map((i) => i.original || i.thumb_640x360 || i.thumb_320x180)
    .filter(Boolean).slice(0, 8);
}

async function getModioDetail(game, modId, apiKey, token = '') {
  const url = modioUrl(`/games/${encodeURIComponent(game.modioGameId)}/mods/${encodeURIComponent(modId)}`, {}, apiKey);
  const res = await fetchModioJson(url, { timeout: 40000 }, token, apiKey);
  const m = res && (res.data || res.mod) ? (res.data || res.mod) : res;
  const logo = m.logo || {};
  const images = ((m.media && m.media.images) || [])
    .map((i) => i.original || i.thumb_640x360 || i.thumb_320x180)
    .filter(Boolean).slice(0, 8);
  let changelog = '';
  try {
    const files = await fetchModioJson(
      modioUrl(`/games/${encodeURIComponent(game.modioGameId)}/mods/${encodeURIComponent(modId)}/files`, { _limit: 5 }, apiKey),
      { timeout: 30000 },
      token,
      apiKey,
    );
    const row = (files.data || []).find((f) => f.changelog) || (files.data || [])[0];
    if (row && row.changelog) changelog = htmlToText(row.changelog);
  } catch (_) { /* changelog is optional */ }
  return {
    description: m.description_plaintext || htmlToText(m.description) || m.summary || '',
    icon: logo.thumb_320x180 || '',
    iconLarge: logo.thumb_640x360 || logo.original || logo.thumb_320x180 || '',
    tags: (m.tags || []).map((t) => t.name || t).filter(Boolean),
    version: (m.modfile && m.modfile.version) || '',
    images,
    changelog,
  };
}

async function getModioTags(game, apiKey, token = '') {
  const cacheName = `modio-tags-${game.id}`;
  const result = await cachedJson(cacheName, 6 * 60 * 60 * 1000, async () => {
    const url = modioUrl(`/games/${encodeURIComponent(game.modioGameId)}/tags`, { _limit: 100 }, apiKey);
    const res = await fetchModioJson(url, { timeout: 30000 }, token, apiKey);
    return (res && res.data) || [];
  });
  return result.data;
}

async function getModioFiles(game, modId, apiKey, token = '') {
  const url = modioUrl(`/games/${encodeURIComponent(game.modioGameId)}/mods/${encodeURIComponent(modId)}/files`, {
    _limit: 30,
    _sort: '-date_added',
  }, apiKey);
  const res = await fetchModioJson(url, { timeout: 40000 }, token, apiKey);
  const files = (res && res.data) || [];
  const live = (f) => (f.platforms && f.platforms.length
    ? f.platforms.some((p) => String(p.platform || '').toLowerCase() === 'windows')
    : true);
  const chosen = files.find((f) => live(f) && f.download && f.download.binary_url)
    || files.find((f) => f.download && f.download.binary_url);
  if (!chosen) throw new Error('No downloadable file for this mod');
  let binaryUrl = chosen.download.binary_url;
  try {
    const parsed = new URL(binaryUrl);
    parsed.searchParams.delete('api_key');
    binaryUrl = parsed.toString();
  } catch (_) { /* leave a validation error to the download layer */ }
  // Authentication is sent in headers by installOne, never embedded in URLs.
  return {
    url: binaryUrl,
    version: chosen.version || '',
    date: (chosen.date_added || 0) * 1000,
    size: chosen.filesize || 0,
    fileId: chosen.id,
  };
}

// Список игр Thunderstore (для выбора игры).
async function getThunderstoreCommunities() {
  const result = await cachedJson('thunderstore-communities-v2', 12 * 60 * 60 * 1000, async () => {
    const list = [];
    let url = 'https://thunderstore.io/api/experimental/community/';
    for (let page = 0; page < 30 && url; page++) {
      const res = await fetchJson(url, { timeout: 45000 });
      for (const c of res.results || []) list.push({ identifier: c.identifier, name: c.name, icon: c.icon || '' });
      url = res.pagination && res.pagination.next_link;
    }
    return list;
  });
  return result.data;
}

// Подробности одной игры mod.io: нужны большие обложки (1280x720) для списка игр.
async function getModioGameDetail(gameId, apiKey) {
  const key = String(apiKey || '').trim();
  if (!key || !gameId) return null;
  const result = await cachedJson(`modio-game-${gameId}`, 12 * 60 * 60 * 1000, () =>
    net.fetchModioJson(modioUrl(`/games/${encodeURIComponent(gameId)}`, {}, key, gameId), {
      timeout: 20000,
      headers: { 'X-API-KEY': key },
    }, key));
  return result.data;
}

// Список игр mod.io (для выбора игры и сопоставления с Thunderstore).
async function getModioGames(apiKey) {
  const result = await cachedJson('modio-games', 12 * 60 * 60 * 1000, async () => {
    const list = [];
    const key = String(apiKey || '').trim();
    for (let page = 0; page < 30; page++) {
      const url = modioUrl('/games', { _limit: 100, _offset: page * 100 }, key);
      let batch = [];
      try {
        const res = await net.fetchModioJson(url, { timeout: 10000, headers: key ? { 'X-API-KEY': key } : {} }, key);
        batch = (res && res.data) || [];
      } catch (e) {
        // Лимит запросов: отдаём то, что уже получили, но не кэшируем неполный список надолго.
        if (page === 0) throw e;
        break;
      }
      for (const g of batch) {
        const logo = g.logo || {};
        list.push({
          id: String(g.id),
          name: g.name,
          icon: logo.thumb_1280x720 || logo.thumb_640x360 || logo.thumb_320x180 || logo.thumb_100x100 || '',
        });
      }
      if (batch.length < 100) break;
    }
    return list;
  });
  return result.data;
}

module.exports = {
  modKey,
  getThunderstore,
  getModio,
  getModioDetail,
  getModioImages,
  getModioTags,
  getModioFiles,
  getThunderstoreCommunities,
  getModioGames,
  getModioGameDetail,
  modioCacheName,
  mapModio,
  htmlToText,
  tidy,
};
