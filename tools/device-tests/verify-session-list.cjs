// DeviceTests only: S-LIST02 and S-LIST03 against the real API — the session list says how many matches each reader
// played in each session (zero included, the same matches the detail shows) and the real participant names, never
// «Jogador Desconhecido»; an anonymised account keeps its neutral deleted: marker (the app shows «Conta eliminada»).
//   node tools/device-tests/verify-session-list.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people and games (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts; never
// prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';
const HOUR = 3600e3;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UNKNOWN = 'Jogador Desconhecido';

run({ label: 'session-list', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'membro' }], friends: [['autor', 'participante'], ['autor', 'membro']] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const call = async (u, method, route, body) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; }
    return { status: r.status, data };
  };
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const { emptyDraft, draftToForm } = host.load('src/features/games/matches/utils/matchDraft.ts');
  // As the 3-step registration sends «Avaliar depois» with «Não sei» for the duration (the quick registration is gone).
  const registerLater = d => draftToForm(d, { scoresEnabled: false, ratingDeferred: true, durationMethod: 'Unknown' });
  const { mapMatchFormToRequest } = host.load('src/features/games/matches/utils/mapMatchFormToRequest.ts');
  const [A, P, M] = await Promise.all(['autor', 'participante', 'membro'].map(r => world.login(r)));
  const names = Object.fromEntries(['autor', 'participante', 'membro'].map(r => [world.people[r].id, world.people[r].userName]));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();
  const person = u => ({ id: u.id, username: u.name, isWinner: false });

  // A session with three people and two matches: autor + participante, autor + membro. And one with none.
  const s = (await call(A, 'POST', '/session', { name: 'Sessão de teste · lista', scheduledStartDate: new Date().toISOString(), playerIds: [P.id, M.id] })).data;
  for (const u of [P, M]) assert.equal((await call(u, 'POST', `/session/${s.id}/invites/respond`, { accept: true })).status, 200);
  let state; for (let i = 0; i < 20; i++) { state = (await call(A, 'GET', `/session/${s.id}`)).data; if (state.status === 'Active') break; await sleep(1500); }
  assert.equal(state.status, 'Active', 'the session started');
  const date = new Date(Math.max(Date.parse(state.scheduledStartDate), Date.now() - HOUR));
  for (const other of [P, M]) {
    const body = mapMatchFormToRequest(registerLater({ ...emptyDraft(s.id), game: { id: g.game.id, name: g.game.name }, matchDate: date, competitiveResult: 'Undefined', players: [person(A), person(other)] }));
    const r = await call(A, 'POST', '/matches', body); assert.equal(r.status, 201, 'session match: ' + JSON.stringify(r.data).slice(0, 200));
  }
  const empty = (await call(A, 'POST', '/session', { name: 'Sessão de teste · sem partidas', scheduledStartDate: new Date(Date.now() + 48 * HOUR).toISOString(), playerIds: [P.id] })).data;

  const listed = async (u, id) => (await call(u, 'GET', '/session/mine')).data.find(x => x.id === id);
  const expected = new Map([[A, 2], [P, 1], [M, 1]]);
  for (const [u, n] of expected) {
    const item = await listed(u, s.id), detail = (await call(u, 'GET', `/session/${s.id}`)).data;
    assert.equal(item.matchCount, n, `${u.name}: list count`);
    assert.equal(detail.matchCount, n, `${u.name}: detail count`); assert.equal(detail.matches.length, n, `${u.name}: detail matches`);
    assert.equal(item.matches.length, 0, 'the list never sends the matches themselves');
    for (const p of item.players) assert.equal(p.userName, names[p.userId], `${u.name}: real name in the list`);
    assert.deepEqual(item.players.map(p => p.userName).sort(), detail.players.map(p => p.userName).sort(), 'list and detail give the same names');
  }
  for (const u of [A, P]) assert.equal((await listed(u, empty.id)).matchCount, 0, 'zero for a session without matches');
  pass('each reader sees the matches they played in each session (autor 2, the others 1, zero included), equal in list and detail');
  pass('the list gives every participant\'s real name, as the detail does; no «' + UNKNOWN + '»');

  // An anonymised account keeps its place with the neutral marker; the counts of the others do not change.
  const pw = world.people.membro.password;
  const del = await fetch(base + '/MeepleBoard/users/me', { method: 'DELETE', headers: { Authorization: `Bearer ${M.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
  assert.ok(del.status === 200 || del.status === 204, 'membro deletes the account: HTTP ' + del.status);
  const after = await listed(A, s.id), detail = (await call(A, 'GET', `/session/${s.id}`)).data;
  const gone = after.players.find(p => p.userId === M.id);
  assert.match(gone.userName, /^deleted:[0-9a-f]{8}$/, 'the deleted account shows its marker, not an unknown player');
  assert.equal(detail.players.find(p => p.userId === M.id).userName, gone.userName, 'the same in the detail');
  assert.equal(after.matchCount, 2, 'autor keeps both matches');
  assert.ok(!JSON.stringify(after).includes(UNKNOWN));
  pass('an anonymised participant keeps the deleted: marker in list and detail («Conta eliminada» in the app); counts unchanged');
});
