'use strict';

const assert = require('assert');
const { startDeviceLogin } = require('../electron/modio-device.cjs');

class FakeWebSocket {
  constructor(url, options) {
    this.url = url;
    this.options = options || null;
    this.sent = null;
    this.closed = false;
    this.pings = 0;
    FakeWebSocket.instance = this;
  }
  send(data) { this.sent = JSON.parse(data); }
  ping() { this.pings++; }
  close() { this.closed = true; }
}

async function run() {
  let shownCode = null;
  const promise = startDeviceLogin(3809, {
    WebSocketImpl: FakeWebSocket,
    onCode(payload) { shownCode = payload; },
  });
  const socket = FakeWebSocket.instance;
  assert.strictEqual(socket.url, 'wss://g-3809.ws.modapi.io/');
  socket.onopen();
  assert.deepStrictEqual(socket.sent, {
    messages: [{ operation: 'device_login', context: { game_id: 3809 } }],
  });

  socket.onmessage({ data: JSON.stringify({ messages: [{ operation: 'device_login', context: { code: '347R7', login_url: 'https://mod.io/connect' } }] }) });
  assert.deepStrictEqual(shownCode, { code: '347R7', loginUrl: 'https://mod.io/connect' });
  socket.onmessage({ data: JSON.stringify({ messages: [{ operation: 'login_success', context: { code: 200, access_token: 'oauth-token', date_expires: 123 } }] }) });

  const result = await promise;
  assert.deepStrictEqual(result, { accessToken: 'oauth-token', refreshToken: '', dateExpires: 123 });
  assert.strictEqual(socket.closed, true);
  console.log('PASS  mod.io Device Login payload + code + access token');
}

async function runSuccessCodeCheck() {
  let shownCode = null;
  const promise = startDeviceLogin(3809, {
    WebSocketImpl: FakeWebSocket,
    onCode(payload) { shownCode = payload; },
  });
  const socket = FakeWebSocket.instance;
  socket.onopen();
  socket.onmessage({ data: JSON.stringify({ messages: [{ operation: 'device_login', context: { code: '200' } }] }) });
  socket.onmessage({ data: JSON.stringify({ messages: [{ operation: 'login_success', context: { code: 200, access_token: 'oauth-token' } }] }) });
  await promise;
  assert.strictEqual(shownCode, null, 'success response code is not shown as a device login code');
}

async function runHeartbeat() {
  const promise = startDeviceLogin(3809, {
    WebSocketImpl: FakeWebSocket,
    socketOptions: { maxPayload: 1024 },
    heartbeatMs: 25,
    onCode() {},
  });
  const socket = FakeWebSocket.instance;
  assert.deepStrictEqual(socket.options, { maxPayload: 1024 });
  socket.onopen();
  await new Promise((resolve) => setTimeout(resolve, 90));
  assert.ok(socket.pings >= 1, 'Device Login sends a keepalive heartbeat');
  socket.onmessage({ data: JSON.stringify({ messages: [{ operation: 'login_success', context: { code: 200, access_token: 'heartbeat-token' } }] }) });
  await promise;
  assert.strictEqual(socket.closed, true, 'heartbeat is stopped and socket closed after login');
}

run().then(runSuccessCodeCheck).then(runHeartbeat).catch((e) => { console.error(e); process.exit(1); });
