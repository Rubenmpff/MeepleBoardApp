// DeviceTests only: the registration's idempotency key against the real API and SQL. The request is built by the app's
// own code (utils/matchDraft + mapMatchFormToRequest). A lost response after the server saved, then a retry; simultaneous
// saves; the same key with other data; requests without a key (older clients).
//   node tools/device-tests/verify-idempotent-registration.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people and games (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts; never
// prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'idempotent-registration', people: [{ role: 'autor' }, { role: 'participante' }], friends: [['autor', 'participante']] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const post = async (u, body) => {
    const r = await fetch(base + '/MeepleBoard/matches', { method: 'POST', headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: r.status, replayed: r.headers.get('idempotent-replayed') === 'true', body: await r.json().catch(() => null) };
  };
  // The request reaches the server, which saves; the connection is cut before the answer is read (lost response).
  const postAndLoseResponse = (u, body) => new Promise(resolve => {
    const data = JSON.stringify(body);
    const req = http.request(base + '/MeepleBoard/matches', { method: 'POST', headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } },
      res => { res.destroy(); resolve(); });
    req.on('error', () => resolve());
    req.end(data);
  });
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const { emptyDraft, draftToForm } = host.load('src/features/games/matches/utils/matchDraft.ts');
  // As the 3-step registration sends «Avaliar depois» with «Não sei» for the duration (the quick registration is gone).
  const registerLater = d => draftToForm(d, { scoresEnabled: false, ratingDeferred: true, durationMethod: 'Unknown' });
  const { mapMatchFormToRequest } = host.load('src/features/games/matches/utils/mapMatchFormToRequest.ts');
  const [A, P] = await Promise.all(['autor', 'participante'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();
  const history = async () => ((await (await fetch(`${base}/MeepleBoard/matches/history/game/${g.game.id}`, { headers: { Authorization: `Bearer ${A.token}` } })).json().catch(() => [])) || []).length;
  const draft = () => ({ ...emptyDraft(), game: { id: g.game.id, name: g.game.name }, competitiveResult: 'Undefined', matchDate: new Date(Date.now() - 3600e3),
    players: [{ id: A.id, username: A.name, isWinner: false }, { id: P.id, username: P.name, isWinner: false }] });

  // 1. Communication failure after the server saved, then «Guardar» again: the same match, not a second one.
  const d1 = draft();
  const request = mapMatchFormToRequest(registerLater(d1));
  assert.equal(request.clientRequestId, d1.requestId);
  const before = await history();
  await postAndLoseResponse(A, request);
  await new Promise(r => setTimeout(r, 800));
  assert.equal(await history(), before + 1, 'the server saved the first attempt');
  const retry = await post(A, request);
  assert.equal(retry.status, 201); assert.equal(retry.replayed, true);
  assert.equal(await history(), before + 1, 'the retry did not create a second match');
  const again = await post(A, request);
  assert.equal(again.body.id, retry.body.id);
  pass('a lost response after the save, then retries: the same match is returned and only one is stored');

  // 2. Simultaneous saves of one draft (double tap on two devices or a retry racing the first): one match.
  const d2 = draft();
  const body2 = mapMatchFormToRequest(registerLater(d2));
  const n = await history();
  const answers = await Promise.all(Array.from({ length: 5 }, () => post(A, body2)));
  assert.ok(answers.every(a => a.status === 201), answers.map(a => a.status).join(','));
  assert.equal(new Set(answers.map(a => a.body.id)).size, 1, 'all answers name the same match');
  assert.equal(await history(), n + 1, 'the database kept one');
  pass('five simultaneous saves with one key: one match, the same answer for all');

  // 3. The same key with other data: refused (409) with the saved match to open; nothing new stored.
  const changed = mapMatchFormToRequest(draftToForm({ ...d2, competitiveResult: 'Win', players: d2.players.map((p, i) => ({ ...p, isWinner: i === 0 })) },
    { scoresEnabled: false, ratingDeferred: true, durationMethod: 'Unknown' }));
  const conflict = await post(A, changed);
  assert.equal(conflict.status, 409); assert.equal(conflict.body.code, 'requestKeyReused'); assert.equal(conflict.body.matchId, answers[0].body.id);
  assert.equal(await history(), n + 1);
  pass('the same key with other data is refused with 409 and points to the match already saved');

  // 4. The key belongs to its creator: another person using the same key creates their own match.
  const theirs = await post(P, { ...body2, playerIds: [P.id, A.id] });
  assert.equal(theirs.status, 201); assert.notEqual(theirs.body.id, answers[0].body.id); assert.equal(theirs.replayed, false);
  pass('keys are unique per creator, not across people');

  // 5. Older clients (no key): each request is a new match, as before.
  const legacy = { ...body2 }; delete legacy.clientRequestId;
  const m = await history();
  const l1 = await post(A, legacy), l2 = await post(A, legacy);
  assert.equal(l1.status, 201); assert.equal(l2.status, 201); assert.notEqual(l1.body.id, l2.body.id);
  assert.equal(await history(), m + 2);
  pass('requests without a key keep the old behaviour');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
