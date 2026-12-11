// DeviceTests only: ERR01 (stage 6.9) — every refusal of sign-in, registration, confirmation and reset carries a
// stable code the app decides by, never the wording; the security rules stay (the same answer for an unknown account
// and a wrong password; recovery never tells accounts apart). Registration refusals create nothing.
//   node tools/device-tests/verify-auth-codes.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people (the API's disposable.cjs), one with an unconfirmed email; removed at the end. Never the iPhone accounts;
// never prints credentials, tokens or links.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099/MeepleBoard';

run({ label: 'auth-codes', people: [{ role: 'autor' }, { role: 'novo', unconfirmed: true }] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const post = async (route, body) => { const r = await fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const t = await r.text(); let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; } return { status: r.status, data }; };
  const A = world.people.autor, N = world.people.novo;

  // Sign-in: missing, wrong (the same for an unknown address), unconfirmed only after the password matches.
  // An empty field is refused by model validation (400) before the service; the app checks it locally before sending.
  const missing = await post('/auth/login', { email: A.email, password: '', deviceInfo: 'verify' });
  assert.equal(missing.status, 400); assert.ok(!missing.data?.code || missing.data.code === 'missing_credentials');
  const wrong = await post('/auth/login', { email: A.email, password: 'Errada-123!', deviceInfo: 'verify' });
  const unknown = await post('/auth/login', { email: `ninguem-${world.stamp}@meepleboard.test`, password: 'Errada-123!', deviceInfo: 'verify' });
  assert.equal(wrong.data.code, 'invalid_credentials'); assert.deepEqual([unknown.status, unknown.data.code, unknown.data.message], [wrong.status, wrong.data.code, wrong.data.message], 'identical for an unknown account');
  assert.equal((await post('/auth/login', { email: N.email, password: 'Errada-123!', deviceInfo: 'verify' })).data.code, 'invalid_credentials', 'unconfirmed is not revealed without the password');
  assert.equal((await post('/auth/login', { email: N.email, password: N.password, deviceInfo: 'verify' })).data.code, 'email_not_confirmed');
  pass('sign-in: empty fields refused (400), invalid_credentials (identical for unknown accounts), email_not_confirmed only with the right password');

  // Registration refusals by code; none creates an account.
  const name = `Teste-registo-${world.stamp}`, email = `desc-registo-${world.stamp}@meepleboard.test`;
  for (const [body, code] of [
    [{ userName: name, email: A.email, password: 'Registo-Teste1!' }, 'email_taken'],
    [{ userName: A.userName, email, password: 'Registo-Teste1!' }, 'username_taken'],
    [{ userName: name, email, password: 'fraca' }, 'password_rules'],
    [{ userName: 'nome com espaços!', email, password: 'Registo-Teste1!' }, 'invalid_username'],
  ]) {
    const r = await post('/auth/register', { ...body, isMobile: true });
    assert.equal(r.status, 400, code); assert.equal(r.data.code, code, JSON.stringify(r.data));
  }
  assert.notEqual((await post('/auth/login', { email, password: 'Registo-Teste1!', deviceInfo: 'verify' })).data?.code, 'email_not_confirmed', 'no account was created');
  pass('registration: email_taken, username_taken, password_rules, invalid_username; nothing is created');

  // Links: a wrong confirmation or reset token says invalid_token.
  const confirm = await fetch(`${base}/auth/confirm-email?token=invalido&email=${encodeURIComponent(N.email)}`);
  const confirmData = await confirm.json().catch(() => ({}));
  assert.equal(confirmData.code, 'invalid_token');
  const reset = await post('/auth/reset-password', { email: A.email, token: 'invalido', password: 'Nova-Senha-1!', confirmPassword: 'Nova-Senha-1!' });
  assert.equal(reset.data.code, 'invalid_token');
  pass('links: a wrong confirmation or reset token answers invalid_token');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
