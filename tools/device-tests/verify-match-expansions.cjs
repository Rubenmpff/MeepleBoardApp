// DeviceTests only: expansions in the app (stage 5.4) against the real API. Requests are built by the app's own code
// (utils/matchDraft + mapMatchFormToRequest). Only compatible expansions offered; stored with the match; read by every
// player, in the diary data and on the share card; corrected only by the creator.
//   node tools/device-tests/verify-match-expansions.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people and games (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts; never
// prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'match-expansions', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'alheio' }], friends: [['autor', 'participante']] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const call = async (u, method, route, body, expected) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    if (expected) assert.equal(r.status, expected, `${method} ${route} → ${r.status} ${await r.clone().text()}`);
    return r.status === 204 ? null : r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
  };
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const { emptyDraft, draftToForm } = host.load('src/features/games/matches/utils/matchDraft.ts');
  // As the 3-step registration sends «Avaliar depois» with «Não sei» for the duration (the quick registration is gone).
  const registerLater = d => draftToForm(d, { scoresEnabled: false, ratingDeferred: true, durationMethod: 'Unknown' });
  const { mapMatchFormToRequest } = host.load('src/features/games/matches/utils/mapMatchFormToRequest.ts');
  const { toExpansionOptions } = host.load('src/features/games/matches/components/ExpansionChips.tsx');
  const [A, P, X] = await Promise.all(['autor', 'participante', 'alheio'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();

  // 1. Only compatible expansions are offered (the game's own; never another game's nor a base game).
  const options = toExpansionOptions(await call(A, 'GET', `/game/${g.game.id}/expansions`, null, 200));
  assert.deepEqual(options.map(o => o.id).sort(), [g.first, g.second].sort());
  assert.ok(!options.some(o => o.id === g.foreign || o.id === g.other.id));
  assert.ok(options[0].name.localeCompare(options[1].name) < 0, 'in name order');
  pass('only the expansions of the chosen game are offered, in name order');

  // 2. Chosen in the quick registration and continued in the full one: the same ids reach the API and are stored.
  const draft = { ...emptyDraft(), game: { id: g.game.id, name: g.game.name }, competitiveResult: 'Undefined', matchDate: new Date(Date.now() - 3600e3),
    players: [{ id: A.id, username: A.name, isWinner: false }, { id: P.id, username: P.name, isWinner: false }], expansions: options.slice(0, 1) };
  const quick = await call(A, 'POST', '/matches', mapMatchFormToRequest(registerLater(draft)), 201);
  assert.deepEqual(quick.expansions.map(e => e.id), [options[0].id]);
  const full = await call(A, 'POST', '/matches', mapMatchFormToRequest(draftToForm({ ...draft, requestId: emptyDraft().requestId, expansions: options },
    { scoresEnabled: false, personalRating: 6, durationMethod: 'Unknown' })), 201);
  assert.deepEqual(full.expansions.map(e => e.id).sort(), options.map(o => o.id).sort());
  pass('expansions chosen in the quick and the full registration are stored with the match');

  // 3. Every player reads them (detail, history, diary data); outsiders cannot.
  for (const u of [A, P]) assert.equal((await call(u, 'GET', `/matches/${full.id}`, null, 200)).expansions.length, 2);
  const history = await call(P, 'GET', `/matches/history/game/${g.game.id}`, null, 200);
  assert.equal(history.find(m => m.id === full.id).expansions.length, 2);
  await call(X, 'GET', `/matches/${full.id}`, null, 403);
  pass('every player reads the expansions on the match and in their history; others cannot see the match');

  // 4. The share card names them, in name order, without images.
  const card = await call(P, 'GET', `/matches/${full.id}/share-card`, null, 200);
  assert.deepEqual(card.expansions, options.map(o => o.name));
  assert.ok(!JSON.stringify(card).includes('imageUrl'));
  pass('the share card lists the expansion names, in name order');

  // 5. Corrected on the match by the creator only, as the app sends it; a foreign expansion is refused.
  await call(P, 'PATCH', `/matches/${quick.id}/expansions`, { expansionIds: [options[1].id] }, 403);
  await call(A, 'PATCH', `/matches/${quick.id}/expansions`, { expansionIds: [g.foreign] }, 400);
  await call(A, 'PATCH', `/matches/${quick.id}/expansions`, { expansionIds: options.map(o => o.id) }, 204);
  assert.equal((await call(P, 'GET', `/matches/${quick.id}`, null, 200)).expansions.length, 2);
  await call(A, 'PATCH', `/matches/${quick.id}/expansions`, { expansionIds: [] }, 204);
  assert.equal((await call(A, 'GET', `/matches/${quick.id}`, null, 200)).expansions.length, 0);
  pass('only the creator corrects them (and only with compatible ones); every player sees the correction');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
