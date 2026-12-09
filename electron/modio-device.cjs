'use strict';

const DEVICE_LOGIN_URL = 'https://mod.io/connect';

function cleanError(error, fallback) {
  if (!error) return new Error(fallback);
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  const nested = error.error || error.details || {};
  const message = error.message || error.error_description || nested.message || nested.error_description || nested.error || fallback;
  const err = new Error(String(message));
  if (nested.error_ref || error.error_ref) err.errorRef = Number(nested.error_ref || error.error_ref) || 0;
  return err;
}

function incomingMessages(data) {
  try {
    const raw = typeof data === 'string' ? data : String(data || '');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed.messages)) return parsed.messages;
    return [parsed];
  } catch (_) {
    return [];
  }
}

function closeSocket(socket) {
  try { socket.close(); } catch (_) { /* already closed */ }
}

// mod.io Device Login uses a short-lived code shown in this app; the user
// signs in on https://mod.io/connect and enters that code. No OAuth client
// secret or pre-authenticated web page is required.
async function startDeviceLogin(gameId, options = {}) {
  const numericGameId = Number(gameId) || 0;
  if (!numericGameId) throw new Error('NO_MODIO');

  const WebSocketImpl = options.WebSocketImpl || global.WebSocket;
  if (typeof WebSocketImpl !== 'function') throw new Error('MODIO_DEVICE_LOGIN_UNAVAILABLE');

  const timeoutMs = Number(options.timeoutMs) || 120000;
  const onCode = typeof options.onCode === 'function' ? options.onCode : null;
  const socketUrl = `wss://g-${encodeURIComponent(String(numericGameId))}.ws.modapi.io/`;
  let socket = null;
  let timer = null;
  let settled = false;
  let codeSent = false;

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (!socket) return;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      closeSocket(socket);
    };

    const succeed = (value) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };

    const fail = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(cleanError(error, 'MODIO_DEVICE_LOGIN_FAILED'));
    };

    timer = setTimeout(() => fail(new Error('MODIO_DEVICE_LOGIN_TIMEOUT')), timeoutMs);
    if (timer && typeof timer.unref === 'function') timer.unref();

    try {
      socket = new WebSocketImpl(socketUrl);
    } catch (e) {
      fail(e);
      return;
    }

    socket.onopen = () => {
      try {
        socket.send(JSON.stringify({
          messages: [{
            operation: 'device_login',
            context: { game_id: numericGameId },
          }],
        }));
      } catch (e) { fail(e); }
    };

    socket.onmessage = (event) => {
      const messages = incomingMessages(event && event.data);
      for (const message of messages) {
        if (!message || message.operation !== 'device_login') continue;
        const ctx = message.context || message.data || {};
        if (ctx.error || message.error) {
          fail(cleanError(ctx.error || message.error, 'MODIO_DEVICE_LOGIN_FAILED'));
          return;
        }
        const accessToken = String(ctx.access_token || '').trim();
        if (accessToken) {
          succeed({
            accessToken,
            refreshToken: String(ctx.refresh_token || '').trim(),
            dateExpires: Number(ctx.date_expires || ctx.dateExpires) || 0,
          });
          return;
        }
        const rawCode = String(ctx.code || '').trim();
        const successResponse = ctx.code === 200 || ctx.code === '200';
        if (rawCode && !successResponse && !codeSent) {
          codeSent = true;
          const payload = {
            code: rawCode,
            loginUrl: String(ctx.login_url || ctx.loginUrl || DEVICE_LOGIN_URL),
          };
          if (onCode) {
            try { Promise.resolve(onCode(payload)).catch(() => {}); }
            catch (_) { /* code display/opening is best effort */ }
          }
        }
      }
    };

    socket.onerror = () => fail(new Error('MODIO_DEVICE_LOGIN_FAILED'));
    socket.onclose = () => fail(new Error('MODIO_DEVICE_LOGIN_CLOSED'));
  });
}

module.exports = { startDeviceLogin, incomingMessages, DEVICE_LOGIN_URL };
