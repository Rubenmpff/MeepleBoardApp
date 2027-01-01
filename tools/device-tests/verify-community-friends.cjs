// DeviceTests only: Comunidade e amigos (stage 6.6) against the real API — friend requests and session invitations
// notify by kind and respect each person's choices (NOT01); collection privacy, online only between friends, blocking;
// «O que podemos jogar» built from both libraries and the shared matches; a match registered with a friend.
//   node tools/device-tests/verify-community-friends.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people and games (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts;
// never prints credentials or tokens (push tokens here are fake and per run).
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'community', people: [{ role: 'autor' }, { role: 'participante' }, { role: 'membro' }, { role: 'alheio' }], friends: [['autor', 'participante']] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const call = async (u, method, route, body) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; }
    return { status: r.status, data };
  };
  const ok = (r, what) => assert.ok(r.status >= 200 && r.status < 300, `${what} → ${r.status} ${JSON.stringify(r.data)}`);
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const { emptyDraft, startingPlayers, draftToForm } = host.load('src/features/games/matches/utils/matchDraft.ts');
  // As the 3-step registration sends «Avaliar depois» with «Não sei» for the duration (the quick registration is gone).
  const registerLater = d => draftToForm(d, { scoresEnabled: false, ratingDeferred: true, durationMethod: 'Unknown' });
  const { mapMatchFormToRequest } = host.load('src/features/games/matches/utils/mapMatchFormToRequest.ts');
  const [A, P, M, X] = await Promise.all(['autor', 'participante', 'membro', 'alheio'].map(r => world.login(r)));
  const tokens = Object.fromEntries([A, P, M, X].map(u => [u.name, `ExponentPushToken[dt-${world.stamp}-${u.name}]`]));
  for (const u of [A, P, M, X]) ok(await call(u, 'POST', '/users/push-token', { expoPushToken: tokens[u.name] }), 'push token ' + u.name);
  const sent = async u => (await (await fetch(`${base}/device-test/disposable/notifications?tokens=${encodeURIComponent(tokens[u.name])}`)).json()).map(n => n.type);
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();

  // 1. NOT01: friend requests notify the person asked and, once accepted, whoever asked; a kind turned off stays silent.
  ok(await call(M, 'POST', `/friendships/request/${A.id}`), 'membro asks autor');
  assert.deepEqual(await sent(A), ['friend_request'], 'autor is told of the request');
  const incoming = (await call(A, 'GET', '/friendships/requests/incoming')).data;
  ok(await call(A, 'POST', `/friendships/accept/${incoming.find(r => r.fromUserId === M.id).requestId}`), 'autor accepts');
  assert.deepEqual(await sent(M), ['friend_accepted'], 'membro is told it was accepted');
  ok(await call(P, 'PATCH', '/users/me/notifications', { friendRequests: false }), 'participante turns friend requests off');
  const me = (await call(P, 'GET', '/users/me')).data;
  assert.equal(me.notifyFriendRequests, false); assert.equal(me.notifyInvitations, true, 'only that kind changed');
  ok(await call(M, 'POST', `/friendships/request/${P.id}`), 'membro asks participante');
  assert.deepEqual(await sent(P), [], 'participante chose not to be told');
  pass('friend requests notify (received, accepted) unless that kind is off; choices change one kind at a time');

  // 2. NOT01: session invitations notify each person invited, by their choice.
  const later = new Date(Date.now() + 2 * 24 * 3600e3).toISOString();
  ok(await call(A, 'POST', '/session', { name: 'Sessão de teste · convites', scheduledStartDate: later, playerIds: [P.id, M.id] }), 'session with two guests');
  assert.deepEqual((await sent(P)).filter(t => t === 'session_invite').length, 1, 'participante invited');
  const invites = async u => (await sent(u)).filter(t => t === 'session_invite').length;
  assert.equal(await invites(M), 1, 'membro invited too');
  ok(await call(M, 'PATCH', '/users/me/notifications', { invitations: false }), 'membro turns invitations off');
  ok(await call(A, 'POST', '/session', { name: 'Sessão de teste · sem aviso', scheduledStartDate: later, playerIds: [M.id] }), 'session for membro');
  assert.equal(await invites(M), 1, 'membro chose not to be told of the new one');
  pass('session invitations notify each guest who wants invitations');

  // 3. Privacy: the collection by its setting; online only between friends; blocking ends what it should.
  ok(await call(P, 'POST', `/users/${P.id}/games`, { gameId: g.game.id, gameName: g.game.name, status: 1 }), 'participante owns the game');
  ok(await call(A, 'POST', `/users/${A.id}/games`, { gameId: g.game.id, gameName: g.game.name, status: 1 }), 'autor owns the game');
  ok(await call(A, 'POST', `/users/${A.id}/games`, { gameId: g.other.id, gameName: g.other.name, status: 1 }), 'autor owns another');
  ok(await call(P, 'PATCH', '/users/me/library-privacy', { libraryPrivacy: 1 }), 'friends only');
  assert.equal((await call(A, 'GET', `/users/${P.id}/games`)).status, 200, 'a friend sees it');
  assert.equal((await call(X, 'GET', `/users/${P.id}/games`)).status, 403, 'someone else does not');
  assert.equal((await call(X, 'GET', `/friendships/profile/${P.id}`)).data.canViewLibrary, false);
  ok(await call(P, 'PATCH', '/users/me/library-privacy', { libraryPrivacy: 0 }), 'private');
  assert.equal((await call(A, 'GET', `/users/${P.id}/games`)).status, 403, 'not even a friend');
  // The DeviceTests host has no LastActive middleware: the fixture marks participante active now.
  await fetch(`${base}/device-test/disposable/active`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify([P.id]) });
  assert.equal((await call(A, 'GET', `/friendships/profile/${P.id}`)).data.isOnline, true, 'a friend sees participante online');
  assert.equal((await call(X, 'GET', `/friendships/profile/${P.id}`)).data.isOnline, false, 'someone else never does');
  ok(await call(P, 'POST', `/community/blocks/${X.id}`), 'participante blocks alheio');
  assert.ok(!(await call(X, 'GET', `/friendships/search?query=${encodeURIComponent(P.name)}`)).data.some?.(u => u.id === P.id), 'alheio no longer finds participante');
  assert.ok((await call(X, 'POST', `/friendships/request/${P.id}`)).status >= 400, 'nor asks to be friends');
  assert.ok([403, 404].includes((await call(X, 'GET', `/users/${P.id}/games`)).status), 'nor sees the collection (neutral answer)');
  pass('collection privacy (friends only, private), online only between friends, blocking hides and refuses');

  // 4. «O que podemos jogar»: both libraries (participante public again) and the matches played together.
  ok(await call(P, 'PATCH', '/users/me/library-privacy', { libraryPrivacy: 2 }), 'public');
  const theirs = (await call(A, 'GET', `/users/${P.id}/games`)).data.filter(e => e.status === 1).map(e => e.gameId);
  const mine = (await call(A, 'GET', `/users/${A.id}/games`)).data.filter(e => e.status === 1).map(e => e.gameId);
  assert.deepEqual(mine.filter(id => theirs.includes(id)), [g.game.id], '«Ambos têm»');
  assert.deepEqual(mine.filter(id => !theirs.includes(id)), [g.other.id], '«Tens tu»');
  // 5. A match registered from the profile: you first, the friend preselected; someone not a friend is refused.
  const draft = players => ({ ...emptyDraft(), game: { id: g.game.id, name: g.game.name }, matchDate: new Date(Date.now() - 3600e3), competitiveResult: 'Undefined', players });
  const withFriend = startingPlayers({ id: A.id, userName: A.name }, [{ id: P.id, userName: P.name }]);
  ok(await call(A, 'POST', '/matches', mapMatchFormToRequest(registerLater(draft(withFriend)))), 'match with the friend');
  const together = (await call(A, 'GET', `/friendships/${P.id}/matches?page=0&pageSize=50`)).data;
  assert.equal(together.totalCount, 1); assert.equal(together.items[0].gameId, g.game.id, '«Já jogaram juntos»');
  assert.ok((await call(A, 'POST', '/matches', mapMatchFormToRequest(registerLater(draft(startingPlayers({ id: A.id, userName: A.name }, [{ id: X.id, userName: X.name }])))))).status >= 400, 'not with someone who is not a friend');
  assert.ok((await sent(P)).includes('match_created'), 'participante is told of the match (match activity on)');
  pass('«O que podemos jogar» from both libraries and the shared matches; a match with a friend from the profile');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
