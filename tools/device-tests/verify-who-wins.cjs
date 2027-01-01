// DeviceTests only: «Quem ganha» (stage 6.2, C8) computed by the real API. Matches are registered as the app sends
// them (utils/matchDraft + mapMatchFormToRequest): individual win, shared victory, tie for first, «não definido»,
// cooperative and solo, plus an older record. Each person sees only their own matches of the game.
//   node tools/device-tests/verify-who-wins.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people and games (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts;
// never prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'who-wins', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'membro' }, { role: 'alheio' }], friends: [['autor', 'participante'], ['autor', 'membro']] }, async world => {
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
  const [A, P, M, X] = await Promise.all(['autor', 'participante', 'membro', 'alheio'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();
  const person = (u, isWinner = false) => ({ id: u.id, username: u.name, isWinner });
  const save = extra => call(A, 'POST', '/matches', mapMatchFormToRequest(registerLater({ ...emptyDraft(), game: { id: g.game.id, name: g.game.name },
    matchDate: new Date(Date.now() - 3600e3), competitiveResult: 'Win', ...extra })), 201);

  await save({ players: [person(A, true), person(P)] });                                                   // A wins
  await save({ players: [person(A, true), person(P, true), person(M)], sharedVictoryAllowed: true });      // shared: A and P
  await save({ players: [person(A, true), person(P, true)], competitiveResult: 'Draw' });                  // tie for first
  await save({ players: [person(A), person(M, true)] });                                                   // M wins (P absent)
  await save({ players: [person(A), person(P)], competitiveResult: 'Undefined' });
  await save({ mode: 'cooperative', teamResult: 'win', players: [person(A), person(P)] });
  await save({ mode: 'solo', soloResult: 'game_win', players: [person(A)] });
  await fetch(`${base}/device-test/disposable/legacy-match`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: g.game.name, players: [A.id, P.id], creator: A.id, rating: null, tags: null }) });

  // 1. The rules, over autor's matches.
  const a = await call(A, 'GET', `/matches/who-wins/game/${g.game.id}`, null, 200);
  assert.equal(a.matches, 8); assert.equal(a.competitive, 4); assert.equal(a.decided, 3); assert.equal(a.draws, 1); assert.equal(a.shared, 1);
  assert.equal(a.undefined, 1); assert.equal(a.legacy, 1); assert.equal(a.cooperative, 1); assert.equal(a.cooperativeWins, 1); assert.equal(a.solo, 1); assert.equal(a.soloWins, 0);
  const wins = Object.fromEntries(a.players.map(p => [p.userId, [p.wins, p.matches]]));
  assert.deepEqual(wins[A.id], [2, 4], 'autor: the individual win and the shared one; the tie is no win');
  assert.deepEqual(wins[P.id], [1, 3], 'participante: the shared victory');
  assert.deepEqual(wins[M.id], [1, 2], 'membro: one win in two');
  assert.equal(a.players[0].userId, A.id, 'most wins first');
  pass('explicit results only: shared victory counts for each winner, a tie for nobody; «não definido» and older records apart; cooperative and solo separate');

  // 2. Privacy: each person sees only the matches they played.
  const p = await call(P, 'GET', `/matches/who-wins/game/${g.game.id}`, null, 200);
  assert.equal(p.competitive, 3, 'participante did not play the match membro won'); assert.equal(p.solo, 0, 'nor autor\'s solo match');
  assert.ok(!p.players.some(x => x.userId === M.id && x.matches > 1), 'membro appears only through the match they played together');
  const x = await call(X, 'GET', `/matches/who-wins/game/${g.game.id}`, null, 200);
  assert.equal(x.matches, 0); assert.deepEqual(x.players, [], 'an outsider learns nothing');
  const res = await fetch(`${base}/MeepleBoard/matches/who-wins/game/${g.game.id}`);
  assert.equal(res.status, 401, 'signed-in only');
  pass('each person sees only their own matches of the game; outsiders get nothing; signed-in only');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
