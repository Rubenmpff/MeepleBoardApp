// DeviceTests only: Perfil e definições (stage 6.7) against the real API — legal documents by version (C12/D8): an
// administrator publishes, existing accounts are asked and never given an acceptance they did not make, only exact
// current versions are accepted, a new version asks again; registration refuses a replaced version before creating
// anything. PERF01: the user name (taken, too short) and the password (current required, rule, every session ends).
//   node tools/device-tests/verify-profile-legal.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people (the API's disposable.cjs); everything, including the versions published here, is removed at the end.
// Never the iPhone accounts; never prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'profile-legal', people: [{ role: 'admin', admin: true }, { role: 'autor' }, { role: 'participante' }] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const call = async (u, method, route, body) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { ...(u ? { Authorization: `Bearer ${u.token}` } : {}), 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; }
    return { status: r.status, data };
  };
  const [ADM, A, P] = await Promise.all(['admin', 'autor', 'participante'].map(r => world.login(r)));
  const v = `dt-${world.stamp}`;
  const publish = (u, kind, version, requiresAcceptance = true) => call(u, 'POST', '/legal/admin', { kind, version, title: `${kind} ${version}`, url: `https://example.invalid/${kind}/${version}`, requiresAcceptance });

  // 1. Before this run publishes anything, these people have accepted nothing (none is ever assumed).
  const before = (await call(P, 'GET', '/legal/me')).data;
  assert.ok(before.documents.every(d => !d.accepted || d.acceptedAt), 'no undated acceptance');
  const hadAccepted = before.documents.some(d => d.accepted);
  assert.equal(hadAccepted, false, 'a fresh account has accepted nothing');

  // 2. Only administrators publish; https only; privacy is informative.
  assert.equal((await publish(A, 'Terms', v + '-1')).status, 403, 'not an administrator');
  assert.equal((await call(ADM, 'POST', '/legal/admin', { kind: 'Terms', version: v + '-x', title: 'T', url: 'http://example.invalid', requiresAcceptance: true })).status, 400, 'https only');
  const terms1 = (await publish(ADM, 'Terms', v + '-1')).data;
  const rules1 = (await publish(ADM, 'CommunityRules', v + '-1')).data;
  const privacy = (await publish(ADM, 'Privacy', v + '-1', true)).data;
  assert.equal(privacy.requiresAcceptance, false, 'privacy is never accepted');
  assert.equal((await publish(ADM, 'Terms', v + '-1')).status, 409, 'a version once');
  const current = (await call(null, 'GET', '/legal/current')).data;
  assert.deepEqual(current.filter(d => d.version.startsWith(v)).map(d => d.kind).sort(), ['CommunityRules', 'Privacy', 'Terms'], 'the current versions, also before signing in');
  pass('only administrators publish (https, once per version); privacy is informative; current versions are public');

  // 3. An existing account is asked at its next entry; nothing is recorded for it.
  const asked = (await call(P, 'GET', '/legal/me')).data;
  assert.equal(asked.pending, true, 'asked');
  assert.ok(asked.documents.every(d => !d.accepted && !d.acceptedAt), 'nothing accepted for it');
  // 4. Registration with a replaced version is refused before creating the account.
  const terms2 = (await publish(ADM, 'Terms', v + '-2')).data;
  const email = `desc-registo-${world.stamp}@meepleboard.test`;
  const refused = await call(null, 'POST', '/auth/register', { userName: `Teste-registo-${world.stamp}`, email, password: 'Registo-Teste1!', isMobile: true, acceptedLegalDocumentIds: [terms1.id, rules1.id] });
  assert.equal(refused.status, 400, 'refused'); assert.equal(refused.data.code, 'legal_stale');
  assert.equal((await call(null, 'POST', '/auth/login', { email, password: 'Registo-Teste1!', deviceInfo: 'verify' })).status === 200, false, 'no account was created');
  pass('existing accounts are asked and never given an acceptance; registration refuses a replaced version before creating anything');

  // 4b. The API enforces it: everything waits, except reading and accepting, who is signed in, the session and deletion.
  const blocked = await call(P, 'GET', '/friendships');
  assert.equal(blocked.status, 403); assert.equal(blocked.data.code, 'legal_acceptance_required');
  for (const [method, route] of [['GET', '/legal/me'], ['GET', '/legal/current'], ['GET', '/users/me'], ['GET', '/users/me/deletion-summary']])
    assert.ok((await call(P, method, route)).status < 400, `${method} ${route} stays open`);
  const second = await (await fetch(base + '/MeepleBoard/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: world.people.participante.email, password: world.people.participante.password, deviceInfo: 'verify-logout' }) })).json();
  assert.ok((await call({ token: second.token }, 'POST', '/auth/logout', { refreshToken: second.refreshToken })).status < 400, 'signing out stays open');
  pass('the API itself refuses other requests (403 legal_acceptance_required) and keeps legal, session, sign-out and deletion open');

  // 5. Accepting: exact current versions only; recorded with version and moment; a new version asks again.
  assert.equal((await call(P, 'POST', '/legal/me/accept', { documentIds: [terms1.id] })).status, 409, 'a replaced version');
  assert.equal((await call(P, 'POST', '/legal/me/accept', { documentIds: [privacy.id] })).status, 409, 'privacy is not accepted');
  assert.equal((await call(P, 'POST', '/legal/me/accept', { documentIds: [terms2.id, rules1.id] })).status, 204);
  const done = (await call(P, 'GET', '/legal/me')).data;
  assert.equal(done.pending, false);
  const t2 = done.documents.find(d => d.document.id === terms2.id);
  assert.ok(t2.accepted && t2.acceptedVersion === v + '-2' && Date.parse(t2.acceptedAt) > Date.now() - 120e3, 'version and moment');
  assert.equal((await call(A, 'GET', '/legal/me')).data.pending, true, 'another person still has to accept');
  const terms3 = (await publish(ADM, 'Terms', v + '-3')).data;
  const again = (await call(P, 'GET', '/legal/me')).data;
  assert.equal(again.pending, true, 'a new version asks again');
  assert.equal(again.documents.find(d => d.document.id === terms3.id).acceptedVersion, v + '-2', 'the version accepted before stays as history');
  await publish(ADM, 'CommunityRules', v + '-1b', false);
  assert.ok(!(await call(P, 'GET', '/legal/me')).data.documents.find(d => d.document.kind === 'CommunityRules').document.requiresAcceptance, 'an editorial correction asks nobody');
  pass('only exact current versions are accepted, with version and moment; a new version asks again; the earlier acceptance stays');
  assert.equal((await call(P, 'GET', '/friendships')).status, 403, 'blocked again by the new version');
  assert.equal((await call(P, 'POST', '/legal/me/accept', { documentIds: [terms3.id] })).status, 204);
  assert.equal((await call(P, 'GET', '/friendships')).status, 200, 'open at once after accepting');

  // 6. PERF01: the user name — taken, too short, changed.
  assert.equal((await call(P, 'PATCH', '/users/me/profile', { userName: world.people.autor.userName })).status, 409, 'taken');
  assert.equal((await call(P, 'PATCH', '/users/me/profile', { userName: 'ab' })).status, 400, 'too short');
  const newName = `Teste-nome-${world.stamp}`;
  assert.equal((await call(P, 'PATCH', '/users/me/profile', { userName: newName })).status, 204);
  assert.equal((await call(P, 'GET', '/users/me')).data.userName, newName);
  // The password: current required, the registration rule, then every session ends.
  const account = world.people.participante;
  // Another device signed in before the change: its access and refresh tokens must stop working too.
  const other = await (await fetch(base + '/MeepleBoard/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: account.email, password: account.password, deviceInfo: 'verify-other-device' }) })).json();
  assert.equal((await call({ token: other.token }, 'GET', '/users/me')).status, 200, 'the other device works before');
  assert.equal((await call(P, 'POST', '/users/me/password', { currentPassword: 'Errada-123!', newPassword: 'Nova-Senha-1!' })).data.code, 'current_password');
  assert.equal((await call(P, 'POST', '/users/me/password', { currentPassword: account.password, newPassword: 'fraca' })).status, 400, 'the rule');
  assert.equal((await call(P, 'POST', '/users/me/password', { currentPassword: account.password, newPassword: 'Nova-Senha-1!' })).status, 204);
  assert.equal((await call(P, 'GET', '/users/me')).status, 401, 'the session that changed it ended too');
  assert.equal((await call({ token: other.token }, 'GET', '/users/me')).status, 401, 'the other device\'s access token is refused');
  const refresh = await fetch(base + '/MeepleBoard/auth/refresh-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: other.refreshToken }) });
  assert.notEqual(refresh.status, 200, 'and its refresh token cannot renew it');
  assert.notEqual((await call(null, 'POST', '/auth/login', { email: account.email, password: account.password, deviceInfo: 'verify' })).status, 200, 'the old password no longer works');
  assert.equal((await call(null, 'POST', '/auth/login', { email: account.email, password: 'Nova-Senha-1!', deviceInfo: 'verify' })).status, 200, 'the new one does');
  pass('user name (taken, too short, changed) and password (current required, rule; every session ends; the new one signs in)');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
