// DeviceTests only: FILT-MATCH01 against the real API — statistics by where the matches were played (origin: in a
// session, in a campaign, in neither). Summary, match list, Explorar, Companhia and Ano give the same counts, computed
// in SQL; a campaign match played in a session counts in both; an invalid origin is refused.
//   node tools/device-tests/verify-statistics-origin.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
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

run({ label: 'statistics-origin', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'alheio' }], friends: [['autor', 'participante']] }, async world => {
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
  const [A, P, X] = await Promise.all(['autor', 'participante', 'alheio'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();
  const person = u => ({ id: u.id, username: u.name, isWinner: false });
  const match = (extra = {}, sessionId) => mapMatchFormToRequest({ ...registerLater({ ...emptyDraft(sessionId), game: { id: g.game.id, name: g.game.name }, matchDate: new Date(Date.now() - HOUR), competitiveResult: 'Undefined', players: [person(A), person(P)] }), ...extra });
  const created = async (u, body, label) => { const r = await call(u, 'POST', '/matches', body); assert.equal(r.status, 201, label + ': ' + JSON.stringify(r.data).slice(0, 200)); return r.data; };

  // Two matches outside sessions and campaigns.
  for (const n of [1, 2]) await created(A, match(), 'free match ' + n);
  // One match in a session (started, both accepted).
  const s = (await call(A, 'POST', '/session', { name: 'Sessão de teste · origem', scheduledStartDate: new Date().toISOString(), playerIds: [P.id] })).data;
  assert.equal((await call(P, 'POST', `/session/${s.id}/invites/respond`, { accept: true })).status, 200);
  let state; for (let i = 0; i < 20; i++) { state = (await call(A, 'GET', `/session/${s.id}`)).data; if (state.status === 'Active') break; await sleep(1500); }
  assert.equal(state.status, 'Active', 'the session started');
  const sessionDate = new Date(Math.max(Date.parse(state.scheduledStartDate), Date.now() - HOUR));
  await created(A, mapMatchFormToRequest(registerLater({ ...emptyDraft(s.id), game: { id: g.game.id, name: g.game.name }, matchDate: sessionDate, competitiveResult: 'Undefined', players: [person(A), person(P)] })), 'session match');
  // One campaign match outside sessions.
  const campaign = (await call(A, 'POST', '/campaigns', { name: 'Campanha de teste · origem', gameId: g.game.id })).data;
  assert.ok([200, 204].includes((await call(A, 'POST', `/campaigns/${campaign.id}/members/invite`, { userId: P.id })).status));
  await call(P, 'POST', `/campaigns/${campaign.id}/members/respond`, true);
  await created(A, match({ campaignId: campaign.id, addToCampaign: true }), 'campaign match');
  // A campaign encounter played inside the session, when the API allows one match to be both.
  const both = await call(A, 'POST', '/matches', mapMatchFormToRequest({ ...registerLater({ ...emptyDraft(s.id), game: { id: g.game.id, name: g.game.name }, matchDate: sessionDate, competitiveResult: 'Undefined', players: [person(A), person(P)] }), campaignId: campaign.id, addToCampaign: true }));
  const inBoth = both.status === 201 ? 1 : 0;
  console.log(inBoth ? 'NOTE a campaign encounter can be registered inside a session: it counts in both' : `NOTE the API refused a campaign encounter inside a session (HTTP ${both.status}); none is in both`);

  const expected = { all: 4 + inBoth, session: 1 + inBoth, campaign: 1 + inBoth, free: 2 };
  const day = d => new Date(d).toISOString().slice(0, 10);
  const query = { start: day(Date.now() - 2 * 24 * HOUR), endExclusive: day(Date.now() + 2 * 24 * HOUR), timeZone: 'UTC', gameId: g.game.id };
  const qs = (q, extra = {}) => new URLSearchParams(Object.entries({ ...q, ...extra }).filter(([, v]) => v !== undefined)).toString();
  const year = new Date().getUTCFullYear();
  for (const [origin, count] of Object.entries(expected)) {
    const o = origin === 'all' ? undefined : origin;
    for (const u of [A, P]) {
      const summary = await call(u, 'GET', '/statistics/me?' + qs(query, { origin: o }));
      assert.equal(summary.status, 200); assert.equal(summary.data.matches, count, `${u.name} summary ${origin}`);
      const page = (await call(u, 'GET', '/statistics/me/matches?' + qs(query, { origin: o, metric: 'all', offset: 0, limit: 50 }))).data;
      assert.equal(page.total, count, `${u.name} match list ${origin}`); assert.equal(page.items.length, count);
      const explore = (await call(u, 'GET', '/statistics/me/explore?' + qs(query, { origin: o }))).data;
      assert.equal(explore.games.reduce((n, x) => n + x.matches, 0), count, `${u.name} Explorar ${origin}`);
    }
    const company = (await call(A, 'GET', '/statistics/me/company?' + qs(query, { origin: o, friendId: P.id }))).data;
    assert.equal(company.matches, count, `Companhia ${origin}`);
    assert.equal(company.companions.find(c => c.friendId === P.id)?.matches ?? 0, count, `Com quem jogaste ${origin}`);
    if (new Date(Date.now() - 2 * 24 * HOUR).getUTCFullYear() === year && new Date(Date.now() + 2 * 24 * HOUR).getUTCFullYear() === year) {
      const report = (await call(A, 'GET', `/statistics/me/year?${qs({ year, timeZone: 'UTC', gameId: g.game.id, origin: o })}`)).data;
      assert.equal(report.summary.matches, count, `Ano ${origin}`);
    }
  }
  pass(`summary, match list, Explorar, Companhia and Ano agree by origin for both players (all ${expected.all}, sessions ${expected.session}, campaigns ${expected.campaign}, neither ${expected.free})`);

  assert.equal((await call(X, 'GET', '/statistics/me?' + qs(query, { origin: 'session' }))).data.matches, 0, 'someone else sees only their own');
  assert.equal((await call(X, 'GET', '/statistics/me/company?' + qs(query, { origin: 'session', friendId: A.id }))).status, 403, 'not friends');
  pass('another person sees none of these matches and cannot compare without friendship');

  for (const route of ['', '/matches', '/explore', '/company']) assert.equal((await call(A, 'GET', `/statistics/me${route}?` + qs(query, { origin: 'tournament', metric: 'all' }))).status, 400, 'invalid origin ' + route);
  assert.equal((await call(A, 'GET', `/statistics/me/year?${qs({ year, timeZone: 'UTC', origin: 'tournament' })}`)).status, 400, 'invalid origin in Ano');
  pass('an unknown origin is refused by every statistics route');
});
