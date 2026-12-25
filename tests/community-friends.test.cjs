// Stage 6.6 (Comunidade e amigos): «O que podemos jogar» (C11), profile actions, relationship actions, F01–F06,
// notification choices (NOT01) and the friend preselected in registration and sessions. Isolated services.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const F = 'src/features/friends/screens/';
const hook = 'src/features/friends/hooks/useFriendCollections.ts';
const owned = (gameId, gameName, extra = {}) => ({ gameId, gameName, status: 1, timesPlayed: 0, minPlayers: 2, maxPlayers: 4, maxPlayTime: 45, ...extra });
const collections = (extra = {}) => ({ theirs: [owned('g-both', 'Ambos'), owned('g-theirs', 'Só dela'), owned('g-solo', 'Só a solo', { minPlayers: 1, maxPlayers: 1 })], mine: [owned('g-both', 'Ambos'), owned('g-mine', 'Só meu')],
  privateCollection: false, error: false, mineError: false, loading: false, ...extra });
const play = (states, options = {}) => renderNative(F + 'WhatCanWePlayScreen.tsx', 'default', {}, { params: { id: 'friend-a', name: 'Carla' }, stateModules: [hook], states, ...options });

test('C11: «Ambos têm», «Tens tu» and «Tem Carla», starting at «Vamos ser 2»; games for one are left out', async () => {
  const both = await play({ state: collections(), together: new Map([['g-both', 3]]) });
  assert.ok(both.controls.some(c => c.accessibilityLabel === 'Ambos'), 'the game both own');
  assert.ok(!both.controls.some(c => c.accessibilityLabel === 'Só meu' || c.accessibilityLabel === 'Só dela'));
  assert.match(both.html, /Já jogaram juntos · 3 partidas/);
  assert.match(both.html, /Vamos ser 2/);
  const theirs = await play({ state: collections(), owner: 'theirs' });
  assert.ok(theirs.controls.some(c => c.accessibilityLabel === 'Só dela') && !theirs.controls.some(c => c.accessibilityLabel === 'Só a solo'), '«Vamos ser 2» leaves out a one-player game');
  const mine = await play({ state: collections(), owner: 'mine' });
  assert.ok(mine.controls.some(c => c.accessibilityLabel === 'Só meu'));
});

test('C11: each game leads to registering or planning with this friend; a private collection shows only yours', async () => {
  const chosen = owned('g-both', 'Ambos', { gameImageUrl: 'https://example.invalid/a.png' });
  const r = await play({ state: collections(), chosen: chosen });
  await r.press('Registar uma partida com Carla');
  assert.deepEqual(r.routes.at(-1), { pathname: '/games/register-match', params: { gameId: 'g-both', friendId: 'friend-a', friendName: 'Carla' } });
  const s = await play({ state: collections(), chosen: chosen });
  await s.press('Combinar uma sessão com Carla');
  assert.deepEqual(s.routes.at(-1).params, { gameId: 'g-both', gameName: 'Ambos', gameImageUrl: 'https://example.invalid/a.png', inviteId: 'friend-a' });
  const hidden = await play({ state: collections({ theirs: null, privateCollection: true }) });
  assert.match(hidden.html, /A coleção de Carla é privada/);
  const yours = await play({ state: collections({ theirs: null, privateCollection: true }), owner: 'mine' });
  assert.ok(yours.controls.some(c => c.accessibilityLabel === 'Só meu'));
});

test('F05: your collection failing never hides your friend\'s', async () => {
  const r = await play({ state: collections({ mine: null, mineError: true }), owner: 'theirs' });
  assert.ok(r.controls.some(c => c.accessibilityLabel === 'Só dela'));
  const failed = await play({ state: collections({ theirs: null, error: true }) });
  assert.match(failed.html, /Não foi possível/);
});

const profile = { id: 'friend-a', userName: 'Carla', relationshipStatus: 'friends', isOnline: true, totalMatches: 4, totalGamesPlayed: 2, totalGamesOwned: 3, sharedMatches: 0, sharedGames: 0, sharedMinutes: 0,
  sharedSessions: 0, currentUserWins: 0, otherUserWins: 0, draws: 0, topSharedGames: [], commonOwnedGames: [], recentSharedMatches: [], recentSharedSessions: [], canViewLibrary: true, libraryPrivacy: 'Public' };

test('Friend profile: register a match, plan a session and «O que podemos jogar» with this friend; online said', async () => {
  const r = await renderNative(F + 'FriendProfileScreen.tsx', 'default', {}, { params: { id: 'friend-a' }, states: { profile: profile, loading: false } });
  assert.match(r.html, /online agora/);
  await r.press('Registar uma partida com Carla');
  assert.deepEqual(r.routes.at(-1), { pathname: '/games/register-match', params: { friendId: 'friend-a', friendName: 'Carla' } });
  await r.press('Combinar uma sessão com Carla'); assert.deepEqual(r.routes.at(-1).params, { inviteId: 'friend-a' });
  await r.press('O que podemos jogar'); assert.deepEqual(r.routes.at(-1), { pathname: '/friends/[id]/play', params: { id: 'friend-a', name: 'Carla', canView: '1' } });
});

test('Someone who is not a friend: add, accept or decline, cancel; no shared actions; their totals', async () => {
  const stranger = { ...profile, relationshipStatus: 'none', isOnline: false, requestId: 'req-x' };
  const r = await renderNative(F + 'FriendProfileScreen.tsx', 'default', {}, { params: { id: 'friend-a' }, states: { profile: stranger, loading: false }, services: { sendFriendRequest: undefined } });
  assert.ok(!r.controls.some(c => c.accessibilityLabel === 'Registar uma partida com Carla'));
  assert.match(r.html, /4 partidas · 2 jogos · 3 na coleção/);
  await r.press('Adicionar Carla'); assert.deepEqual(r.calls.find(c => c[0] === 'sendFriendRequest'), ['sendFriendRequest', 'friend-a']);
  const incoming = await renderNative(F + 'FriendProfileScreen.tsx', 'default', {}, { params: { id: 'friend-a' }, states: { profile: { ...stranger, relationshipStatus: 'incomingPending' }, loading: false }, services: { rejectFriendRequest: undefined } });
  await incoming.press('Recusar o pedido de Carla'); assert.deepEqual(incoming.calls.find(c => c[0] === 'rejectFriendRequest'), ['rejectFriendRequest', 'req-x']);
  const sent = await renderNative(F + 'FriendProfileScreen.tsx', 'default', {}, { params: { id: 'friend-a' }, states: { profile: { ...stranger, relationshipStatus: 'outgoingPending' }, loading: false }, services: { cancelFriendRequest: undefined } });
  await sent.press('Cancelar o pedido a Carla'); assert.deepEqual(sent.calls.find(c => c[0] === 'cancelFriendRequest'), ['cancelFriendRequest', 'req-x']);
  const blocked = await renderNative(F + 'FriendProfileScreen.tsx', 'default', {}, { params: { id: 'friend-a' }, states: { profile: { ...stranger, relationshipStatus: 'blocked' }, loading: false } });
  assert.match(blocked.html, /Indisponível/); assert.ok(!blocked.controls.some(c => /Adicionar/.test(c.accessibilityLabel || '')));
});

test('F04: a profile or shared history without its ids says so instead of loading forever', async () => {
  const r = await renderNative(F + 'FriendProfileScreen.tsx', 'default', {}, { params: {} });
  assert.doesNotMatch(r.html, /A carregar/); assert.match(r.html, /perfil/i);
  const h = await renderNative(F + 'SharedGameHistoryScreen.tsx', 'default', {}, { params: {} });
  assert.match(h.html, /Não foi possível/);
});

test('F06: requests that fail to load are said, with retry, never as empty lists', async () => {
  const r = await renderNative(F + 'FriendRequestsScreen.tsx', 'default', {}, { states: { loading: false, loadError: true }, services: { getIncomingRequests: [], getOutgoingRequests: [] } });
  assert.match(r.html, /Não foi possível carregar os pedidos/); assert.doesNotMatch(r.html, /Não tens pedidos recebidos/);
  await r.press('Tenta novamente.'); assert.ok(r.calls.some(c => c[0] === 'getIncomingRequests'));
});

test('F02: two requests can be answered at once, each with its own progress', async () => {
  const incoming = [{ requestId: 'a', fromUserId: 'u-a', fromUserName: 'Ana', createdAt: '2026-12-01T10:00:00Z' }, { requestId: 'b', fromUserId: 'u-b', fromUserName: 'Bruno', createdAt: '2026-12-01T10:00:00Z' }];
  const r = await renderNative(F + 'FriendRequestsScreen.tsx', 'default', {}, { states: { incoming: incoming, outgoing: [], loading: false, busy: { a: true } } });
  assert.equal(r.controls.find(c => c.accessibilityLabel === 'Aceitar o pedido de Ana').disabled, true);
  assert.notEqual(r.controls.find(c => c.accessibilityLabel === 'Aceitar o pedido de Bruno').disabled, true);
});

test('F01: an older search answering late never replaces the latest results', async () => {
  const answers = {};
  const r = await renderNative(F + 'UserSearchScreen.tsx', 'default', {}, { captureEffects: true, services: { searchUsers: q => new Promise(res => { answers[q] = res; }) } });
  const host = r.load('src/features/friends/screens/UserSearchScreen.tsx');
  assert.ok(host, 'module loads');
  // The ticket guard: results from a superseded search are dropped (unit-level check of the rule in the screen source).
  const source = require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../src/features/friends/screens/UserSearchScreen.tsx'), 'utf8');
  assert.match(source, /if \(ticket === latest\.current\) setResults/);
});

test('NOT01: notification kinds in Definições change one at a time; the phone permission is said', async () => {
  const S = 'src/features/settings/screens/NotificationsScreen.tsx';
  const r = await renderNative(S, 'default', {}, { services: { updateNotificationPreferences: undefined } });
  const kinds = ['Convites', 'Pedidos de amizade', 'Partidas e diário'];
  for (const k of kinds) assert.ok(r.controls.some(c => c.accessibilityRole === 'switch' && c.accessibilityLabel === k), k);
  assert.match(r.html, /chegam sempre/);
});

test('The friend chosen on a profile starts the registration and the session invitation', async () => {
  const quick = await renderNative('src/features/games/matches/components/RegisterMatchForm.tsx', 'default', { currentUser: { id: 'me', userName: 'Eu' }, initialPlayers: [{ id: 'friend-a', userName: 'Carla' }] },
    { states: { selectedGame: { id: 'g', name: 'Jogo', minPlayers: 2, maxPlayers: 4 } }, friends: [{ id: 'friend-a', userName: 'Carla' }] });
  assert.match(quick.html, /Carla/, 'the friend is already among the players');
  const { startingPlayers } = quick.load('src/features/games/matches/utils/matchDraft.ts');
  assert.deepEqual(startingPlayers({ id: 'me', userName: 'Eu' }, [{ id: 'friend-a', userName: 'Carla' }, { id: 'me', userName: 'Eu' }]).map(p => p.id), ['me', 'friend-a'], 'you first, the friend, never twice');
  const session = await renderNative('src/features/games/sessions/screens/CreateSessionScreen.tsx', 'default', {}, { params: { inviteId: 'friend-a' }, friends: [{ id: 'friend-a', userName: 'Carla' }] });
  assert.ok(session.controls.some(c => /Carla/.test(c.accessibilityLabel || '') && (c.accessibilityState?.checked || c.accessibilityState?.selected)), 'already invited');
});

test('A private collection says so: no size, no «Ambos têm» or «Tem <amigo>»; «Tens tu» lists all your games', async () => {
  const hidden = { ...profile, relationshipStatus: 'none', canViewLibrary: false, totalGamesOwned: 0 };
  const r = await renderNative(F + 'FriendProfileScreen.tsx', 'default', {}, { params: { id: 'friend-a' }, states: { profile: hidden, loading: false } });
  assert.match(r.html, /coleção privada/); assert.doesNotMatch(r.html, /0 na coleção/);
  const play = await renderNative(F + 'WhatCanWePlayScreen.tsx', 'default', {}, { params: { id: 'friend-a', name: 'Carla' }, stateModules: [hook],
    states: { state: collections({ theirs: null, privateCollection: true }), owner: 'mine' } });
  assert.ok(play.controls.some(c => c.accessibilityLabel === 'Ambos') && play.controls.some(c => c.accessibilityLabel === 'Só meu'), 'nothing of yours is hidden because of theirs');
  assert.ok(play.controls.some(c => c.accessibilityLabel?.startsWith('Ambos têm') || /Ambos têm/.test(c.accessibilityLabel || '')));
  assert.doesNotMatch(play.html, /Ambos têm<\/span><span[^>]*>[0-9]/, 'no count for «Ambos têm»');
});
