// Render Home with real React/i18next and lightweight native adapters.
// Fixtures are test-only; no API calls, app data or database writes.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const i18next = require('i18next');
const root = path.resolve(__dirname, '..');
const resources = Object.fromEntries(['pt', 'en'].map(lang => [lang, Object.fromEntries(['dashboard', 'matches', 'navigation', 'statistics', 'library'].map(ns => [ns,
  JSON.parse(fs.readFileSync(path.join(root, `src/i18n/locales/${lang}/${ns}.json`), 'utf8'))]))]));

async function renderHome(options = {}) {
  const i18n = i18next.createInstance();
  await i18n.init({ lng: options.language || 'pt', resources, defaultNS: 'dashboard', interpolation: { escapeValue: false } });
  const buttons = [], routes = [], calls = [], focusEffects = [], cache = new Map();
  const host = ({ children }) => React.createElement('div', null, children);
  const button = props => { buttons.push(props); return React.createElement('button', null, props.children); };
  const native = {
    View: host, ScrollView: host, Text: ({ children }) => React.createElement('span', null, children),
    Image: () => null, ActivityIndicator: () => null, RefreshControl: () => null,
    TouchableOpacity: button, Pressable: button, TextInput: () => null,
    StyleSheet: { create: value => value, hairlineWidth: 1 },
    useWindowDimensions: () => ({ width: options.width || 390, height: 844, fontScale: options.fontScale || 1 }),
  };
  const mocks = {
    'react-native': native,
    'react-native-safe-area-context': { SafeAreaView: host, useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) },
    '@expo/vector-icons': { MaterialIcons: () => null, MaterialCommunityIcons: () => null, Ionicons: () => null },
    'expo-router': { useRouter: () => ({ push: route => routes.push(route) }), useFocusEffect: callback => focusEffects.push(callback) },
    'react-i18next': { useTranslation: ns => ({ t: (key, opts) => i18n.t(key, { ns, ...opts }), i18n }) },
    'react-redux': { useSelector: selector => selector({ auth: { user: { id: 'me', userName: 'Player with a long name' } } }) },
    'expo-image': { Image: () => null },
    'lottie-react-native': { __esModule: true, default: () => null },
  };
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = new Module(filename);
    cache.set(filename, module);
    module.filename = filename;
    module.paths = Module._nodeModulePaths(path.dirname(filename));
    module.require = id => {
      // Friend requests load in an effect, which static rendering skips; their count is the screen's only numeric state.
      if (id === 'react' && filename.endsWith('DashboardScreen.tsx')) return { ...React, useState: initial => React.useState(initial === 0 && options.requests ? options.requests : initial) };
      if (mocks[id]) return mocks[id];
      if (id.includes('/hooks/useRecentMatches')) return { RECENT: 2, useRecentMatches: () => ({ items: options.recent === undefined ? [] : options.recent, total: (options.recent || []).length, error: !!options.recentError, refetch: async () => calls.push(['recent']) }) };
      if (id.includes('/services/sessionService')) return { __esModule: true, default: { respondInvite: async (...a) => { calls.push(['respondInvite', ...a]); } } };
      // Phase 7: the collection and friends for «Começa aqui» and «Para jogar».
      if (id.includes('/hooks/useUserLibrary')) return { useUserLibrary: () => ({ library: options.library || [] }) };
      if (id.includes('/hooks/usePlayedGames')) return { usePlayedGames: () => ({ playedGames: options.playedGames || [] }) };
      if (id.includes('/hooks/useFriends')) return { useFriends: () => ({ friends: options.friends || [] }) };
      if (id.includes('/hooks/useGameSessions')) return { useGameSessions: () => ({ sessions: options.sessions || [], failure: options.sessionsFailure ?? null, fetchSessions: async () => calls.push(['sessions']) }) };
      if (id.includes('/hooks/usePendingJournal')) return { usePendingJournal: () => ({ count: options.reviewCount || 0, latest: options.latestToRate || null, error: options.ratingsFailure ?? null, refetch: async () => calls.push(['ratings']) }) };
      if (id.includes('/hooks/useStatistics')) return { __esModule: true, default: () => ({ data: options.year || null, refetch: () => calls.push(['year']) }) };
      if (id.includes('/services/friendshipService')) return { getIncomingRequests: async () => { calls.push(['requests']); return []; } };
      if (id.includes('/screens/MatchHistoryScreen')) return { rangeQuery: () => ({ start: '2017-01-01', endExclusive: '2027-01-01', timeZone: 'UTC' }) };
      if (id.startsWith('@/assets/')) return {};
      if (id.startsWith('@/') || id.startsWith('.')) {
        const base = id.startsWith('@/') ? path.join(root, id.slice(2)) : path.resolve(path.dirname(filename), id);
        const resolved = [base, base + '.ts', base + '.tsx'].find(p => fs.existsSync(p) && fs.statSync(p).isFile());
        if (resolved) return load(resolved);
      }
      return require(id);
    };
    module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    }).outputText, filename);
    return module.exports;
  }
  const Dashboard = load(path.join(root, 'src/features/dashboard/screens/DashboardScreen.tsx')).default;
  const html = renderToStaticMarkup(React.createElement(Dashboard));
  const find = label => buttons.find(p => p.accessibilityLabel === label);
  const press = label => {
    const button = find(label);
    assert.ok(button, `Missing button: ${label}`);
    button.onPress();
  };
  return { html, buttons, routes, calls, focusEffects, press, find };
}

const session = (id, status, extra = {}) => ({ id, name: `Session ${id}`, organizerId: 'other', organizerUserName: 'Ana', status, players: [], matches: [], ...extra });
const accepted = { userId: 'me', status: 'Accepted' };
const pending = { userId: 'me', status: 0 };
const played = { id: 'm1', gameId: 'g', gameName: 'Wingspan', gameImageUrl: null, matchDate: '2026-12-05T20:00:00Z', gameMode: 'COMPETITIVE', outcome: 'Win', resultSource: 'Explicit', sharedWin: false, personalRating: 8, ratingPending: false, durationPending: false };
const year = { matches: 12, distinctGames: 3, results: { wins: 5, losses: 4, draws: 1, known: 10, withoutResult: 2, legacy: 0, winRate: 50 } };

test('someone new: «Começa aqui» as steps (games, friends, first match) plus a session, no empty sections', async () => {
  for (const language of ['pt', 'en']) {
    const r = await renderHome({ language });
    const t = resources[language].dashboard;
    assert.equal((r.html.match(/Player with a long name/g) || []).length, 1);
    assert.ok(r.html.includes(t.start.progress.replace('{{done}}', '0').replace('{{total}}', '3')));
    const step = (n, title, hint) => `${t.start.step.replace('{{n}}', n)}: ${title}. ${hint}`;
    r.press(step(1, t.start.games, t.start.gamesHint)); r.press(step(2, t.start.friends, t.start.friendsHint));
    r.press(step(3, t.start.register, t.start.registerHint)); r.press(t.upcoming.create);
    assert.deepEqual(r.routes, ['/games/search', '/friends/search', '/games/register-match', '/games/sessions/create']);
    for (const absent of [t.todo.title, t.recent.title, t.upcoming.title, t.clear.title, t.toPlay.title]) assert.ok(!r.html.includes(absent), absent);
    for (const shortcut of language === 'pt' ? ['Sessões', 'Biblioteca', 'Campanhas'] : ['Sessions', 'Library', 'Campaigns']) assert.ok(!r.find(shortcut), shortcut);
  }
});

const owned = (id, name, extra = {}) => ({ id: 'lib-' + id, gameId: id, gameName: name, status: 1, game: { id, name, averageRating: extra.rating, isExpansion: !!extra.expansion }, ...extra.entry });
test('phase 7: steps done are marked; «Para jogar» shows games that wait (forgotten favourites, then never played) and opens the chooser', async () => {
  const library = [owned('a', 'Azul', { rating: 7.6 }), owned('b', 'Brass', { rating: 8.6 }), owned('x', 'Expansion', { expansion: true }), owned('c', 'Cascadia')];
  const old = new Date(Date.now() - 400 * 86400000).toISOString(), recentDay = new Date(Date.now() - 5 * 86400000).toISOString();
  const playedGames = [{ gameId: 'c', gameName: 'Cascadia', timesPlayed: 9, lastPlayedAt: old }, { gameId: 'a', gameName: 'Azul', timesPlayed: 3, lastPlayedAt: recentDay }];
  const fresh = await renderHome({ library, playedGames, friends: [{ id: 'f' }] });
  assert.ok(fresh.html.includes('2 de 3 feitos.'), 'games and a friend are done');
  assert.ok(fresh.find('Passo 1: Adicionar jogos à coleção. Feito') && fresh.find('Passo 2: Encontrar amigos. Feito'));
  const r = await renderHome({ library, playedGames, recent: [played] });
  assert.ok(r.html.includes('Para jogar'));
  const shown = r.buttons.filter(b => /^(Azul|Brass|Cascadia|Expansion)\./.test(b.accessibilityLabel ?? '')).map(b => b.accessibilityLabel);
  assert.deepEqual(shown, ['Cascadia. Última vez há 1 ano', 'Brass. Nunca jogado'], 'a forgotten favourite first, then never played; never a recent one or an expansion');
  r.press('Brass. Nunca jogado');
  r.press('Escolher um jogo');
  assert.deepEqual(r.routes, [{ pathname: '/games/details/[id]', params: { id: 'b' } }, { pathname: '/(app)/(tabs)/(library)/library', params: { area: 'library', choose: '1' } }]);
  const wide = await renderHome({ library, playedGames, recent: [played], width: 1180 });
  assert.equal(wide.buttons.filter(b => /^(Azul|Brass|Cascadia)\./.test(b.accessibilityLabel ?? '')).length, 2, 'three when wide, but only two wait here');
  // The whole page together: highlight, «Para ti», «A seguir», «Para jogar», «Recente» and the year line, nothing twice.
  const oldMatch = { ...played, gameId: 'c', gameName: 'Cascadia' };
  const full = await renderHome({ library, playedGames, recent: [oldMatch], reviewCount: 2, year, sessions: [session('next', 'Upcoming', { organizerId: 'me', scheduledStartDate: '2099-01-01T20:00:00Z' })] });
  for (const part of ['2 partidas por avaliar', 'A seguir', 'Para jogar', 'Recente', '12 partidas']) assert.ok(full.html.includes(part), part);
  assert.equal(full.find('Cascadia. Última vez há 1 ano'), undefined, 'a game under «Recente» is not repeated under «Para jogar»');
  assert.ok(full.find('Brass. Nunca jogado'));
  const nothing = await renderHome({ library: [owned('a', 'Azul')], playedGames: [{ gameId: 'a', gameName: 'Azul', timesPlayed: 1, lastPlayedAt: recentDay }], recent: [played] });
  assert.ok(!nothing.html.includes('Para jogar'), 'no empty section');
});

test('the highlight: a session happening now first, registering inside it', async () => {
  const r = await renderHome({ reviewCount: 3, recent: [played], sessions: [session('live', 'Active', { location: 'Casa da Ana', startDate: '2026-10-07T09:49:00',
    players: [accepted, { userId: 'other', status: 1 }, { userId: 'x', status: 'Pending' }], matches: [{}, {}] }), session('inv', 'Upcoming', { players: [pending] })] });
  assert.ok(r.html.includes('A decorrer') && r.html.includes('Session live') && r.html.includes('2 confirmados') && r.html.includes('Casa da Ana'));
  r.press('Registar partida aqui');
  assert.deepEqual(r.routes[0], { pathname: '/games/sessions/register', params: { sessionId: 'live' } });
  assert.ok(r.html.includes('Para ti') && r.html.includes('Convite: Session inv') && r.html.includes('3 partidas por avaliar'), 'the rest waits under «Para ti»');
});

test('the highlight: else an invitation, the nearest deadline first, answered in place', async () => {
  const later = session('later', 'Upcoming', { players: [pending], effectiveDeadline: '2026-12-30T10:00:00Z' });
  const soon = session('soon', 'Upcoming', { players: [pending], effectiveDeadline: '2026-12-20T10:00:00Z', responseDeadline: '2026-12-20T10:00:00Z', location: 'Clube' });
  const r = await renderHome({ sessions: [later, soon], recent: [played] });
  assert.ok(r.html.includes('Convite de Ana') && r.html.includes('Session soon') && r.html.includes('Responde até'));
  r.press('Vou a Session soon');
  await new Promise(res => setImmediate(res));
  assert.deepEqual(r.calls.find(c => c[0] === 'respondInvite'), ['respondInvite', 'soon', true]);
  assert.ok(r.html.includes('Convite: Session later'), 'the other invitation under «Para ti»');
  const finished = await renderHome({ sessions: [session('old', 'Closed', { players: [pending] }), session('cancel', 'Cancelled', { players: [pending] })], recent: [played] });
  assert.ok(!finished.html.includes('Convite de'), 'finished or cancelled sessions are not invitations');
});

test('E8-01: when invitations or ratings could not be checked, Início says so instead of «Tudo em dia» or «Começa aqui»', async () => {
  const offline = { isAxiosError: true, code: 'ERR_NETWORK' };
  for (const options of [{ ratingsFailure: offline, recent: [played] }, { sessionsFailure: offline, recent: [] }]) {
    const r = await renderHome(options);
    assert.ok(r.html.includes('Sem ligação: não foi possível ver os teus convites e avaliações.'));
    assert.ok(!r.html.includes('Tudo em dia.') && !r.html.includes('Começa aqui'));
  }
  const other = await renderHome({ ratingsFailure: { isAxiosError: true, response: { status: 500 } }, recent: [played] });
  assert.ok(other.html.includes('Não foi possível ver os teus convites e avaliações.') && !other.html.includes('Sem ligação'));
  // Something to do still wins: the matches to rate are known even if the sessions failed.
  const known = await renderHome({ sessionsFailure: offline, reviewCount: 2, recent: [played] });
  assert.ok(known.html.includes('2 partidas por avaliar'));
});

test('the highlight: else the matches to rate, opening the most recent; then «Tudo em dia»', async () => {
  const r = await renderHome({ reviewCount: 2, latestToRate: { id: 'm9', gameName: 'Azul', matchDate: '2026-12-06T20:00:00Z' }, recent: [played] });
  assert.ok(r.html.includes('2 partidas por avaliar') && r.html.includes('A mais recente: Azul'));
  r.press('Avaliar agora');
  assert.deepEqual(r.routes[0], { pathname: '/games/matches/[id]/journal', params: { id: 'm9' } });
  const clear = await renderHome({ recent: [played] });
  assert.ok(clear.html.includes('Tudo em dia.') && !clear.html.includes('Para ti'));
});

test('friend requests wait under «Para ti» and open the requests page', async () => {
  const r = await renderHome({ requests: 2, recent: [played] });
  r.press('2 pedidos de amizade');
  assert.equal(r.routes[0], '/friends/requests');
});

test('«A seguir»: my sessions from today on, soonest first, undated last, with a link to all', async () => {
  const day = d => new Date(Date.now() + d * 86400000).toISOString();
  const r = await renderHome({ recent: [played], sessions: [
    session('c', 'Upcoming', { organizerId: 'me', scheduledStartDate: day(3) }), session('a', 'Upcoming', { players: [accepted], scheduledStartDate: day(1), acceptedGuestCount: 2 }),
    session('n', 'Upcoming', { organizerId: 'me' }), session('past', 'Upcoming', { organizerId: 'me', scheduledStartDate: day(-2) }), session('notmine', 'Upcoming', {})] });
  const order = ['Session a', 'Session c'].map(x => r.html.indexOf(x));
  assert.ok(order[0] > 0 && order[0] < order[1]);
  assert.ok(!r.html.includes('Session past') && !r.html.includes('Session notmine') && !r.html.includes('Session n<'), 'two shown; undated after');
  r.press('Todas (3)'); assert.deepEqual(r.routes.at(-1), { pathname: '/(app)/(tabs)/(play)/play', params: { area: 'sessions', sessionsTab: 'Upcoming' } });
});

test('«Recente» shows matches as the history does, opens them; the year is one line to Estatísticas', async () => {
  const r = await renderHome({ recent: [played], year });
  assert.ok(r.html.includes('Wingspan') && r.html.includes('Recente'));
  r.press(r.buttons.find(b => (b.accessibilityLabel || '').startsWith('Wingspan')).accessibilityLabel);
  assert.deepEqual(r.routes[0], { pathname: '/games/matches/[id]', params: { id: 'm1' } });
  assert.ok(r.html.includes('12 partidas · 5 vitórias'));
  r.press('2026: 12 partidas · 5 vitórias: Estatísticas'.replace(/^\d{4}/, String(new Date().getFullYear())));
  assert.equal(r.routes.at(-1), '/statistics');
  const none = await renderHome({ recent: [played], year: { ...year, matches: 0 } });
  assert.ok(!none.html.includes('Estatísticas'), 'no year line without matches this year');
});

test('a failed recent list is said with retry and never taken as a new account', async () => {
  const r = await renderHome({ recent: null, recentError: true });
  assert.ok(!r.html.includes('Começa aqui'));
  r.press('Não foi possível carregar a última partida.');
  assert.ok(r.calls.some(c => c[0] === 'recent'));
});

test('returning to Início refreshes everything quietly; the first visit only loads friend requests', async () => {
  const r = await renderHome({ recent: [played] });
  r.focusEffects.at(-1)();
  assert.deepEqual(r.calls.map(c => c[0]), ['requests']);
  r.focusEffects.at(-1)();
  await new Promise(res => setImmediate(res));
  for (const call of ['year', 'sessions', 'ratings', 'recent', 'requests']) assert.ok(r.calls.some(c => c[0] === call), call);
});
