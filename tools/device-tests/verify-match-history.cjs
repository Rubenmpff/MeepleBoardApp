// DeviceTests only: the match history (stage 6.3) against the real API — each match's result as recorded (shared
// victory, tie, cooperative, solo, «não definido», older record), the rating still to give and the duration «por indicar»,
// filtered by game as the game page opens it. Matches are registered as the app sends them.
//   node tools/device-tests/verify-match-history.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people and games (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts; never
// prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'match-history', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'alheio' }], friends: [['autor', 'participante']] }, async world => {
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
  const { rangeQuery } = host.load('src/features/games/matches/screens/MatchHistoryScreen.tsx');
  const [A, P, X] = await Promise.all(['autor', 'participante', 'alheio'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();
  const person = (u, isWinner = false) => ({ id: u.id, username: u.name, isWinner });
  const draft = extra => ({ ...emptyDraft(), game: { id: g.game.id, name: g.game.name }, matchDate: new Date(Date.now() - 3600e3), competitiveResult: 'Win', ...extra });
  const full = d => mapMatchFormToRequest(draftToForm(d, { scoresEnabled: false, personalRating: 7, durationMethod: 'Unknown' }));

  const shared = await call(A, 'POST', '/matches', full(draft({ players: [person(A, true), person(P, true)], sharedVictoryAllowed: true })), 201);
  const tie = await call(A, 'POST', '/matches', full(draft({ players: [person(A, true), person(P, true)], competitiveResult: 'Draw' })), 201);
  const coop = await call(A, 'POST', '/matches', full(draft({ mode: 'cooperative', teamResult: 'loss', players: [person(A), person(P)] })), 201);
  const solo = await call(A, 'POST', '/matches', full(draft({ mode: 'solo', soloResult: 'player_win', players: [person(A)] })), 201);
  const later1 = await call(A, 'POST', '/matches', mapMatchFormToRequest(registerLater(draft({ players: [person(A), person(P)], competitiveResult: 'Undefined' }))), 201);
  await fetch(`${base}/device-test/disposable/legacy-match`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: g.game.name, players: [A.id, P.id], creator: A.id, rating: 5, tags: null }) });
  const other = await call(A, 'POST', '/matches', full(draft({ game: { id: g.other.id, name: g.other.name }, players: [person(A, true), person(P)] })), 201);

  // 1. Filtered by the game (as «Ver as N» opens it): only this game's matches, each as recorded.
  const page = await call(A, 'GET', `/statistics/me/matches?${new URLSearchParams({ ...rangeQuery('all', 'Europe/Lisbon'), gameId: g.game.id, metric: 'all', offset: '0', limit: '25' })}`, null, 200);
  assert.equal(page.total, 6, 'six matches of this game'); assert.ok(!page.items.some(m => m.id === other.id), 'not the other game');
  const by = id => page.items.find(m => m.id === id);
  assert.equal(by(shared.id).outcome, 'Win'); assert.equal(by(shared.id).sharedWin, true);
  assert.equal(by(tie.id).outcome, 'Draw'); assert.equal(by(tie.id).sharedWin, false);
  assert.equal(by(coop.id).gameMode, 'COOPERATIVE'); assert.equal(by(coop.id).outcome, 'Loss');
  assert.equal(by(solo.id).gameMode, 'SOLO'); assert.equal(by(solo.id).outcome, 'Win');
  assert.equal(by(later1.id).outcome, null); assert.equal(by(later1.id).resultSource, 'Explicit');
  assert.equal(page.items.filter(m => m.resultSource === 'Legacy').length, 1, 'the older record is said as such');
  pass('filtered by game; shared victory, tie, cooperative, solo, «não definido» and the older record each as recorded');

  // 2. What still waits: the rating left for later; a duration answer («Não sei» included) leaves nothing to indicate.
  assert.equal(by(later1.id).ratingPending, true); assert.equal(by(later1.id).durationPending, false);
  assert.equal(by(shared.id).ratingPending, false); assert.equal(by(shared.id).durationPending, false);
  const asP = await call(P, 'GET', `/statistics/me/matches?${new URLSearchParams({ ...rangeQuery('all', 'Europe/Lisbon'), gameId: g.game.id, metric: 'all', offset: '0', limit: '25' })}`, null, 200);
  assert.equal(asP.items.find(m => m.id === shared.id).ratingPending, true, 'participante has not rated it yet');
  pass('«por avaliar» comes from the API, per person; a duration answer leaves nothing «por indicar»');

  // 3. Privacy: only one's own matches.
  const asX = await call(X, 'GET', `/statistics/me/matches?${new URLSearchParams({ ...rangeQuery('all', 'Europe/Lisbon'), gameId: g.game.id, metric: 'all', offset: '0', limit: '25' })}`, null, 200);
  assert.equal(asX.total, 0);
  pass('an outsider sees none of these matches');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
