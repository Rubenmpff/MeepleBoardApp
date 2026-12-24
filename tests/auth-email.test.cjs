// E8-03: the account email (absent from the token) is kept in Redux for the signed-in person only.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

function loadSlice() {
  const filename = path.resolve('src/features/auth/store/authSlice.ts');
  const module = new Module(filename);
  module.require = id => {
    if (id === '@reduxjs/toolkit' || id === 'jwt-decode') return require(id);
    if (id === 'expo-secure-store') return { deleteItemAsync: async () => undefined };
    if (id === '@/src/features/users/types/User') return {};
    throw new Error('Unexpected dependency: ' + id);
  };
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
  return module.exports;
}
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (id, name) => `${b64({ alg: 'none' })}.${b64({ nameid: id, unique_name: name })}.x`;

test('the token alone has no email; rememberEmail adds it for the same person only', () => {
  const { default: reducer, setToken, rememberEmail } = loadSlice();
  let state = reducer(undefined, setToken(token('a', 'Ana')));
  assert.equal(state.user.email, undefined);
  state = reducer(state, rememberEmail({ id: 'b', email: 'b@example.org' }));
  assert.equal(state.user.email, undefined, 'another account email is ignored');
  state = reducer(state, rememberEmail({ id: 'a', email: 'a@example.org' }));
  assert.equal(state.user.email, 'a@example.org');
});

test('a refreshed token keeps the email of the same person, never of another', () => {
  const { default: reducer, setToken, rememberEmail } = loadSlice();
  let state = reducer(reducer(undefined, setToken(token('a', 'Ana'))), rememberEmail({ id: 'a', email: 'a@example.org' }));
  state = reducer(state, setToken(token('a', 'Ana Maria')));
  assert.deepEqual([state.user.userName, state.user.email], ['Ana Maria', 'a@example.org']);
  state = reducer(state, setToken(token('b', 'Bruno')));
  assert.equal(state.user.email, undefined);
  assert.equal(reducer(state, setToken(null)).user, null);
});

test('every sign-out path forgets the session memory: Redux account, library, friends cache and per-account memory', () => {
  const read = file => fs.readFileSync(path.resolve(file), 'utf8');
  const forget = read('src/features/auth/services/forgetSession.ts');
  for (const call of ['forgetAccountMemory()', 'forgetFriendsCache()', 'store.dispatch(logout())']) assert.ok(forget.includes(call), call);
  for (const file of ['src/features/settings/screens/SettingsScreen.tsx', 'src/features/settings/screens/ChangePasswordScreen.tsx', 'src/features/legal/components/LegalGate.tsx', 'src/features/settings/services/accountDeletion.ts']) {
    const source = read(file);
    assert.ok(source.includes('forgetSessionMemory()') && !source.includes('forgetAccountMemory()'), file);
  }
  const { default: reducer, setToken, rememberEmail, logout } = loadSlice();
  const state = reducer(reducer(reducer(undefined, setToken(token('a', 'Ana'))), rememberEmail({ id: 'a', email: 'a@example.org' })), logout());
  assert.deepEqual([state.user, state.token], [null, null]);
});

test('a session from before E8-03 gets its email: a stored profile of another account or without email is replaced from /users/me', () => {
  const layout = fs.readFileSync(path.resolve('src/app/_layout.tsx'), 'utf8');
  assert.match(layout, /if \(!user\?\.email \|\| String\(user\.id\) !== me\)/);
});
