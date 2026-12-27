'use strict';

const net = require('./net.cjs');

const MODIO_API = 'https://api.mod.io/v1';
const PAGE_SIZE = 100;
const PAGE_CAP = 50;

// api.mod.io is the primary host. Some games (e.g. 6657) moved to personal
// g-<gameId>.modapi.io domains; those are tried only as a fallback when the
// shared host returns 404 / "game not found" (error_ref 14000) or is unreachable.
function modioBase(gameId, fallback = false) {
  const id = Number(gameId) || 0;
  return id > 0 && fallback ? `https://g-${id}.modapi.io/v1` : MODIO_API;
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

function apiUrl(endpoint, query = {}, apiKey = '', gameId = 0, fallback = false) {
  const id = Number(gameId) || endpointGameId(endpoint);
  const url = new URL(modioBase(id, fallback) + endpoint);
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
  const id = Number(options.gameId) || endpointGameId(endpoint);
  const send = (fallback) => net.fetchModioJson(apiUrl(endpoint, options.query || {}, '', options.gameId || 0, fallback), {
    method,
    headers,
    body,
    timeout: options.timeout || 30000,
  }, options.token ? '' : options.apiKey);
  try {
    return await send(false);
  } catch (error) {
    const status = Number(error && error.status) || 0;
    const ref = errorRef(error);
    const fallbackable = id > 0 && (!status || status === 404 || status === 502 || status === 503 || ref === 14000 || ref === 11000);
    if (!fallbackable || status === 401 || status === 429) throw error;
    return send(true);
  }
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

async function isModioSubscribed(apiKey, token, gameId, modId) {
  const id = String(modId || '').trim();
  if (!id) return false;
  const wantedGameId = Number(gameId) || 0;
  const endpoint = `/games/${encodeURIComponent(String(gameId))}/mods/${encodeURIComponent(id)}/subscribed`;
  try {
    const res = await request(endpoint, { apiKey, token, timeout: 45000 });
    const total = Number(res && res.result_total) || 0;
    return total > 0;
  } catch (e) {
    const message = String(e && e.message || '');
    if (/not currently subscribed|not subscribed|not subscribed to this mod/i.test(message)) return false;
    if (/already subscribed|already subscribed to this mod/i.test(message)) return true;
    return false;
  }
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
  isModioSubscribed,
  form,
  apiUrl,
};
