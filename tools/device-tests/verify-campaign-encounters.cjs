// DeviceTests only: campaign encounters through the match registration (stage 5.5, P2) against the real API and SQL.
// Requests are built by the app's own code (utils/matchDraft + mapMatchFormToRequest): one atomic request, the
// campaign's game only, members only, «Título do encontro», duplicate protection, permissions and older clients.
//   node tools/device-tests/verify-campaign-encounters.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people, games and campaign (the API's disposable.cjs); everything is removed at the end. Never the iPhone
// accounts; never prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'campaign-encounters', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'membro' }, { role: 'alheio' }],
  friends: [['autor', 'participante'], ['autor', 'membro'], ['autor', 'alheio']] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const send = async (u, method, route, body) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: body == null ? undefined : JSON.stringify(body) });
    const text = await r.text();
    let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    return { status: r.status, body: json, replayed: r.headers.get('idempotent-replayed') === 'true' };
  };
  const call = async (u, method, route, body, expected) => {
    const r = await send(u, method, route, body);
    if (expected) assert.equal(r.status, expected, `${method} ${route} → ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const postAndLoseResponse = (u, body) => new Promise(resolve => {
    const data = JSON.stringify(body);
    const req = http.request(base + '/MeepleBoard/matches', { method: 'POST', headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } },
      res => { res.destroy(); resolve(); });
    req.on('error', () => resolve()); req.end(data);
  });
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const { emptyDraft, draftToForm } = host.load('src/features/games/matches/utils/matchDraft.ts');
  const { mapMatchFormToRequest } = host.load('src/features/games/matches/utils/mapMatchFormToRequest.ts');
  const [A, P, M, X] = await Promise.all(['autor', 'participante', 'membro', 'alheio'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();

  // The campaign: autor manages; participante and membro accepted; alheio is autor's friend but not a member.
  const created = await call(A, 'POST', '/campaigns', { name: 'Campanha de verificação', gameId: g.game.id }, 201);
  const campaignId = created.id;
  for (const u of [P, M]) {
    await call(A, 'POST', `/campaigns/${campaignId}/members/invite`, { userId: u.id }, 204);
    await call(u, 'POST', `/campaigns/${campaignId}/members/respond`, true, 204);
  }
  const campaign = () => call(A, 'GET', `/campaigns/${campaignId}`, null, 200);
  const encounters = async () => (await campaign()).matches;
  const history = async () => ((await call(P, 'GET', `/matches/history/game/${g.game.id}`)) || []).length; // participante plays in every match here

  // The app's request for an encounter, as RegisterMatchForm sends it.
  const encounter = (players, extra = {}, title = 'Cenário 1') => {
    const draft = { ...emptyDraft(), game: { id: g.game.id, name: g.game.name }, competitiveResult: 'Undefined', matchDate: new Date(Date.now() - 3600e3),
      players: players.map(u => ({ id: u.id, username: u.name, isWinner: false })), ...extra };
    return mapMatchFormToRequest(draftToForm(draft, { scoresEnabled: false, personalRating: 7, durationMethod: 'Unknown', campaignId, addToCampaign: true, campaignSessionTitle: title }));
  };

  // 1. One request: the match and the encounter (with its title) together; registered by a member who does not manage it.
  const before = await history();
  const first = await call(P, 'POST', '/matches', encounter([P, M], {}, '  Cenário 1 — A Cripta  '), 201);
  const listed = (await encounters()).find(e => e.matchId === first.id);
  assert.ok(listed, 'the encounter is in the campaign'); assert.equal(listed.sessionTitle, 'Cenário 1 — A Cripta');
  assert.equal(await history(), before + 1);
  pass('one request stores the match and the encounter with its title');

  // 2. Lost response after the save, then a retry; simultaneous saves: one match, one encounter.
  const body2 = encounter([A, P], {}, 'Cenário 2');
  const n = (await encounters()).length;
  await postAndLoseResponse(A, body2);
  await new Promise(r => setTimeout(r, 800));
  const retry = await send(A, 'POST', '/matches', body2);
  assert.equal(retry.status, 201); assert.equal(retry.replayed, true);
  const racing = await Promise.all([1, 2, 3].map(() => send(A, 'POST', '/matches', body2)));
  assert.ok(racing.every(r => r.status === 201 && r.body.id === retry.body.id));
  assert.equal((await encounters()).length, n + 1, 'a single encounter');
  const changed = await send(A, 'POST', '/matches', { ...body2, campaignSessionTitle: 'Outro título' });
  assert.equal(changed.status, 409); assert.equal(changed.body.code, 'requestKeyReused');
  pass('a retry after a lost response, and simultaneous saves, give one match and one encounter; other data with the key is refused');

  // 3. Refused requests store nothing: a non-member player, another game, a non-member registering, a session.
  const count = async () => [(await encounters()).length, await history()];
  const was = await count();
  assert.equal((await send(A, 'POST', '/matches', encounter([A, X]))).status, 409, 'a friend who is not a member cannot play');
  const otherGame = { ...encounter([A, P]), gameId: g.other.id, gameName: g.other.name };
  assert.equal((await send(A, 'POST', '/matches', otherGame)).status, 400, 'only the campaign game');
  assert.equal((await send(X, 'POST', '/matches', encounter([X, A]))).status, 403, 'only members register encounters');
  assert.equal((await send(X, 'POST', '/matches', encounter([X], { mode: 'solo', soloResult: 'none' }))).status, 403, 'not even a solo encounter');
  assert.equal((await send(A, 'POST', '/matches', { ...encounter([A, P]), campaignSessionTitle: 'x'.repeat(201) })).status, 400, 'title too long');
  assert.deepEqual(await count(), was, 'nothing was stored by any refused request');
  pass('refused requests (non-member player or registrant, other game, invalid title) leave nothing behind');

  // 4. Permissions: title by the manager or the match creator; removal by the manager or a player; nobody else.
  const t1 = `/campaigns/${campaignId}/matches/${first.id}`;
  await call(M, 'PATCH', t1, { sessionTitle: 'Tentativa' }, 403); // member who played, but neither manager nor creator
  await call(X, 'PATCH', t1, { sessionTitle: 'Tentativa' }, 403);
  await call(P, 'PATCH', t1, { sessionTitle: 'Cripta (corrigido)' }, 204);
  await call(A, 'PATCH', t1, { sessionTitle: '' }, 204);
  assert.equal((await encounters()).find(e => e.matchId === first.id).sessionTitle, null);
  const asP = (await call(P, 'GET', `/campaigns/${campaignId}`, null, 200)).matches;
  assert.equal(asP.find(e => e.matchId === first.id).canEdit, true); assert.equal(asP.find(e => e.matchId === retry.body.id).canEdit, false);
  const asM = (await call(M, 'GET', `/campaigns/${campaignId}`, null, 200)).matches;
  assert.equal(asM.find(e => e.matchId === retry.body.id).canRemove, false, 'membro did not play the second one');
  await call(M, 'DELETE', `/campaigns/${campaignId}/matches/${retry.body.id}`, null, 403);
  await call(X, 'DELETE', `/campaigns/${campaignId}/matches/${first.id}`, null, 403);
  await call(M, 'DELETE', `/campaigns/${campaignId}/matches/${first.id}`, null, 204); // a player takes it out
  await call(A, 'DELETE', `/campaigns/${campaignId}/matches/${retry.body.id}`, null, 204); // the manager takes any out
  assert.equal((await encounters()).length, 0);
  await call(P, 'GET', `/matches/${first.id}`, null, 200); // the match stays, with its diary
  await call(M, 'DELETE', `/matches/${first.id}`, null, 403); // only its creator deletes the match
  pass('title by the manager or creator, removal by the manager or a player, deletion of the match by its creator; others get 403');

  // 5. Older clients: CampaignId only validates the players; the encounter is added in a second request, as before.
  const old = { ...encounter([A, P]) }; delete old.addToCampaign; delete old.campaignSessionTitle; delete old.clientRequestId;
  const legacy = await call(A, 'POST', '/matches', old, 201);
  assert.equal((await encounters()).some(e => e.matchId === legacy.id), false, 'not added without AddToCampaign');
  await call(A, 'POST', `/campaigns/${campaignId}/matches`, { matchId: legacy.id, sessionTitle: 'Pelo caminho antigo' }, 204);
  assert.equal((await encounters()).find(e => e.matchId === legacy.id).sessionTitle, 'Pelo caminho antigo');
  assert.equal((await send(A, 'POST', '/matches', { ...old, playerIds: [A.id, X.id], playerScores: undefined })).status, 409, 'older clients still get the members rule');
  const soloOld = { ...encounter([X], { mode: 'solo', soloResult: 'none' }) }; delete soloOld.addToCampaign; delete soloOld.campaignSessionTitle; delete soloOld.clientRequestId;
  assert.equal((await send(X, 'POST', '/matches', soloOld)).status, 403, 'a non-member cannot register for the campaign, not even alone');
  const otherGameMatch = await call(A, 'POST', '/matches', { ...old, gameId: g.other.id, gameName: g.other.name }, 201);
  const wrong = await send(A, 'POST', `/campaigns/${campaignId}/matches`, { matchId: otherGameMatch.id });
  assert.equal(wrong.status, 400, 'a match of another game is not added to the campaign');
  assert.equal((await encounters()).some(e => e.matchId === otherGameMatch.id), false);
  pass('older clients keep working: two requests; members, the registrant (also solo) and the campaign game are enforced');
}).catch(error => { console.error('FAIL ' + error.message + ' ' + JSON.stringify({ a: error.actual, e: error.expected }) + (error.stack || '').split('\n').find(l => l.includes('verify-campaign'))); process.exitCode = 1; });
