// Stage 6.7 (Perfil e definições): categories, theme (Automático, Claro, Escuro), PERF01 profile and password,
// D02 language, C12/D8 legal acceptance (exact versions, never assumed). Isolated services.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const S = 'src/features/settings/screens/';
const me = { auth: { user: { id: 'me', userName: 'Teste-eu', email: 'eu@example.invalid' } } };

test('Definições are grouped: Conta, Aparência, Privacidade e segurança, Notificações, Legal e informação; the session last', async () => {
  const r = await renderNative(S + 'SettingsScreen.tsx', 'default', {}, {});
  const order = ['Conta', 'Aparência', 'Privacidade e segurança', 'Notificações', 'Legal e informação', 'Terminar sessão', 'Eliminar conta'].map(x => r.html.indexOf(x));
  assert.ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), 'in this order');
  for (const [label, route] of [['Palavra-passe', '/settings/password'], ['Privacidade', '/settings/privacy'], ['Documentos legais', '/settings/legal']]) {
    await r.press(label); assert.equal(r.routes.at(-1), route);
  }
});

test('Theme: Automático, Claro and Escuro change at once and are kept on this device', async () => {
  const r = await renderNative(S + 'SettingsScreen.tsx', 'default', {}, {});
  for (const label of ['Automático', 'Claro', 'Escuro']) assert.ok(r.controls.some(c => c.accessibilityLabel === label), label);
  await r.press('Escuro');
  assert.ok(r.updates.some(([i, v]) => i === 0 && v === 'dark'));
});

test('PERF01: the user name follows the registration length; a name in use is said', async () => {
  const short = await renderNative(S + 'AccountScreen.tsx', 'default', {}, { states: { 0: 'ab' } });
  await short.press('Guardar'); assert.ok(!short.calls.some(c => c[0] === 'updateProfile'));
  assert.ok(short.updates.some(([i, v]) => i === 1 && /entre 3 e 30/.test(v)));
  const taken = await renderNative(S + 'AccountScreen.tsx', 'default', {}, { states: { 0: 'Outro-nome' }, services: { updateProfile: Object.assign(new Error('taken'), { response: { status: 409 } }) } });
  await taken.press('Guardar');
  assert.deepEqual(taken.calls.find(c => c[0] === 'updateProfile'), ['updateProfile', 'Outro-nome']);
  assert.ok(taken.updates.some(([i, v]) => i === 1 && /já está a ser usado/.test(v)));
});

test('PERF01: the password needs the current one and the registration rule; a wrong current password is said', async () => {
  const host = await renderNative(S + 'ChangePasswordScreen.tsx', 'default', {}, {});
  const { passwordProblem } = host.load(S + 'ChangePasswordScreen.tsx');
  assert.equal(passwordProblem('', 'Nova-Senha1!', 'Nova-Senha1!'), 'current');
  assert.equal(passwordProblem('Antiga1!', 'fraca', 'fraca'), 'rule');
  assert.equal(passwordProblem('Antiga-1!x', 'Antiga-1!x', 'Antiga-1!x'), 'same');
  assert.equal(passwordProblem('Antiga1!', 'Nova-Senha1!', 'Outra-Senha1!'), 'confirm');
  assert.equal(passwordProblem('Antiga1!', 'Nova-Senha1!', 'Nova-Senha1!'), null);
  const wrong = await renderNative(S + 'ChangePasswordScreen.tsx', 'default', {}, { states: { 0: 'Errada1!', 1: 'Nova-Senha1!', 2: 'Nova-Senha1!' },
    services: { changePassword: Object.assign(new Error('x'), { response: { data: { code: 'current_password' } } }) } });
  await wrong.press('Alterar palavra-passe');
  assert.ok(wrong.updates.some(([i, v]) => i === 3 && v === 'wrong'));
  assert.ok(!wrong.calls.some(c => c[0] === 'login'), 'no new sign-in after a refusal');
});

test('D02: a language change that does not take effect goes back to the stored choice and says so', async () => {
  const r = await renderNative(S + 'LanguageScreen.tsx', 'default', {}, { states: { 0: 'pt' }, languageError: new Error('storage') });
  await r.press('English');
  assert.ok(r.calls.some(c => c[0] === 'alert'));
  assert.ok(!r.updates.some(([i, v]) => i === 0 && v === 'en'), 'never shows English as chosen');
});

const doc = (id, kind, version, requires = true) => ({ id, kind, version, title: `${kind} ${version}`, url: `https://example.invalid/${id}`, requiresAcceptance: requires, publishedAt: '2026-12-01T00:00:00Z' });

test('C12/D8: the pending versions are accepted only after «Li e aceito»; exactly those ids are sent; a replaced version reloads', async () => {
  const status = { pending: true, documents: [{ document: doc('t2', 'Terms', '2'), accepted: false, acceptedVersion: '1', acceptedAt: '2026-11-01T00:00:00Z' }, { document: doc('r1', 'CommunityRules', '1'), accepted: true, acceptedVersion: '1' }, { document: doc('p1', 'Privacy', '1', false), accepted: false }] };
  const C = 'src/features/legal/components/LegalAcceptance.tsx';
  let reloaded = 0;
  const off = await renderNative(C, 'default', { status, onAccepted() { reloaded++; } }, { services: { accept: undefined } });
  assert.match(off.html, /aceitaste a versão 1/);
  assert.equal(off.controls.find(c => c.accessibilityLabel === 'Aceitar').disabled, true, 'not before agreeing');
  const on = await renderNative(C, 'default', { status, onAccepted() { reloaded++; } }, { states: { 0: true }, services: { accept: undefined } });
  await on.press('Aceitar');
  assert.deepEqual(on.calls.find(c => c[0] === 'accept'), ['accept', ['t2']], 'only the pending version that requires acceptance');
  const stale = await renderNative(C, 'default', { status, onAccepted() { reloaded++; } }, { states: { 0: true }, services: { accept: Object.assign(new Error('stale'), { response: { status: 409 } }) } });
  await stale.press('Aceitar');
  assert.ok(stale.updates.some(([i, v]) => i === 2 && /versão nova/.test(v))); assert.ok(reloaded >= 2);
});

test('C12/D8: Documentos legais say the version accepted and when, informative privacy, and nothing published', async () => {
  const status = { pending: false, documents: [{ document: doc('t2', 'Terms', '2'), accepted: true, acceptedVersion: '2', acceptedAt: '2026-12-05T10:00:00Z' }, { document: doc('p1', 'Privacy', '1', false), accepted: false }] };
  const r = await renderNative(S + 'LegalScreen.tsx', 'default', {}, { states: { 0: status } });
  assert.match(r.html, /aceite a versão 2 a/); assert.match(r.html, /informativo/);
  const none = await renderNative(S + 'LegalScreen.tsx', 'default', {}, { states: { 0: { pending: false, documents: [] } } });
  assert.match(none.html, /ainda não foram publicados/);
});
