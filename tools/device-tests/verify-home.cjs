// DeviceTests only: Início (stage 6.8) against the real API — the data behind each part, from the endpoints the
// screen uses: invitations to answer (answered in place), the matches still to rate, «Recente» as the history shows
// it (only two requested, the total said), and the year. Matches are registered as the app sends them.
//   node tools/device-tests/verify-home.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people and games (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts;
// never prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'home', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'membro' }], friends: [['autor', 'participante']] }, async world => {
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
  const { rangeQuery } = host.load('src/features/games/matches/screens/MatchHistoryScreen.tsx');
  const [A, P, M] = await Promise.all(['autor', 'participante', 'membro'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();
  const person = (u, w = false) => ({ id: u.id, username: u.name, isWinner: w });

  // Someone new: nothing to show and nothing waiting.
  const fresh = (await call(M, 'GET', `/statistics/me/matches?${new URLSearchParams({ ...rangeQuery('all', 'Europe/Lisbon'), metric: 'all', offset: '0', limit: '2' })}`)).data;
  assert.equal(fresh.total, 0); assert.deepEqual((await call(M, 'GET', '/session/mine')).data ?? [], []);
  assert.deepEqual((await call(M, 'GET', '/matches/pending-journal')).data ?? [], [], 'an empty answer (204) is read as none, as the app does');
  pass('someone new: no matches, sessions or ratings waiting (Início shows «Começa aqui»)');

  // Two invitations: the screen puts the nearest deadline first and answers it in place.
  const day = d => new Date(Date.now() + d * 86400e3).toISOString();
  const far = (await call(P, 'POST', '/session', { name: 'Convite distante', scheduledStartDate: day(9), responseDeadline: day(8), playerIds: [A.id] })).data;
  const near = (await call(P, 'POST', '/session', { name: 'Convite próximo', scheduledStartDate: day(3), responseDeadline: day(2), playerIds: [A.id] })).data;
  const mine = (await call(A, 'GET', '/session/mine')).data;
  const waiting = mine.filter(s => s.players.some(p => p.userId === A.id && (p.status === 0 || p.status === 'Pending')));
  assert.deepEqual(waiting.map(s => s.id).sort(), [far.id, near.id].sort(), 'both invitations wait');
  assert.ok(Date.parse(waiting.find(s => s.id === near.id).effectiveDeadline) < Date.parse(waiting.find(s => s.id === far.id).effectiveDeadline), 'the nearer deadline is known');
  assert.equal((await call(A, 'POST', `/session/${near.id}/invites/respond`, { accept: true })).status, 200, '«Vou» from Início');
  const after = (await call(A, 'GET', `/session/${near.id}`)).data;
  assert.ok(after.players.some(p => p.userId === A.id && (p.status === 1 || p.status === 'Accepted')), 'now coming');
  pass('invitations to answer carry their deadlines; answering in place works');

  // Matches: three registered quickly (to rate); «Recente» asks for two and is told the total.
  for (const h of [50, 26, 2]) assert.equal((await call(A, 'POST', '/matches', mapMatchFormToRequest(registerLater({ ...emptyDraft(), game: { id: g.game.id, name: g.game.name },
    matchDate: new Date(Date.now() - h * 3600e3), competitiveResult: 'Win', players: [person(A, true), person(P)] })))).status, 201);
  const recent = (await call(A, 'GET', `/statistics/me/matches?${new URLSearchParams({ ...rangeQuery('all', 'Europe/Lisbon'), metric: 'all', offset: '0', limit: '2' })}`)).data;
  assert.equal(recent.items.length, 2, 'only two'); assert.equal(recent.total, 3, 'the total for «Histórico (3)»');
  assert.ok(Date.parse(recent.items[0].matchDate) > Date.parse(recent.items[1].matchDate), 'newest first');
  assert.ok(recent.items.every(m => m.ratingPending), 'each says it still waits for a rating');
  assert.equal((await call(A, 'GET', '/matches/pending-journal')).data.length, 3, '«3 partidas por avaliar»');
  pass('«Recente» returns two with the total, newest first, as the history shows them; ratings waiting are counted');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
