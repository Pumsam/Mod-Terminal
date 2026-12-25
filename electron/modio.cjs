'use strict';

const net = require('./net.cjs');

const MODIO_API = 'https://api.mod.io/v1';
const PAGE_SIZE = 100;
const PAGE_CAP = 50;

// mod.io перевёл часть игр на per-game домены: api.mod.io отдаёт 404 (error_ref
// 14000) для игры 6657 и других, хотя тот же ключ работает на g-<gameId>.modapi.io.
function modioBase(gameId) {
  const id = Number(gameId) || 0;
  return id > 0 ? `https://g-${id}.modapi.io/v1` : MODIO_API;
}

function endpointGameId(endpoint) {
  const match = /^\/games\/(\d+)/.exec(String(endpoint || ''));
  return match ? Number(match[1]) : 0;
}

function form(params = {}) {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    body.append(key, String(value));
  }
  return body.toString();
}

function apiUrl(endpoint, query = {}, apiKey = '', gameId = 0) {
  const id = Number(gameId) || endpointGameId(endpoint);
  const url = new URL(modioBase(id) + endpoint);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }
  // API keys go in headers, never in URLs (proxy/server logs, history, dumps).
  return url.toString();
}

async function request(endpoint, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const headers = Object.assign({}, options.headers || {});
  let body;
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = options.params === undefined ? '' : form(options.params);
  }
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.apiKey) headers['X-API-KEY'] = String(options.apiKey).trim();
  return net.fetchModioJson(apiUrl(endpoint, options.query || {}, '', options.gameId || 0), {
    method,
    headers,
    body,
    timeout: options.timeout || 30000,
  }, options.token ? '' : options.apiKey);
}

async function requestEmailCode(email, apiKey) {
  await request('/oauth/emailrequest', {
    method: 'POST',
    apiKey,
    params: { email: String(email || '').trim() },
  });
  return true;
}

async function exchangeEmailCode(securityCode, apiKey) {
  return request('/oauth/emailexchange', {
    method: 'POST',
    apiKey,
    params: { security_code: String(securityCode || '').trim() },
  });
}

async function getMe(apiKey, token) {
  return request('/me', { apiKey, token });
}

async function logout(apiKey, token) {
  if (!token) return true;
  await request('/oauth/logout', { method: 'POST', apiKey, token, params: {} });
  return true;
}

function modioGameId(mod) {
  return Number(mod && (mod.game_id || mod.gameId || mod.game_id_string || 0)) || 0;
}

async function listSubscriptions(apiKey, token, gameId) {
  const ids = [];
  const seen = new Set();
  const wantedGameId = Number(gameId) || 0;

  for (let page = 0; page < PAGE_CAP; page++) {
    const offset = page * PAGE_SIZE;
    const res = await request('/me/subscribed', {
      apiKey,
      token,
      gameId: wantedGameId,
      query: { _limit: PAGE_SIZE, _offset: offset },
      timeout: 45000,
    });
    const batch = Array.isArray(res) ? res : (res && Array.isArray(res.data) ? res.data : []);
    for (const mod of batch) {
      if (wantedGameId && modioGameId(mod) && modioGameId(mod) !== wantedGameId) continue;
      const id = String((mod && mod.id) || '');
      if (id && !seen.has(id)) { seen.add(id); ids.push(id); }
    }
    if (batch.length < PAGE_SIZE) break;
    const total = Number(res && res.result_total) || 0;
    if (total && offset + batch.length >= total) break;
  }
  return ids;
}

function errorRef(error) {
  if (!error) return 0;
  const nested = error.response && error.response.error && error.response.error.error_ref;
  return Number(error.errorRef || error.error_ref || nested || 0);
}

async function setSubscribed(apiKey, token, gameId, modId, subscribed) {
  const id = String(modId || '').trim();
  if (!id) throw new Error('MODIO_MOD_ID_MISSING');
  const endpoint = `/games/${encodeURIComponent(String(gameId))}/mods/${encodeURIComponent(id)}/subscribe`;
  try {
    return await request(endpoint, {
      method: subscribed ? 'POST' : 'DELETE',
      apiKey,
      token,
      params: {},
    });
  } catch (error) {
    const message = String(error && error.message || '');
    if (subscribed && (errorRef(error) === 15004 || errorRef(error) === 15024 || /already subscribed/i.test(message))) {
      return null;
    }
    if (!subscribed && (errorRef(error) === 15005 || errorRef(error) === 15086 || /not currently subscribed|not subscribed|unsubscribe.*subscribed/i.test(message))) {
      return null;
    }
    throw error;
  }
}

async function listMods(apiKey, token, gameId, query = {}) {
  const ids = [];
  const seen = new Set();
  const wantedGameId = Number(gameId) || 0;
  for (let page = 0; page < PAGE_CAP; page++) {
    const offset = page * PAGE_SIZE;
    const res = await request('/games/mods', {
      apiKey, token, gameId: wantedGameId, query: { _limit: PAGE_SIZE, _offset: offset, ...query },
      timeout: 45000,
    });
    const batch = Array.isArray(res) ? res : (res && Array.isArray(res.data) ? res.data : []);
    for (const mod of batch) {
      if (wantedGameId && modioGameId(mod) && modioGameId(mod) !== wantedGameId) continue;
      const id = String((mod && mod.id) || '');
      if (id && !seen.has(id)) { seen.add(id); ids.push(id); }
    }
    if (batch.length < PAGE_SIZE) break;
    const total = Number(res && res.result_total) || 0;
    if (total && offset + batch.length >= total) break;
  }
  return ids;
}

async function listModsWithDetails(apiKey, token, gameId) {
  const ids = await listMods(apiKey, token, gameId);
  if (!ids.length) return [];
  const details = [];
  const perPage = 50;
  for (let i = 0; i < ids.length; i += perPage) {
    const chunk = ids.slice(i, i + perPage);
    const endpoint = `/games/${encodeURIComponent(String(gameId))}/mods`;
    const res = await request(endpoint, {
      method: 'POST',
      apiKey, token,
      params: { _chunk: chunk, _format: 'simple' },
      timeout: 45000,
    });
    const batch = Array.isArray(res) ? res : (res && Array.isArray(res.data) ? res.data : []);
    for (const mod of batch) details.push(mod);
    if (batch.length < perPage) break;
  }
  return details;
}

module.exports = {
  MODIO_API,
  request,
  requestEmailCode,
  exchangeEmailCode,
  getMe,
  logout,
  listSubscriptions,
  setSubscribed,
  form,
  apiUrl,
};
