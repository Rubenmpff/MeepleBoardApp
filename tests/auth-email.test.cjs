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
