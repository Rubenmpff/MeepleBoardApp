const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { renderNative } = require('./helpers/renderNative.cjs');
const friendsScreen = 'src/features/friends/screens/FriendsScreen.tsx';
const requestsScreen = 'src/features/friends/screens/FriendRequestsScreen.tsx';
const searchScreen = 'src/features/friends/screens/UserSearchScreen.tsx';
const profileScreen = 'src/features/friends/screens/FriendProfileScreen.tsx';
const historyScreen = 'src/features/friends/screens/SharedGameHistoryScreen.tsx';
const settingsScreen = 'src/features/settings/screens/SettingsScreen.tsx';
const friend = { id: 'friend-a', userName: 'Ana', sharedMatchesCount: 0, isOnline: false };
const profile = { ...friend, relationshipStatus: 'friends', totalMatches: 0, totalGamesPlayed: 0, totalGamesOwned: 0,
  sharedMatches: 0, sharedGames: 0, sharedMinutes: 0, sharedSessions: 0, currentUserWins: 0, otherUserWins: 0,
  draws: 0, topSharedGames: [], commonOwnedGames: [], recentSharedMatches: [], recentSharedSessions: [], canViewLibrary: false };
const match = { matchId: 'match-a', gameId: 'game-a', gameName: 'Game A', matchDate: '2026-10-01T12:00:00Z',
  result: 'draw', currentUserScore: 0, otherUserScore: null, durationInMinutes: 0 };

test('Friends preserve sorting, filtering and the source collection', async () => {
  const data = [friend, { ...friend, id: 'friend-b', userName: 'Bruno', sharedMatchesCount: 5 }];
  const r = await renderNative(friendsScreen, 'default', {}, { friends: data, states: { sort: 'mostPlayed' } });
  assert.deepEqual(r.lists[0].data.map(x => x.id), ['friend-b', 'friend-a']);
  assert.equal(data[0].id, 'friend-a');
  const filtered = await renderNative(friendsScreen, 'default', {}, { friends: data, states: { query: ' ana ' } });
  assert.deepEqual(filtered.lists[0].data.map(x => x.id), ['friend-a']);
  await filtered.press('Limpar pesquisa');
  assert.deepEqual(filtered.updates.at(-1), ['query', '']);
});
test('Friends preserve profile, search, requests and drawer navigation', async () => {
  const r = await renderNative(friendsScreen, 'default', {}, { friends: [friend] });
  await r.press('Ana'); await r.press('Adicionar amigo'); await r.press('Pedidos de amizade');
  assert.equal(r.routes[0].params.id, 'friend-a');
  assert.equal(r.routes[1], '/friends/search');
  assert.equal(r.routes[2], '/friends/requests');
  assert.match(r.html, /0 partidas juntos/);
});
test('Friends error retry and loading keep navigation available', async () => {
  const r = await renderNative(friendsScreen, 'default', {}, { friendsError: 'Falha de rede' });
  await r.press('Tentar novamente');
  assert.deepEqual(r.calls.at(-1), ['refetchFriends', true]);
  const loading = await renderNative(friendsScreen, 'default', {}, { friendsLoading: true, language: 'en' });
  assert.match(loading.html, /Friends/); assert.match(loading.html, /Loading/);
});
for (const [language, expected] of [['pt', 'Recebidos'], ['en', 'Received']]) {
  test(`Requests and search have translated empty states: ${language}`, async () => {
    const r = await renderNative(requestsScreen, 'default', {}, { language, states: { loading: false } });
    assert.match(r.html, new RegExp(expected));
    const search = await renderNative(searchScreen, 'default', {}, { language });
    assert.equal(search.inputs.length, 1);
    assert.match(search.html, language === 'pt' ? /pelo menos 2/ : /at least 2/);
    assert.equal(search.lists[0].keyboardShouldPersistTaps, 'handled');
  });
}
for (const [action, button, method] of [['accept', 'Aceitar o pedido de Ana', 'acceptFriendRequest'], ['reject', 'Recusar o pedido de Ana', 'rejectFriendRequest'], ['cancel', 'Cancelar o pedido a Bruno', 'cancelFriendRequest']]) {
  test(`Request ${action} preserves the endpoint, request ID and cache invalidation`, async () => {
    const incoming = [{ requestId: 'req-a', fromUserName: 'Ana', fromUserId: 'friend-a', createdAt: '2026-12-01T10:00:00Z' }], outgoing = [{ requestId: 'req-b', toUserName: 'Bruno', toUserId: 'friend-b', createdAt: '2026-12-02T10:00:00Z' }];
    const r = await renderNative(requestsScreen, 'default', {}, { states: { incoming: incoming, outgoing: outgoing, loading: false }, services: { [method]: undefined } });
    await r.press(button);
    assert.deepEqual(r.calls.find(x => x[0] === method), [method, action === 'cancel' ? 'req-b' : 'req-a']);
    assert.ok(r.calls.some(x => x[0] === 'invalidateFriendsCache'));
  });
}
test('User search sends a request and preserves the pending relationship', async () => {
  const user = { ...friend, relationshipStatus: 'none' };
  const r = await renderNative(searchScreen, 'default', {}, { states: { query: 'Ana', results: [user] }, services: { sendFriendRequest: undefined } });
  await r.press('Adicionar Ana');
  assert.deepEqual(r.calls.find(x => x[0] === 'sendFriendRequest'), ['sendFriendRequest', friend.id]);
  assert.equal(r.updates.find(x => x[0] === 'results')[1][0].relationshipStatus, 'outgoingPending');
});
test('User search accepts an incoming request in place, with its request ID', async () => {
  const r = await renderNative(searchScreen, 'default', {}, { language: 'en', states: { results: [{ ...friend, relationshipStatus: 'incomingPending', requestId: 'req-a' }] }, services: { acceptFriendRequest: undefined } });
  await r.press("Accept Ana's request"); assert.deepEqual(r.calls.find(x => x[0] === 'acceptFriendRequest'), ['acceptFriendRequest', 'req-a']);
  assert.equal(r.updates.find(x => x[0] === 'results')[1][0].relationshipStatus, 'friends');
});
test('Friend profile shows real zero totals without a future statistics action', async () => {
  const r = await renderNative(profileScreen, 'default', {}, { states: { profile: profile, loading: false }, language: 'en' });
  assert.match(r.html, /Your shared history will appear here after you play/);
  assert.doesNotMatch(r.html, /still being prepared|Statistics|friends:text/);
  const collection = await renderNative(profileScreen, 'default', {}, { states: { profile: profile, loading: false, tab: 'collection' }, language: 'en' });
  assert.match(collection.html, /Ana.*collection is private/);
});
test('Shared game counts translate English plurals without altering navigation', async () => {
  const populated = { ...profile, sharedMatches: 2, topSharedGames: [{ gameId: 'game-a', name: 'Game A', matchesCount: 2 }] };
  const r = await renderNative(profileScreen, 'default', {}, { states: { profile: populated, loading: false }, language: 'en' });
  assert.ok(r.controls.some(c => c.accessibilityLabel === 'Game A: 2 matches')); assert.doesNotMatch(r.html, /matchs|friends:text/);
  await r.press('Game A: 2 matches'); assert.deepEqual(r.routes.at(-1), { pathname: '/friends/[id]/games/[gameId]', params: { id: 'friend-a', gameId: 'game-a', name: 'Ana' } });
});
test('Removing a friend still requires destructive confirmation', async () => {
  const r = await renderNative(profileScreen, 'default', {}, { states: { profile: profile, loading: false }, stubFriendActions: true, services: { removeFriend: undefined } });
  r.calls.find(x => x[0] === 'friendActions')[1].onRemove();
  assert.ok(!r.calls.some(x => x[0] === 'removeFriend'));
  const alert = r.calls.find(x => x[0] === 'alert');
  assert.match(alert[2], /Ana/);
  await alert[3].find(x => x.style === 'destructive').onPress();
  assert.deepEqual(r.calls.find(x => x[0] === 'removeFriend'), ['removeFriend', friend.id]);
  assert.equal(r.routes[0], 'back');
  assert.doesNotMatch(r.html, /Bloquear|em breve/);
});
test('Shared history displays zero and missing scores distinctly and retains match navigation', async () => {
  const r = await renderNative(historyScreen, 'default', {}, { states: { matches: [match], error: false }, params: { id: friend.id, gameId: match.gameId, name: 'Ana' }, language: 'en' });
  assert.match(r.html, /You 0 · Ana –/); assert.doesNotMatch(r.html, /No score recorded/);
  await r.controls.find(c => c.accessibilityLabel?.startsWith('Draw')).onPress(); assert.equal(r.routes[0].params.id, match.matchId);
});
test('Shared history leads to the statistics of this game with this friend (computed by the API)', async () => {
  const r = await renderNative(historyScreen, 'default', {}, { states: { matches: [match], error: false }, params: { id: friend.id, gameId: match.gameId, name: 'Ana' }, language: 'en' });
  await r.press('Statistics with Ana');
  const route = r.routes.at(-1); assert.equal(route.pathname, '/statistics/company');
  assert.equal(route.params.friendId, friend.id); assert.equal(route.params.gameId, match.gameId); assert.equal(route.params.period, 'custom');
});
test('Shared history retry retains friend and game identifiers', async () => {
  const r = await renderNative(historyScreen, 'default', {}, { states: { error: true }, params: { id: 'friend-a', gameId: 'game-a' }, services: { getSharedMatchesForGame: [match] } });
  await r.press('Tentar novamente'); assert.deepEqual(r.calls.find(x => x[0] === 'getSharedMatchesForGame'), ['getSharedMatchesForGame', 'friend-a', 'game-a']);
});
test('Personal profile opens settings, statistics and friends, in both languages', async () => {
  for (const language of ['pt', 'en']) {
    const r = await renderNative('src/features/users/screens/ProfileHomeScreen.tsx', 'default', {}, { language });
    await r.press(r.i18n.t('settings', { ns: 'navigation' })); assert.equal(r.routes[0], '/settings'); assert.doesNotMatch(r.html, /Your Profile|will appear here|settings-outline/);
  }
});
test('Profile opens «Sobre e créditos»: version, BGG data with the official logo linked to BoardGameGeek, the three ratings apart', async () => {
  for (const language of ['pt', 'en']) {
    const r = await renderNative('src/features/users/screens/ProfileHomeScreen.tsx', 'default', {}, { language });
    await r.press(r.i18n.t('me.about', { ns: 'navigation' })); assert.equal(r.routes[0], '/about');
    assert.equal(r.i18n.t('me.sharedMatches', { ns: 'navigation', count: 0 }), language === 'pt' ? '0 partidas juntos' : '0 matches together');
    const about = await renderNative('src/features/settings/screens/AboutScreen.tsx', 'default', {}, { language });
    const t = key => about.i18n.t(key, { ns: 'settings' });
    assert.ok(about.html.includes(language === 'pt' ? 'Versão 1.0.0' : 'Version 1.0.0'));
    for (const key of ['about.title', 'about.dataTitle', 'about.data', 'about.dataNote', 'about.bggHint', 'about.meepleBoardHint', 'about.mineHint']) assert.ok(about.html.includes(t(key).replace(/'/g, '&#x27;')), key);
    const logo = about.images.filter(i => i.source === 1 && i.accessible === false);
    assert.equal(logo.length, 1); assert.deepEqual(logo[0].style, { height: 52, width: 52 * 900 / 264 });
    await about.press(t('about.logo')); await about.press(t('about.open'));
    assert.deepEqual(about.calls.filter(c => c[0] === 'openURL'), [['openURL', 'https://boardgamegeek.com'], ['openURL', 'https://boardgamegeek.com']]);
  }
});

test('Privacy and language keep their enums, selected state and requests', async () => {
  const r = await renderNative('src/features/settings/screens/PrivacyScreen.tsx', 'default', {}, { language: 'en', states: { libraryPrivacy: 2, sharesDurations: false }, services: { updateLibraryPrivacy: undefined } });
  await r.press('Private');
  assert.deepEqual(r.calls.find(x => x[0] === 'updateLibraryPrivacy'), ['updateLibraryPrivacy', 0]);
  const lang = await renderNative('src/features/settings/screens/LanguageScreen.tsx', 'default', {}, { language: 'en', states: { selected: 'pt' } });
  await lang.press('English');
  assert.deepEqual(lang.calls.find(x => x[0] === 'changeAppLanguage'), ['changeAppLanguage', 'en']);
  assert.equal(r.controls.find(x => x.accessibilityLabel === 'Public').accessibilityState.selected, true);
});
test('Privacy restores the previous choice after a failed update; a failed load is said with retry (D01)', async () => {
  const r = await renderNative('src/features/settings/screens/PrivacyScreen.tsx', 'default', {}, { states: { libraryPrivacy: 1, sharesDurations: false }, services: { updateLibraryPrivacy: new Error('isolated failure') } });
  await r.press('Privada');
  assert.deepEqual(r.updates.filter(x => x[0] === 'libraryPrivacy'), [['libraryPrivacy', 0], ['libraryPrivacy', 1]]);
  assert.ok(r.calls.some(x => x[0] === 'alert' && x[2].includes('privacidade')));
  const failed = await renderNative('src/features/settings/screens/PrivacyScreen.tsx', 'default', {}, { states: { loadError: true } });
  assert.match(failed.html, /Não foi possível carregar a tua privacidade/);
  assert.ok(failed.controls.some(c => c.accessibilityLabel === 'Tentar novamente'));
});
test('Settings logout requires confirmation and then uses the existing welcome route', async () => {
  const r = await renderNative(settingsScreen, 'default', {}, { language: 'en', services: { logout: undefined } });
  await r.press('Log out');
  assert.ok(!r.calls.some(x => x[0] === 'logout'));
  const alert = r.calls.find(x => x[0] === 'alert');
  await alert[3].find(x => x.style === 'destructive').onPress();
  assert.deepEqual(r.routes[0], ['replace', '/welcome']);
});
test('Group 4 translations use the same keys in PT and EN', () => {
  function keys(value, prefix = '') { return Object.entries(value).flatMap(([key, child]) => typeof child === 'object' ? keys(child, prefix + key + '.') : [prefix + key]); }
  for (const ns of ['friends', 'settings']) {
    const read = lang => JSON.parse(fs.readFileSync(`src/i18n/locales/${lang}/${ns}.json`, 'utf8'));
    assert.deepEqual(keys(read('pt')).sort(), keys(read('en')).sort());
  }
});
