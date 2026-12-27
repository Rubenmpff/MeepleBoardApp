// Run the existing auth service against isolated adapters. No network, Expo
// SecureStore or real tokens are accessed by these tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

function loadAuthService(responseData, refusal, pushToken = 'ExponentPushToken[fixture]', stored = {}) {
  const calls = [];
  const answer = async (...args) => {
    if (refusal === 'network') throw new (require('axios').AxiosError)('Network Error', 'ERR_NETWORK', {}, {});
    if (refusal) throw new (require('axios').AxiosError)('refused', 'ERR_BAD_REQUEST', {}, {}, { status: refusal.status, data: refusal.data, headers: {}, config: {}, statusText: '' });
    return { data: responseData };
  };
  const filename = path.resolve('src/features/auth/services/authService.ts');
  const module = new Module(filename);
  module.require = id => {
    if (id.endsWith('/services/api')) return { __esModule: true, default: {
      post: async (...args) => { calls.push(['post', ...args]); return answer(); },
      get: async (...args) => { calls.push(['get', ...args]); return { data: responseData }; },
    }, isTechnicalText: text => /request failed|status code|exception/i.test(text) };
    if (id === 'i18next') return { __esModule: true, default: { language: 'pt', t: key => key } };
    if (id === 'axios') return require('axios');
    if (id === 'expo-secure-store') return {
      setItemAsync: async (...args) => { calls.push(['secureStore', ...args]); stored[args[0]] = args[1]; },
      getItemAsync: async key => stored[key] ?? null,
      deleteItemAsync: async key => { calls.push(['secureStoreDelete', key]); delete stored[key]; },
    };
    if (id === '@/src/services/server') return { serverAvailability: { ensureReady: async () => 'ready', getPhase: () => 'ready', noteUnavailable() {} } };
    if (id === '@/src/services/tokenHash') return { refreshTokenHash: async token => 'sha256:' + token.length };
    if (id === '@/src/services/tokenService') return { tokenService: {
      storeTokens: async (...args) => calls.push(['storeTokens', ...args]),
      getRefreshToken: async () => 'refresh-fixture',
      clearAll: async () => calls.push(['clearAll']),
    } };
    if (id === '@/src/services/pushTokenState') return { pushTokenState: { get: () => pushToken, set: value => { pushToken = value; calls.push(['pushTokenState', value]); } } };
    if (id === '@/src/store/store') return { store: { dispatch: action => calls.push(['dispatch', action]) } };
    if (id === '@/src/features/auth/store/authSlice') return { setToken: token => ({ type: 'auth/setToken', payload: token }), setUser: user => ({ type: 'auth/setUser', payload: user }), rememberEmail: payload => ({ type: 'auth/rememberEmail', payload }) };
    throw new Error('Unexpected service dependency: ' + id);
  };
  module._compile('const __DEV__ = false;\n' + ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, filename);
  return { service: module.exports.authService, calls, stored };
}
for (const rememberMe of [false, true]) {
  test(`Login retains storage delegation and rememberMe=${rememberMe}`, async () => {
    const user = { id: 'fixture-user', userName: 'Fixture', email: 'fixture@example.org' };
    const r = loadAuthService({ success: true, token: 'access-fixture', refreshToken: 'refresh-fixture', user });
    const response = await r.service.login({ email: ' TEST@example.org ', password: ' Example1! ' }, rememberMe);
    assert.equal(response.success, true);
    assert.deepEqual(r.calls[0], ['post', '/auth/login', {
      email: 'test@example.org', password: ' Example1! ', deviceInfo: 'MeepleBoard Mobile App',
    }]);
    assert.deepEqual(r.calls[1], ['storeTokens', 'access-fixture', 'refresh-fixture', rememberMe]);
    assert.deepEqual(r.calls[2], ['dispatch', { type: 'auth/setToken', payload: 'access-fixture' }]);
    // E8-03: the token has no email, so the login answer's email reaches Redux for that person.
    assert.deepEqual(r.calls[3], ['dispatch', { type: 'auth/rememberEmail', payload: { id: 'fixture-user', email: 'fixture@example.org' } }]);
    assert.deepEqual(r.calls[4], ['secureStore', 'current_user', JSON.stringify(user)]);
  });
}
test('Incomplete login responses never reach token storage or Redux', async () => {
  for (const data of [{ success: false }, { success: true, token: 'access-fixture' }, { success: true, token: 'access-fixture', refreshToken: 'refresh-fixture' }]) {
    const r = loadAuthService(data);
    assert.equal((await r.service.login({ email: 'test@example.org', password: 'Example1!' }, false)).success, false);
    assert.equal(r.calls.length, 1);
  }
});
test('Registration retains its endpoint, normalized identity and untrimmed password', async () => {
  const r = loadAuthService({ message: 'fixture response' });
  await r.service.register({ username: ' Player ', email: ' TEST@example.org ', password: ' Example1! ', isMobile: true });
  assert.deepEqual(r.calls[0], ['post', '/auth/register', {
    username: 'Player', email: 'test@example.org', password: ' Example1! ', isMobile: true,
  }]);
});
test('Confirmation, resend, recovery and reset retain their existing request contracts', async () => {
  const r = loadAuthService({ message: 'fixture response' });
  await r.service.confirmEmail('test+value', ' TEST@example.org ');
  await r.service.resendConfirmationEmail(' TEST@example.org ');
  await r.service.forgotPassword(' TEST@example.org ');
  await r.service.resetPassword({ email: ' TEST@example.org ', token: 'test+value', password: 'Example1!', confirmPassword: 'Example1!' });
  assert.deepEqual(r.calls, [
    ['get', '/auth/confirm-email', { params: { token: 'test+value', email: 'test@example.org' } }],
    ['post', '/auth/resend-confirmation', { email: 'test@example.org', isMobile: true }],
    ['post', '/auth/forgot-password', { email: 'test@example.org', isMobile: true }],
    ['post', '/auth/reset-password', { email: 'test@example.org', token: 'test+value', password: 'Example1!', confirmPassword: 'Example1!' }],
  ]);
});

test('Recovery and resend decide by the stable codes and never show the server text', async () => {
  const accepted = loadAuthService({ message: 'If this address can receive the email, it is on its way.', code: 'email_request_accepted' });
  for (const call of ['forgotPassword', 'resendConfirmationEmail']) {
    const response = await accepted.service[call]('test@example.org');
    assert.equal(response.success, true);
    assert.equal(response.code, 'email_request_accepted');
  }
  for (const call of ['forgotPassword', 'resendConfirmationEmail']) {
    const limited = loadAuthService(null, { status: 429, data: { message: 'Too many requests for this address. Please try again later.', code: 'too_many_requests' } });
    const response = await limited.service[call]('test@example.org');
    assert.deepEqual([response.success, response.code, response.message], [false, 'too_many_requests', 'auth:errors.tooManyEmailRequests']);
    const refused = loadAuthService(null, { status: 400, data: { isSuccess: false, errors: ['Email is required.'] } });
    const other = await refused.service[call]('test@example.org');
    assert.equal(other.success, false);
    assert.equal(other.message, 'auth:errors.' + call, 'the English server text reached the person');
  }
});

test('Logout tells the API which refresh and push token belong to this device, then clears the local session', async () => {
  const r = loadAuthService({ message: 'ok' });
  await r.service.logout();
  assert.deepEqual(r.calls[0], ['post', '/auth/logout', { refreshToken: 'refresh-fixture', expoPushToken: 'ExponentPushToken[fixture]' }, { timeout: 5000 }]);
  assert.deepEqual(r.calls.slice(1), [['pushTokenState', null], ['clearAll']]);
});
test('Logout still ends the local session when the API cannot be reached', async () => {
  const r = loadAuthService(null, { status: 503, data: 'unavailable' });
  await r.service.logout();
  assert.deepEqual(r.calls.slice(1), [['pushTokenState', null], ['clearAll']]);
});

test('Logout without Internet ends the local session and keeps only the refresh token hash for later', async () => {
  const r = loadAuthService(null, 'network');
  await r.service.logout();
  const pending = JSON.parse(r.stored.pending_offline_logouts);
  assert.deepEqual(pending, [{ refreshTokenHash: 'sha256:15', expoPushToken: 'ExponentPushToken[fixture]' }]);
  assert.ok(!JSON.stringify(r.stored).includes('refresh-fixture'), 'the refresh token itself is never kept');
  assert.deepEqual(r.calls.slice(-2), [['pushTokenState', null], ['clearAll']]);
});
test('A logout the server answered (even with an error) leaves nothing pending', async () => {
  const r = loadAuthService(null, { status: 401, data: {} });
  await r.service.logout();
  assert.equal(r.stored.pending_offline_logouts, undefined);
});
test('Pending logouts are sent on start and cleared once the server answers; kept while offline', async () => {
  const item = { refreshTokenHash: 'sha256:15', expoPushToken: null };
  const offline = loadAuthService(null, 'network', undefined, { pending_offline_logouts: JSON.stringify([item]) });
  await offline.service.sendPendingLogouts();
  assert.deepEqual(JSON.parse(offline.stored.pending_offline_logouts), [item]);
  const online = loadAuthService(null, undefined, undefined, { pending_offline_logouts: JSON.stringify([item]) });
  await online.service.sendPendingLogouts();
  assert.deepEqual(online.calls[0], ['post', '/auth/offline-logout', item, { timeout: 5000 }]);
  assert.equal(online.stored.pending_offline_logouts, undefined);
});
