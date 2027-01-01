// DeviceTests only: Jogar (stage 6.4) against the real API — a cancelled session stays in the history and takes no more
// answers or matches (SESS-CANCEL); an accepted player registers a forgotten match up to 48 hours after the end, dated
// within the session (SESS-ESQ01); campaign members invite friends (C01). Matches are registered as the app sends them.
//   node tools/device-tests/verify-sessions-campaigns.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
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

run({ label: 'sessions-campaigns', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'membro' }, { role: 'alheio' }],
  friends: [['autor', 'participante'], ['autor', 'membro']] }, async world => {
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
  const { gameSessionGuards } = host.load('src/features/games/sessions/types/GameSession.ts');
  const [A, P, M, X] = await Promise.all(['autor', 'participante', 'membro', 'alheio'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();
  const person = u => ({ id: u.id, username: u.name, isWinner: false });
  const inSession = (sessionId, matchDate, players = [A, P]) => mapMatchFormToRequest(registerLater({ ...emptyDraft(sessionId), game: { id: g.game.id, name: g.game.name }, matchDate, competitiveResult: 'Undefined', players: players.map(person) }));

  // 1. SESS-CANCEL: cancelled, not deleted; in «as minhas» for organizer and guest; no answers afterwards.
  const later = (await call(A, 'POST', '/session', { name: 'Sessão de teste · cancelada', scheduledStartDate: new Date(Date.now() + 2 * 24 * HOUR).toISOString(), playerIds: [P.id, M.id] })).data;
  assert.equal((await call(P, 'POST', `/session/${later.id}/invites/respond`, { accept: true })).status, 200);
  assert.equal((await call(P, 'POST', `/session/${later.id}/cancel`)).status, 403, 'only the organizer cancels');
  assert.ok([200, 204].includes((await call(A, 'POST', `/session/${later.id}/cancel`)).status));
  const cancelled = await call(M, 'GET', `/session/${later.id}`);
  assert.equal(cancelled.status, 200, 'still there'); assert.equal(cancelled.data.status, 'Cancelled'); assert.ok(cancelled.data.endDate, 'when it was cancelled');
  assert.equal(cancelled.data.players.length, 3, 'with its invitations');
  for (const u of [A, M]) assert.ok((await call(u, 'GET', '/session/mine')).data.some(s => s.id === later.id), 'in the history of ' + u.name);
  assert.ok((await call(M, 'POST', `/session/${later.id}/invites/respond`, { accept: true })).status >= 400, 'no answer after cancelling');
  assert.ok((await call(A, 'POST', '/matches', inSession(later.id, new Date()))).status >= 400, 'no match in a cancelled session');
  assert.equal(gameSessionGuards.acceptsMatches(cancelled.data), false);
  pass('a cancelled session stays with its invitations, «Cancelada», for organizer and guests; no answers or matches; only the organizer cancels');

  // 2. SESS-ESQ01: an ended session takes forgotten matches for 48 hours, dated within it, from accepted players.
  const start = new Date();
  const s = (await call(A, 'POST', '/session', { name: 'Sessão de teste · partida esquecida', scheduledStartDate: start.toISOString(), playerIds: [P.id, M.id] })).data;
  assert.equal((await call(P, 'POST', `/session/${s.id}/invites/respond`, { accept: true })).status, 200);
  let state;
  for (let i = 0; i < 20; i++) { state = (await call(A, 'GET', `/session/${s.id}`)).data; if (state.status === 'Active') break; await sleep(1500); }
  assert.equal(state.status, 'Active', 'the session started');
  assert.ok([200, 204].includes((await call(A, 'POST', `/session/${s.id}/close`)).status));
  const closed = (await call(P, 'GET', `/session/${s.id}`)).data;
  assert.equal(closed.status, 'Closed');
  assert.equal(Date.parse(closed.lateRegistrationUntil) - Date.parse(closed.endDate), 48 * HOUR, 'until 48 hours after the end');
  assert.equal(gameSessionGuards.acceptsMatches(closed), true);
  const within = new Date(Date.parse(closed.scheduledStartDate));
  const forgotten = await call(P, 'POST', '/matches', inSession(s.id, within));
  assert.equal(forgotten.status, 201, 'accepted player, dated within the session: ' + JSON.stringify(forgotten.data));
  const outside = await call(P, 'POST', '/matches', inSession(s.id, new Date(Date.now() - 6 * HOUR)));
  assert.equal(outside.status, 400, 'dated outside the session'); assert.match(outside.data.message, /data e a hora da sessão/);
  assert.ok((await call(M, 'POST', '/matches', inSession(s.id, within, [M, A]))).status >= 400, 'an invited player who did not accept cannot');
  assert.ok((await call(X, 'POST', '/matches', inSession(s.id, within, [X]))).status >= 400, 'an outsider cannot');
  const detail = (await call(A, 'GET', `/session/${s.id}`)).data;
  const late = detail.matches.find(m => m.id === forgotten.data.id);
  assert.ok(late && Date.parse(late.createdAt) > Date.parse(detail.endDate), 'it shows as registered after the end');

  const old = (await call(A, 'POST', '/session', { name: 'Sessão de teste · terminou há 49 h', scheduledStartDate: new Date().toISOString(), playerIds: [P.id] })).data;
  assert.equal((await call(P, 'POST', `/session/${old.id}/invites/respond`, { accept: true })).status, 200);
  for (let i = 0; i < 20; i++) { if ((await call(A, 'GET', `/session/${old.id}`)).data.status === 'Active') break; await sleep(1500); }
  assert.ok([200, 204].includes((await call(A, 'POST', `/session/${old.id}/close`)).status));
  const oldStart = new Date(Date.now() - 52 * HOUR), oldEnd = new Date(Date.now() - 49 * HOUR);
  await fetch(`${base}/device-test/disposable/sessions/${old.id}/schedule?scheduledStartDate=${encodeURIComponent(oldStart.toISOString())}&endDate=${encodeURIComponent(oldEnd.toISOString())}`, { method: 'POST' });
  const expired = (await call(P, 'GET', `/session/${old.id}`)).data;
  assert.equal(gameSessionGuards.acceptsMatches(expired), false);
  const tooLate = await call(P, 'POST', '/matches', inSession(old.id, new Date(oldStart.getTime() + HOUR)));
  assert.ok(tooLate.status >= 400, 'more than 48 hours after the end'); assert.match(tooLate.data.message, /48 horas/);
  pass('forgotten match: accepted players only, dated within the session, up to 48 hours after the end; later ones are marked; none afterwards');

  // 3. C01: members invite accepted friends; outsiders cannot; no duplicates.
  const campaign = (await call(A, 'POST', '/campaigns', { name: 'Campanha de teste · convites', gameId: g.game.id })).data;
  assert.ok(campaign?.id, 'campaign created');
  assert.ok([200, 204].includes((await call(A, 'POST', `/campaigns/${campaign.id}/members/invite`, { userId: P.id })).status));
  assert.ok((await call(A, 'POST', `/campaigns/${campaign.id}/members/invite`, { userId: P.id })).status >= 400, 'not twice');
  assert.ok((await call(A, 'POST', `/campaigns/${campaign.id}/members/invite`, { userId: X.id })).status >= 400, 'only friends');
  assert.ok((await call(X, 'POST', `/campaigns/${campaign.id}/members/invite`, { userId: A.id })).status >= 400, 'outsiders do not invite');
  const members = (await call(A, 'GET', `/campaigns/${campaign.id}`)).data.members;
  assert.ok(members.some(m => m.userId === P.id && m.status === 'Pending'), 'the invitation waits for an answer');
  pass('campaign members invite friends once; not strangers; outsiders cannot invite');

  // 4. C-LIST01: the lists say the real number of encounters (also zero).
  await call(P, 'POST', `/campaigns/${campaign.id}/members/respond`, true);
  for (const h of [30, 2]) assert.equal((await call(A, 'POST', '/matches', mapMatchFormToRequest({ ...registerLater({ ...emptyDraft(), game: { id: g.game.id, name: g.game.name }, matchDate: new Date(Date.now() - h * HOUR), competitiveResult: 'Undefined', players: [person(A), person(P)] }), campaignId: campaign.id, addToCampaign: true }))).status, 201);
  const empty = (await call(A, 'POST', '/campaigns', { name: 'Campanha de teste · vazia', gameId: g.game.id })).data;
  for (const route of ['/campaigns/mine', `/campaigns/game/${g.game.id}`]) {
    const list = (await call(A, 'GET', route)).data;
    assert.equal(list.find(c => c.id === campaign.id).matchCount, 2, route); assert.equal(list.find(c => c.id === empty.id).matchCount, 0, route);
  }
  assert.equal((await call(P, 'GET', '/campaigns/mine')).data.find(c => c.id === campaign.id).matchCount, 2, 'the same for a member');
  pass('the campaign lists (mine and by game) give the real number of encounters, zero included');

  // 5. A completed or abandoned campaign takes no new encounters, invitations or members; its history stays.
  await call(A, 'POST', `/campaigns/${campaign.id}/members/invite`, { userId: M.id });
  assert.ok([200, 204].includes((await call(A, 'POST', `/campaigns/${campaign.id}/complete`)).status));
  const closing = mapMatchFormToRequest({ ...registerLater({ ...emptyDraft(), game: { id: g.game.id, name: g.game.name }, matchDate: new Date(), competitiveResult: 'Undefined', players: [person(A), person(P)] }), campaignId: campaign.id, addToCampaign: true });
  const refused = await call(A, 'POST', '/matches', closing);
  assert.equal(refused.status, 409, 'no new encounter'); assert.match(refused.data.message, /concluída/);
  const loose = await call(A, 'POST', '/matches', { ...closing, campaignId: undefined, addToCampaign: false, clientRequestId: undefined });
  assert.equal(loose.status, 201, 'a match outside the campaign still saves');
  assert.equal((await call(A, 'POST', `/campaigns/${campaign.id}/matches`, { matchId: loose.data.id, sessionNumber: 3 })).status, 409, 'nor by the older two-request flow');
  assert.equal((await call(A, 'POST', `/campaigns/${campaign.id}/members/invite`, { userId: P.id })).status, 409, 'no invitations');
  assert.equal((await call(M, 'POST', `/campaigns/${campaign.id}/members/respond`, true)).status, 409, 'a pending invitation cannot be accepted');
  assert.ok([200, 204].includes((await call(M, 'POST', `/campaigns/${campaign.id}/members/respond`, false)).status), 'but can be declined');
  const kept = (await call(P, 'GET', `/campaigns/${campaign.id}`)).data;
  assert.equal(kept.status, 'Completed'); assert.equal(kept.matches.length, 2, 'the history stays readable');
  assert.ok([200, 204].includes((await call(A, 'PATCH', `/campaigns/${campaign.id}/matches/${kept.matches[0].matchId}`, { sessionTitle: 'Capítulo final' })).status), 'titles can still be corrected');
  assert.ok([200, 204].includes((await call(A, 'POST', `/campaigns/${empty.id}/abandon`)).status));
  assert.equal((await call(A, 'POST', `/campaigns/${empty.id}/members/invite`, { userId: P.id })).status, 409, 'nor in an abandoned one');
  pass('a completed or abandoned campaign takes no new encounters, invitations or members; history, titles and declining stay');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
