// DeviceTests only: registering with «Avaliar depois» in the 3-step registration (which replaced the quick registration
// of stage 5.2 on 2026-12-25) against the real API. The requests are built by the app's
// own code (utils/matchDraft + mapMatchFormToRequest), then sent as the app sends them.
//   node tools/device-tests/verify-quick-registration.cjs          (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people and games (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts; never
// prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'quick-registration', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'membro' }], friends: [['autor', 'participante'], ['autor', 'membro']] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const call = async (u, method, route, body, expected) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    if (expected) assert.equal(r.status, expected, `${method} ${route} → ${r.status} ${await r.clone().text()}`);
    return r.status === 204 ? null : r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
  };
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const { draftToForm, draftProblem } = host.load('src/features/games/matches/utils/matchDraft.ts');
  // As the 3-step registration sends «Avaliar depois» with «Não sei» for the duration (the quick registration is gone).
  const registerLater = d => draftToForm(d, { scoresEnabled: false, ratingDeferred: true, durationMethod: 'Unknown' });
  const { mapMatchFormToRequest } = host.load('src/features/games/matches/utils/mapMatchFormToRequest.ts');
  const [A, P, M] = await Promise.all(['autor', 'participante', 'membro'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();
  const game = { id: g.game.id, name: g.game.name };
  const person = (u, isWinner = false) => ({ id: u.id, username: u.name, isWinner });
  const draft = extra => ({ game, mode: 'multiplayer', competitiveResult: 'Win', soloResult: 'none', teamResult: null, sharedVictoryAllowed: false,
    matchDate: new Date(Date.now() - 3600e3), players: [person(A, true), person(P)], ...extra });
  const save = async d => { assert.equal(draftProblem(d), null); return call(A, 'POST', '/matches', mapMatchFormToRequest(registerLater(d)), 201); };
  const detail = id => call(A, 'GET', `/matches/${id}`, null, 200);
  const pending = async () => ((await call(A, 'GET', '/matches/pending-journal')) || []).map(m => m.id);

  // 1. Competitive: winner chosen, rating later, duration «Não sei», no scores.
  const c = await detail((await save(draft())).id);
  assert.equal(c.gameMode, 'COMPETITIVE'); assert.equal(c.result, 'Win'); assert.deepEqual(c.winnerIds, [A.id]);
  assert.equal(c.players.find(p => p.userId === P.id).outcome, 'Loss');
  assert.equal(c.ratingDeferred, true); assert.equal(c.personalRating, null);
  assert.equal(c.durationMethod, 'Unknown'); assert.equal(c.durationInMinutes, null);
  assert.ok(c.players.every(p => p.score == null)); assert.deepEqual(c.expansions, []);
  assert.ok((await pending()).includes(c.id));
  pass('competitive registration with «Avaliar depois»: winner, rating in the pending ratings, duration «Não sei», no scores');

  // 2. Tie for first, «Não definido», cooperative and solo.
  const tie = await detail((await save(draft({ competitiveResult: 'Draw', players: [person(A, true), person(P, true), person(M)] }))).id);
  assert.equal(tie.result, 'Draw'); assert.equal(tie.players.find(p => p.userId === M.id).outcome, 'Loss');
  const open = await detail((await save(draft({ competitiveResult: 'Undefined', players: [person(A), person(P)] }))).id);
  assert.equal(open.result, 'Undefined');
  const team = await detail((await save(draft({ mode: 'cooperative', teamResult: 'win', players: [person(A), person(P), person(M)] }))).id);
  assert.equal(team.gameMode, 'COOPERATIVE'); assert.ok(team.players.every(p => p.outcome === 'Win')); assert.equal(team.winnerId, null);
  const solo = await detail((await save(draft({ mode: 'solo', soloResult: 'game_win', players: [person(A)] }))).id);
  assert.equal(solo.gameMode, 'SOLO'); assert.equal(solo.isSoloGame, true); assert.equal(solo.players.length, 1); assert.equal(solo.result, 'Loss');
  pass('tie for first, «Não definido», cooperative (applies to everyone) and solo are stored as chosen');

  // 3. The same draft continued in the full registration: scores, duration and rating now; nothing lost.
  const fuller = draftToForm(draft(), { scoresEnabled: true, personalRating: 7.5, durationInMinutes: 45, durationMethod: 'Measured',
    players: [{ userId: A.id, score: 12, isWinner: true, outcome: 'Win' }, { userId: P.id, score: -3, isWinner: false, outcome: 'Loss' }] });
  const f = await detail((await call(A, 'POST', '/matches', mapMatchFormToRequest(fuller), 201)).id);
  assert.equal(f.personalRating, 7.5); assert.equal(f.ratingDeferred, false); assert.equal(f.durationMethod, 'Measured'); assert.equal(f.durationInMinutes, 45);
  assert.deepEqual(f.winnerIds, [A.id]); assert.equal(f.players.find(p => p.userId === P.id).score, -3);
  pass('the draft continued in the full registration keeps the game, players and result and adds scores, duration and rating');

  // 3b. Full registration (5.3) with «Avaliar depois», a shared victory, scores and «Não sei» for the duration.
  const sharedDraft = draft({ sharedVictoryAllowed: true, players: [person(A, true), person(P, true), person(M)] });
  assert.equal(draftProblem(sharedDraft), null);
  const later = draftToForm(sharedDraft, { scoresEnabled: true, ratingDeferred: true, durationMethod: 'Unknown', notes: 'Registo completo',
    players: [{ userId: A.id, score: 0, isWinner: true, outcome: 'Win' }, { userId: P.id, score: 0, isWinner: true, outcome: 'Win' }, { userId: M.id, score: -2, isWinner: false, outcome: 'Loss' }] });
  const s = await detail((await call(A, 'POST', '/matches', mapMatchFormToRequest(later), 201)).id);
  assert.equal(s.result, 'Win'); assert.deepEqual([...s.winnerIds].sort(), [A.id, P.id].sort()); assert.equal(s.winnerId, null);
  assert.equal(s.ratingDeferred, true); assert.equal(s.personalRating, null); assert.equal(s.durationMethod, 'Unknown'); assert.equal(s.durationInMinutes, null);
  assert.equal(s.players.find(p => p.userId === M.id).score, -2); assert.ok((await pending()).includes(s.id));
  pass('full registration: shared victory (distinct from a draw), «Avaliar depois», «Não sei» and scores are stored as chosen');

  // 4. Later, on the match: the duration is filled in and the rating given once; nothing left in «Por fazer».
  await call(A, 'PATCH', `/matches/${c.id}/duration`, { durationInMinutes: 50, durationMethod: 'Estimated' }, 204);
  await call(A, 'PUT', `/campaigns/matches/${c.id}/journal`, { personalRating: 0 }, 200);
  const done = await detail(c.id);
  assert.equal(done.durationMethod, 'Estimated'); assert.equal(done.personalRating, 0); assert.equal(done.ratingDeferred, false);
  assert.ok(!(await pending()).includes(c.id));
  pass('later the duration is added on the match and the rating given once (zero counts); it leaves the pending ratings');

  // 5. The other player sees the match and is asked for their own rating as before.
  const theirs = await call(P, 'GET', `/matches/${c.id}`, null, 200);
  assert.equal(theirs.ratingDeferred, false); assert.equal(theirs.personalRating, null);
  pass('the other players read the match and rate it as before');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
