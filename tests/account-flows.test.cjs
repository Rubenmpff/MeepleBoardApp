// Account flows A01, A02 and A06 with isolated adapters: no network, no real SecureStore, no real tokens.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

function load(file, deps) {
  const filename = path.resolve(file);
  const mod = new Module(filename);
  mod.require = id => { if (id in deps) return deps[id]; throw new Error('Unexpected dependency: ' + id); };
  mod._compile('const __DEV__ = false;\n' + ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, filename);
  return mod.exports;
}

// A01: the app's rule is the server's (ASP.NET Identity: ASCII upper, lower and digit, plus any other character).
test('A01: password rule equals the server rule', () => {
  const { isStrongPassword } = load('src/features/auth/utils/passwordRules.ts', {});
  for (const ok of ['Example1!', 'Abcdefg1ç', ' Exampl1 ', 'aB3$aB3$']) assert.equal(isStrongPassword(ok), true, ok);
  for (const weak of ['EXAMPLE1!', 'example1!', 'Example!!', 'Example12', 'Ex1!', 'Ábcdefg1!'.toLowerCase()]) assert.equal(isStrongPassword(weak), false, weak);
});

// A tokenService with an in-memory SecureStore and a scripted refresh endpoint.
function tokenServiceWith({ refresh }) {
  const store = {}; const posts = [];
  const jwt = expSeconds => 'h.' + Buffer.from(JSON.stringify({ exp: expSeconds })).toString('base64url') + '.s';
  const axios = Object.assign({ post: async (url, body) => { posts.push(body.refreshToken); return refresh(body.refreshToken); } },
    { isAxiosError: e => !!e?.isAxiosError });
  const { tokenService } = load('src/services/tokenService.ts', {
    'expo-secure-store': {
      getItemAsync: async k => store[k] ?? null,
      setItemAsync: async (k, v) => { store[k] = v; },
      deleteItemAsync: async k => { delete store[k]; },
    },
    axios: { __esModule: true, default: axios },
    'jwt-decode': { jwtDecode: t => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()) },
    '../constants/env': { __esModule: true, default: () => ({ API_URL: 'http://api' }) },
  });
  return { tokenService, store, posts, jwt, now: () => Math.floor(Date.now() / 1000) };
}

test('A02: without «Manter sessão iniciada» nothing is written to the device; with it, both tokens are', async () => {
  const t = tokenServiceWith({ refresh: async () => ({ data: {} }) });
  await t.tokenService.storeTokens(t.jwt(t.now() + 1800), 'refresh-1', false);
  assert.equal(t.store.secure_token, undefined); assert.equal(t.store.secure_refresh_token, undefined);
  await t.tokenService.storeTokens(t.jwt(t.now() + 1800), 'refresh-2', true);
  assert.ok(t.store.secure_token); assert.equal(t.store.secure_refresh_token, 'refresh-2');
});

test('A temporary session renews its 30-minute token with the refresh token kept only in memory', async () => {
  const t = tokenServiceWith({ refresh: async () => ({ data: { token: 'fresh.' + Buffer.from('{"exp":9999999999}').toString('base64url') + '.s', refreshToken: 'refresh-next' } }) });
  await t.tokenService.storeTokens(t.jwt(t.now() - 10), 'refresh-mem', false);
  const token = await t.tokenService.getValidToken();
  assert.ok(token?.startsWith('fresh.'), 'renewed');
  assert.deepEqual(t.posts, ['refresh-mem']);
  assert.equal(t.store.secure_refresh_token, undefined, 'still nothing on the device');
  assert.equal(await t.tokenService.getRefreshToken(), 'refresh-next');
});

test('A06: a persistent session survives a renewal that failed for lack of network; an invalid one does not', async () => {
  const offline = tokenServiceWith({ refresh: async () => { throw Object.assign(new Error('Network Error'), { isAxiosError: true }); } });
  await offline.tokenService.storeTokens(offline.jwt(offline.now() - 10), 'refresh-keep', true);
  assert.equal(await offline.tokenService.getValidToken(), null);
  assert.equal(await offline.tokenService.hasPersistentSession(), true, 'kept for a later renewal');

  const refused = tokenServiceWith({ refresh: async () => { throw Object.assign(new Error('401'), { isAxiosError: true, response: { status: 401 } }); } });
  await refused.tokenService.storeTokens(refused.jwt(refused.now() - 10), 'refresh-bad', true);
  assert.equal(await refused.tokenService.getValidToken(), null);
  assert.equal(await refused.tokenService.hasPersistentSession(), false, 'an invalid session is cleared');
});

// A05: email links are read once; «+» stays «+»; nothing is decoded twice.
test('A05: link parameters are decoded exactly once, as the API encoded them', () => {
  const { parseLinkParams } = load('src/features/auth/utils/linkParams.ts', {});
  const email = 'ana+jogos@example.org'; const token = 'CfDJ8+a/b=c%d&e';
  const url = `meepleboard://reset-password?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`;
  assert.deepEqual(parseLinkParams(url), { email, token });
  assert.deepEqual(parseLinkParams('meepleboard://confirm-email?token=%E0%A4%A&email=x%40y.z'), { email: 'x@y.z' }, 'a badly encoded value is left out, not thrown');
  assert.deepEqual(parseLinkParams('meepleboard://confirm-email'), {});
});
