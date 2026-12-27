// Server availability: one shared check of health/ready (backoff, Retry-After, offline, background, cancellation),
// the controlled retry rules of the API client, sign-in/registration sending once, and the discreet indicator.
// Real modules with fake network, clock and storage; no requests leave the machine.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { renderNative } = require('./helpers/renderNative.cjs');

function compile(file, requireFn) {
  const filename = path.resolve(file), m = new Module(filename);
  m.require = requireFn || require;
  m._compile('const __DEV__ = false;\n' + ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, filename);
  return m.exports;
}
const core = compile('src/services/serverAvailability.ts');

// A virtual clock: sleep() resolves when the test advances time; probes answer from a script.
function harness(script, { online = true } = {}) {
  let now = 0; const sleeps = [], probes = [], backOnline = [];
  const state = { online };
  const deps = {
    probe: async signal => { probes.push(now); if (signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' }); const next = script.length > 1 ? script.shift() : script[0]; return typeof next === 'function' ? next() : next; },
    isOnline: async () => state.online,
    onBackOnline: listener => { backOnline.push(listener); return () => { const i = backOnline.indexOf(listener); if (i >= 0) backOnline.splice(i, 1); }; },
    sleep: (ms, signal) => new Promise((resolve, reject) => {
      const entry = { ms, at: now + ms, resolve };
      sleeps.push(entry);
      signal.addEventListener('abort', () => { sleeps.splice(sleeps.indexOf(entry), 1); reject(Object.assign(new Error('aborted'), { name: 'AbortError' })); }, { once: true });
    }),
    now: () => now,
  };
  const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  const advance = async () => { await flush(); const next = sleeps.shift(); if (!next) return false; now = next.at; next.resolve(); await flush(); return true; };
  const checker = core.createServerAvailability(deps);
  const phases = []; checker.subscribe(p => phases.push(p));
  return { checker, probes, sleeps, phases, backOnline, state, flush, advance, get now() { return now; } };
}
const READY = { kind: 'ready' }, NO_ANSWER = { kind: 'noAnswer' };
const starting = retryAfterMs => ({ kind: 'starting', retryAfterMs });

test('backoff grows 1, 2, 4, 8, 10 s; Retry-After wins when longer; never more than 15 s', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(a => core.nextDelay(a)), [1000, 2000, 4000, 8000, 10000, 10000]);
  assert.equal(core.nextDelay(0, 5000), 5000);
  assert.equal(core.nextDelay(3, 5000), 8000);
  assert.equal(core.nextDelay(0, 120000), 15000);
});

test('a server that is up: one request, «ready», and nothing more is ever sent', async () => {
  const h = harness([READY]);
  assert.equal(await h.checker.ensureReady(), 'ready');
  assert.equal(await h.checker.ensureReady(), 'ready');
  h.checker.start(); h.checker.resume(); await h.flush();
  assert.equal(h.probes.length, 1);
  assert.deepEqual(h.phases, ['checking', 'ready']);
  assert.equal(h.sleeps.length, 0, 'no polling once ready');
});

test('a cold start: «starting», waits as the server asks (Retry-After), then proceeds by itself', async () => {
  const h = harness([NO_ANSWER, starting(5000), starting(5000), READY]);
  const waiting = h.checker.ensureReady();
  await h.flush();
  assert.equal(h.checker.getPhase(), 'starting');
  while (await h.advance());
  assert.equal(await waiting, 'ready');
  assert.deepEqual(h.probes, [0, 1000, 6000, 11000], 'no answer → 1 s; then Retry-After 5 s each time');
  assert.deepEqual(h.phases, ['checking', 'starting', 'ready']);
});

test('several screens asking at once share one check: no duplicate requests', async () => {
  const h = harness([starting(5000), READY]);
  const all = Promise.all([h.checker.ensureReady(), h.checker.ensureReady(), h.checker.ensureReady()]);
  h.checker.start(); h.checker.resume();
  while (await h.advance());
  assert.deepEqual(await all, ['ready', 'ready', 'ready']);
  assert.equal(h.probes.length, 2);
});

test('no internet: «offline» at once, no polling, and a fresh check when the network returns', async () => {
  const h = harness([NO_ANSWER, READY], { online: false });
  assert.equal(await h.checker.ensureReady(), 'offline');
  assert.equal(h.sleeps.length, 0, 'waits for the network instead of polling');
  assert.equal(h.backOnline.length, 1);
  h.state.online = true; h.backOnline[0]();
  await h.flush();
  assert.equal(h.checker.getPhase(), 'ready');
  assert.equal(h.probes.length, 2);
});

test('a server that never answers: «unavailable» after about 2.5 min, then stops until asked again', async () => {
  const h = harness([NO_ANSWER]);
  const waiting = h.checker.ensureReady();
  while (await h.advance());
  assert.equal(await waiting, 'unavailable');
  assert.ok(h.now <= core.MAX_WAIT_MS && h.now > 120000, `gave up at ${h.now} ms`);
  const sent = h.probes.length;
  await h.flush();
  assert.equal(h.probes.length, sent, 'no more requests by itself');
  h.checker.resume(); await h.flush();
  assert.ok(h.probes.length > sent, 'coming back to the app tries again');
});

test('background pauses the check (no requests), coming back resumes it; a cancelled wait ends quietly', async () => {
  const h = harness([starting(5000), starting(5000), READY]);
  const waiting = h.checker.ensureReady();
  await h.flush();
  h.checker.pause();
  assert.equal(h.sleeps.length, 0);
  assert.equal(h.checker.getPhase(), 'idle');
  const sent = h.probes.length;
  await h.flush();
  assert.equal(h.probes.length, sent);
  h.checker.resume();
  while (await h.advance());
  assert.equal(await waiting, 'ready', 'the caller still gets its answer after resuming');

  const h2 = harness([starting(5000)]);
  const controller = new AbortController();
  const cancelled = h2.checker.ensureReady(controller.signal);
  await h2.flush(); controller.abort();
  assert.equal(await cancelled, 'unavailable');
});

test('a request that fails after the server was ready makes the next wait check again (database blip)', async () => {
  const h = harness([READY, starting(10000), READY]);
  assert.equal(await h.checker.ensureReady(), 'ready');
  h.checker.noteUnavailable();
  const again = h.checker.ensureReady();
  while (await h.advance());
  assert.equal(await again, 'ready');
  assert.deepEqual(h.probes, [0, 0, 10000], 'Retry-After 10 s respected');
});

// ---------------------------------------------------------------------------------------------------------------
// The probe itself (server.ts): what each answer of health/ready means.

function loadServer(answer) {
  const sent = [];
  const axios = { get: async (url, config) => { sent.push([url, config]); return answer(); }, isCancel: e => e?.__cancel === true };
  const exports = compile('src/services/server.ts', id => {
    if (id === 'axios') return { __esModule: true, default: axios, isCancel: axios.isCancel };
    if (id === '@react-native-community/netinfo') return { __esModule: true, default: { fetch: async () => ({ isConnected: true, isInternetReachable: true }), addEventListener: () => () => {} } };
    if (id === 'react-native') return { AppState: { addEventListener: () => ({ remove() {} }) } };
    if (id === '../constants/env') return { __esModule: true, default: () => ({ API_URL: 'https://api.invalid/MeepleBoard' }) };
    if (id === './serverAvailability') return core;
    throw new Error('Unexpected dependency: ' + id);
  });
  return { ...exports, sent };
}

test('probe: 200 ready, 503 starting with Retry-After, no answer, cancellation passes through', async () => {
  const signal = new AbortController().signal;
  let s = loadServer(() => ({ status: 200, headers: {} }));
  assert.deepEqual(await s.probeReady(signal), READY);
  assert.equal(s.sent[0][0], 'https://api.invalid/MeepleBoard/health/ready');
  assert.equal(s.sent[0][1].headers.Authorization, undefined, 'never sends the session token');
  assert.ok(s.sent[0][1].timeout <= 6000);
  s = loadServer(() => ({ status: 503, headers: { 'retry-after': '5' } }));
  assert.deepEqual(await s.probeReady(signal), starting(5000));
  s = loadServer(() => { throw new Error('Network Error'); });
  assert.deepEqual(await s.probeReady(signal), NO_ANSWER);
  s = loadServer(() => { throw { __cancel: true }; });
  await assert.rejects(s.probeReady(signal));
  assert.equal(s.parseRetryAfter(undefined), undefined);
  assert.equal(s.parseRetryAfter('0'), 0);
  assert.ok(s.parseRetryAfter(new Date(Date.now() + 8000).toUTCString()) > 5000);
});

// ---------------------------------------------------------------------------------------------------------------
// The API client: which failures are retried, once, and the words people see.

const locales = Object.fromEntries(['pt', 'en'].map(lang => [lang, { common: JSON.parse(fs.readFileSync(`src/i18n/locales/${lang}/common.json`, 'utf8')) }]));
const i18n = { language: 'pt', t(key) { const [ns, rest] = key.split(':'); return rest.split('.').reduce((o, k) => o?.[k], locales[this.language][ns]) ?? key; } };

function loadApi(server) {
  return compile('src/services/api.ts', id => {
    if (id === 'axios') return require('axios');
    if (id === 'i18next') return { __esModule: true, default: i18n };
    if (id === '../constants/env') return { __esModule: true, default: () => ({ API_URL: 'http://localhost.invalid', API_MODE: 'test' }) };
    if (id === './tokenService') return { tokenService: { getValidToken: async () => null } };
    if (id === './server') return { serverAvailability: server };
    if (id === '@/src/features/legal/legalSignal') return { signalLegalRequired: () => {} };
    if (id === '../ui/format') return compile('src/ui/format.ts');
    if (id === './dataRevision' || id === './networkError') return compile(`src/services/${id.slice(2)}.ts`);
    throw new Error('Unexpected dependency: ' + id);
  });
}
function fakeServer(outcome = 'ready') {
  return { phase: 'ready', waits: 0, notes: 0, getPhase() { return this.phase; }, noteUnavailable() { this.notes++; }, async ensureReady() { this.waits++; return outcome; } };
}
// Answers each request from a list: an object is an HTTP answer, 'network' is no answer, 'timeout' is ECONNABORTED.
function adapter(answers, sent) {
  const { AxiosError } = require('axios');
  return async config => {
    sent.push(`${config.method.toUpperCase()} ${config.url}`);
    const next = answers.shift();
    if (next === 'network') throw new AxiosError('Network Error', 'ERR_NETWORK', config, {});
    if (next === 'timeout') throw new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED', config, {});
    const response = { status: next.status, data: next.data ?? {}, headers: next.headers ?? {}, config, statusText: '' };
    if (next.status >= 400) throw new AxiosError('Request failed with status code ' + next.status, 'ERR_BAD_RESPONSE', config, {}, response);
    return response;
  };
}
const STARTING = { status: 503, data: { success: false, code: 'server_starting', message: 'O serviço está a iniciar.' }, headers: { 'retry-after': '5' } };
const DB_DOWN = { status: 503, data: { success: false, code: 'server_unavailable' }, headers: { 'retry-after': '10' } };
const OK = { status: 200, data: { ok: true } };

async function call(method, answers, outcome = 'ready') {
  const server = fakeServer(outcome), api = loadApi(server), sent = [];
  api.api.defaults.adapter = adapter([...answers], sent);
  let result, error;
  try { result = await api.api.request({ method, url: '/things' }); } catch (e) { error = e; }
  return { result, error, sent, server, api };
}

test('reads: no answer or a 503 → wait for the server, then one retry', async () => {
  for (const first of ['network', STARTING, DB_DOWN]) {
    const r = await call('get', [first, OK]);
    assert.equal(r.result?.data.ok, true);
    assert.equal(r.sent.length, 2);
    assert.equal(r.server.waits, 1);
  }
  const twice = await call('get', ['network', 'network']);
  assert.ok(twice.error); assert.equal(twice.sent.length, 2, 'never more than one retry');
  const offline = await call('get', ['network'], 'offline');
  assert.ok(offline.error); assert.equal(offline.sent.length, 1, 'no retry when the device is offline');
});

test('writes: retried only after 503 server_starting (not done); never after no answer, a timeout or another 503', async () => {
  const starting = await call('post', [STARTING, OK]);
  assert.equal(starting.result?.data.ok, true); assert.equal(starting.sent.length, 2);
  for (const first of ['network', 'timeout', DB_DOWN, { status: 500 }]) {
    const r = await call('post', [first, OK]);
    assert.ok(r.error, `POST after ${first.status ?? first} must fail`);
    assert.equal(r.sent.length, 1, `POST after ${first.status ?? first} sent once only`);
    assert.equal(r.server.waits, 0);
  }
  const busy = await call('post', [STARTING, STARTING]);
  assert.ok(busy.error); assert.equal(busy.sent.length, 2);
});

test('the words: offline, server unavailable, timeout and wrong credentials stay distinct (PT and EN), never technical', async () => {
  const { AxiosError } = require('axios');
  const server = fakeServer(), api = loadApi(server);
  const say = (lang, error, phase = 'ready') => { i18n.language = lang; server.phase = phase; return api.friendlyErrorMessage(error); };
  const network = new AxiosError('Network Error', 'ERR_NETWORK', {}, {});
  const timeout = new AxiosError('timeout', 'ECONNABORTED', {}, {});
  const http = (status, data) => new AxiosError('Request failed with status code ' + status, 'ERR', {}, {}, { status, data, headers: {}, config: {}, statusText: '' });
  assert.match(say('pt', network, 'offline'), /^Sem ligação à internet/);
  assert.match(say('en', network, 'offline'), /^No internet connection/);
  assert.match(say('pt', http(503, { code: 'server_starting' })), /indisponível de momento/);
  assert.match(say('en', http(503, { code: 'server_unavailable' })), /unavailable right now/);
  assert.match(say('pt', timeout), /demorou demasiado/);
  assert.match(say('pt', http(401, { message: 'Email ou palavra-passe incorretos.' })), /incorretos/);
  for (const text of [say('pt', http(503, { code: 'server_starting' })), say('en', network, 'offline')]) assert.doesNotMatch(text, /azure|sql|database|base de dados|503|container/i);
  assert.equal(api.isServerUnavailable(network), true);
  assert.equal(api.isServerUnavailable(http(401, {})), false);
});

// ---------------------------------------------------------------------------------------------------------------
// Sign-in and registration: wait for the server, then send once.

function loadAuth(outcome, answers) {
  const { AxiosError } = require('axios');
  const posts = [];
  const server = { waits: 0, phase: outcome === 'ready' ? 'ready' : outcome, getPhase() { return this.phase; }, noteUnavailable() {}, async ensureReady() { this.waits++; return outcome; } };
  const service = compile('src/features/auth/services/authService.ts', id => {
    if (id.endsWith('/services/api')) return { __esModule: true, isTechnicalText: () => false, default: { post: async (url, body) => {
      posts.push(url);
      const next = answers.shift();
      if (next === 'network') throw new AxiosError('Network Error', 'ERR_NETWORK', {}, {});
      if (next.status >= 400) throw new AxiosError('refused', 'ERR', {}, {}, { status: next.status, data: next.data, headers: {}, config: {}, statusText: '' });
      return { data: next.data };
    } } };
    if (id === 'i18next') return { __esModule: true, default: i18n };
    if (id === 'axios') return require('axios');
    if (id === 'expo-secure-store') return { setItemAsync: async () => {}, getItemAsync: async () => null, deleteItemAsync: async () => {} };
    if (id === '@/src/services/server') return { serverAvailability: server };
    if (id === '@/src/services/tokenService') return { tokenService: { storeTokens: async () => {}, getRefreshToken: async () => null, clearAll: async () => {} } };
    if (id === '@/src/services/pushTokenState') return { pushTokenState: { get: () => null, set() {} } };
    if (id === '@/src/services/tokenHash') return { refreshTokenHash: async () => '' };
    if (id === '@/src/store/store') return { store: { dispatch() {}, getState: () => ({ auth: {} }) } };
    if (id === '@/src/features/auth/store/authSlice') return { setToken: () => ({}), setUser: () => ({}), rememberEmail: () => ({}) };
    throw new Error('Unexpected dependency: ' + id);
  }).authService;
  return { service, posts, server };
}
const credentials = { email: 'pessoa@example.invalid', password: 'fixture-password' };

test('sign-in waits for the server and sends once; offline or unavailable sends nothing', async () => {
  i18n.language = 'pt';
  const ready = loadAuth('ready', [{ status: 401, data: { code: 'invalid_credentials', message: 'Email ou palavra-passe incorretos.' } }]);
  const wrong = await ready.service.login(credentials, false);
  assert.equal(wrong.success, false); assert.equal(ready.posts.length, 1); assert.equal(ready.server.waits, 1);
  assert.notEqual(wrong.code, 'server_unavailable');

  const offline = loadAuth('offline', []);
  const r1 = await offline.service.login(credentials, false);
  assert.equal(offline.posts.length, 0); assert.equal(r1.code, 'offline'); assert.match(r1.message, /Sem ligação à internet/);

  const down = loadAuth('unavailable', []);
  const r2 = await down.service.register({ username: 'pessoa', email: credentials.email, password: 'x' });
  assert.equal(down.posts.length, 0); assert.equal(r2.code, 'server_unavailable'); assert.match(r2.message, /indisponível de momento/);
});

test('a sign-in that gets no answer is not re-sent and says so plainly', async () => {
  const auth = loadAuth('ready', ['network']);
  const r = await auth.service.login(credentials, false);
  assert.equal(auth.posts.length, 1);
  assert.equal(r.success, false);
  const starting = loadAuth('ready', [{ status: 503, data: { code: 'server_starting' } }]);
  const r2 = await starting.service.login(credentials, false);
  assert.equal(r2.code, 'server_unavailable'); assert.doesNotMatch(r2.message, /iniciar|starting|azure|sql/i);
});

// ---------------------------------------------------------------------------------------------------------------
// The indicator: nothing during the grace period, one accessible line after it, gone when ready.

function fakeAvailability(phase) { return { getPhase: () => phase, subscribe: () => () => {} }; }
// (useSyncExternalStore reads the phase straight from the checker; no copy kept in state.)

test('indicator: hidden while the check is quick, an accessible line after 1.5 s, never shown when ready', async t => {
  const hidden = await renderNative('src/ui/ServerStatus.tsx', 'default', { availability: fakeAvailability('starting') });
  assert.doesNotMatch(hidden.html, /A preparar/, 'nothing before the grace period');
  assert.deepEqual(hidden.calls.find(c => c[0] === 'safeAreaInsets')[1].top, 47, 'the screen keeps its top inset while nothing is shown');
  const shown = await renderNative('src/ui/ServerStatus.tsx', 'default', { availability: fakeAvailability('starting') }, { states: { visible: true } });
  assert.match(shown.html, /A preparar a ligação…/);
  assert.equal(shown.calls.find(c => c[0] === 'safeAreaInsets')[1].top, 0, 'the line takes the top inset: the screen moves down, nothing is covered');
  const children = await renderNative('src/ui/ServerStatus.tsx', 'default', { availability: fakeAvailability('starting'), children: 'ECRÃ' }, { states: { visible: true } });
  assert.ok(children.html.indexOf('A preparar') < children.html.indexOf('ECRÃ'), 'the line sits above the screen, in the flow');
  const shownEn = await renderNative('src/ui/ServerStatus.tsx', 'default', { availability: fakeAvailability('starting') }, { language: 'en', states: { visible: true } });
  assert.match(shownEn.html, /Getting things ready…/);
  assert.doesNotMatch(shown.html + shownEn.html, /servidor|server|azure|base de dados|database/i, 'no technical words');

  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const [phase, expected] of [['starting', true], ['checking', true], ['ready', false], ['offline', false], ['unavailable', false]]) {
    const r = await renderNative('src/ui/ServerStatus.tsx', 'default', { availability: fakeAvailability(phase) }, { captureEffects: true });
    r.effects.forEach(effect => effect());
    t.mock.timers.tick(1499);
    assert.ok(!r.updates.some(([k, v]) => k === 'visible' && v === true), `${phase}: not before 1.5 s`);
    t.mock.timers.tick(1);
    assert.equal(r.updates.some(([k, v]) => k === 'visible' && v === true), expected, `${phase} after 1.5 s`);
  }
});

test('indicator markup: does not block touches, is announced politely, follows the theme tokens', () => {
  const source = fs.readFileSync('src/ui/ServerStatus.tsx', 'utf8');
  assert.doesNotMatch(source, /position: "absolute"/, 'never floats over the screen');
  assert.match(source, /top: 0/, 'the screen below loses the top inset the line already covers');
  assert.match(source, /accessibilityLiveRegion="polite"/);
  assert.match(source, /accessibilityLabel=\{t\("server.preparing"\)\}/);
  assert.doesNotMatch(source, /#[0-9a-f]{3,6}\b/i, 'colours come from the theme');
  const layout = fs.readFileSync('src/app/_layout.tsx', 'utf8');
  assert.match(layout, /startServerAvailability\(\)/, 'checked as soon as the app opens');
  assert.match(layout, /<ServerStatus availability=\{serverAvailability\}>[\s\S]*<AppContent \/>[\s\S]*<\/ServerStatus>/, 'frames the screens instead of floating over them');
});
