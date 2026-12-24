const test = require('node:test'), assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');

const quick = 'src/features/games/matches/components/QuickRegister.tsx';
const full = 'src/features/games/matches/components/RegisterMatchForm.tsx', full_ = full;
const me = { id: 'me', userName: 'Author' };
const game = { id: 'game-a', name: 'Wingspan', minPlayers: 1, maxPlayers: 5, supportsSoloMode: true };
const coop = { id: 'game-c', name: 'Pandemic', isCooperative: true, minPlayers: 2, maxPlayers: 4 };
const friends = [{ id: 'f1', userName: 'Carla', sharedMatchesCount: 3 }, { id: 'f2', userName: 'Miguel', sharedMatchesCount: 9 }];
const when = new Date('2026-12-05T20:30:00Z');
const draft = (extra = {}) => ({ game, mode: 'multiplayer', competitiveResult: 'Win', soloResult: 'none', teamResult: null, sharedVictoryAllowed: false, matchDate: when,
  players: [{ id: 'me', username: 'Author', isWinner: false }, { id: 'f1', username: 'Carla', isWinner: false }], ...extra });
const render = (states = {}, options = {}) => renderNative(quick, 'default', { currentUser: me, onExpand: d => expanded.push(d), ...options.props }, { friends, states, ...options });
let expanded = [];
const submitted = r => r.calls.filter(c => c[0] === 'submitMatch').map(c => c[1]);

test('shared rules: result, participants and request are the same for quick and full registration', async () => {
  const r = await renderNative(quick, 'default', { currentUser: me, onExpand() {} }, { friends });
  const rules = r.load('src/features/games/matches/utils/matchDraft.ts');
  const win = draft({ players: [{ id: 'me', username: 'A', isWinner: true }, { id: 'f1', username: 'C', isWinner: false }] });
  assert.deepEqual(rules.draftResult(win).resultPlayerIds, ['me']);
  assert.equal(rules.draftResult(win).outcomeFor('f1'), 'Loss');
  assert.equal(rules.draftProblem(draft()), 'selectWinner', 'a winner must be chosen; never computed');
  assert.equal(rules.draftProblem(draft({ competitiveResult: 'Draw', players: [{ id: 'me', isWinner: true }, { id: 'f1', isWinner: false }] })), 'twoDrawPlayers');
  assert.equal(rules.draftProblem(draft({ players: [{ id: 'me', isWinner: true }, { id: 'f1', isWinner: true }] })), 'sharedRequired', 'two winners need the shared victory');
  assert.equal(rules.draftProblem(draft({ players: [{ id: 'me', isWinner: false }] })), 'twoPlayers');
  assert.equal(rules.draftProblem(draft({ mode: 'solo', sessionId: 's1', players: [{ id: 'me' }] })), 'sessionNoSolo');
  assert.equal(rules.draftProblem(draft({ competitiveResult: 'Undefined' })), null, '«Não definido» is a valid answer');
  assert.equal(rules.draftProblem({ ...draft({ competitiveResult: 'Undefined' }), game: null }), 'game');
  assert.equal(rules.draftProblem(draft({ competitiveResult: 'Undefined', matchDate: new Date(Date.now() + 3600e3) })), 'date');
  const form = rules.quickForm(win);
  assert.equal(form.ratingDeferred, true); assert.equal(form.durationMethod, 'Pending'); assert.equal(form.scoresEnabled, false);
  assert.equal(form.personalRating, undefined); assert.equal(form.gameMode, 'COMPETITIVE'); assert.equal(form.result, 'Win');
  const request = r.load('src/features/games/matches/utils/mapMatchFormToRequest.ts').mapMatchFormToRequest(form);
  assert.equal(request.ratingDeferred, true); assert.equal(request.durationMethod, 'Pending'); assert.deepEqual(request.playerIds, ['me', 'f1']);
  assert.equal(request.winnerId, 'me'); assert.equal(request.personalRating, undefined);
});

test('quick registration shows your games, the people you play with most first, and saves in one tap', async () => {
  expanded = [];
  const library = [{ gameId: 'game-a', gameName: 'Wingspan', status: 0, lastPlayedAt: '2026-11-01' }, { gameId: 'game-b', gameName: 'Azul', status: 0, lastPlayedAt: '2026-12-01' }];
  const r = await render({ draft: draft({ players: [{ id: 'me', username: 'Author', isWinner: true }, { id: 'f1', username: 'Carla', isWinner: false }] }) },
    { library, createdMatch: { id: 'match-1' } });
  assert.ok(r.html.indexOf('Azul') < r.html.indexOf('Wingspan'), 'most recently played first');
  assert.ok(r.html.indexOf('Miguel') < r.html.indexOf('Carla'), 'friends you play with most first');
  assert.match(r.html, /Avalias depois/);
  await r.press('Guardar partida');
  const [payload] = submitted(r);
  assert.equal(payload.ratingDeferred, true); assert.equal(payload.durationMethod, 'Pending'); assert.equal(payload.scoresEnabled, false);
  assert.deepEqual(payload.resultPlayerIds, ['me']);
  assert.ok(r.calls.some(c => c[0] === 'toast' && c[1].text1 === 'Partida registada'));
  assert.deepEqual(r.routes.at(-1), ['replace', { pathname: '/games/matches/[id]', params: { id: 'match-1' } }], 'opens the saved match');
});

test('nothing is sent until the rules are met; the reason is said and the draft stays', async () => {
  const r = await render({ draft: draft() });
  await r.press('Guardar partida');
  assert.equal(submitted(r).length, 0);
  assert.deepEqual(r.updates.find(u => u[0] === 'problem'), ['problem', 'selectWinner']);
  assert.ok(!r.updates.some(u => u[0] === 'draft'), 'the draft is not touched');
});

test('several taps on Guardar send one request', async () => {
  const r = await render({ draft: draft({ competitiveResult: 'Undefined' }) }, { createdMatch: { id: 'm' } });
  await Promise.all([r.press('Guardar partida'), r.press('Guardar partida'), r.press('Guardar partida')]);
  assert.equal(submitted(r).length, 1);
});

test('a communication error is shown and everything chosen stays', async () => {
  const r = await render({ draft: draft({ competitiveResult: 'Undefined' }) }, { error: 'Sem ligação à Internet.' });
  assert.match(r.html, /Sem ligação à Internet\./);
  await r.press('Guardar partida');
  assert.equal(submitted(r).length, 1);
  assert.ok(!r.updates.some(u => u[0] === 'draft') && !r.routes.length, 'no reset, no navigation');
});

test('cooperative, solo and tie results follow the mode', async () => {
  let r = await render({ draft: draft({ game: coop, mode: 'cooperative', teamResult: 'loss' }) });
  assert.match(r.html, /Como correu\?/); assert.match(r.html, /Ganhámos/); assert.doesNotMatch(r.html, /Quem venceu\?/);
  await r.press('Guardar partida');
  assert.equal(submitted(r)[0].gameMode, 'COOPERATIVE'); assert.equal(submitted(r)[0].result, 'Loss');
  r = await render({ draft: draft({ mode: 'solo', soloResult: 'player_win' }) });
  assert.match(r.html, /Solo: jogaste só tu\./);
  await r.press('Guardar partida');
  const solo = submitted(r)[0];
  assert.equal(solo.isSoloGame, true); assert.deepEqual(solo.players.map(p => p.userId), ['me'], 'the friends chosen before stay out of a solo match');
  r = await render({ draft: draft({ competitiveResult: 'Draw', players: [{ id: 'me', username: 'Author', isWinner: true }, { id: 'f1', username: 'Carla', isWinner: true }] }) });
  await r.press('Guardar partida');
  assert.equal(submitted(r)[0].result, 'Draw'); assert.deepEqual(submitted(r)[0].resultPlayerIds, ['me', 'f1']);
});

test('«Pontos, duração e avaliação» and «Outro modo» continue in the full registration with the same draft', async () => {
  expanded = [];
  const r = await render({ draft: draft({ mode: 'solo', soloResult: 'draw' }) });
  await r.press('Pontos, duração e avaliação');
  await r.press('Outro modo');
  assert.equal(expanded.length, 2);
  // The whole draft: the friends chosen before solo come back if the mode changes in the full registration.
  assert.equal(expanded[0].soloResult, 'draw'); assert.deepEqual(expanded[0].players.map(p => p.id), ['me', 'f1']);
  const full = await renderNative('src/features/games/matches/components/RegisterMatchForm.tsx', 'default', { currentUser: me, initialDraft: expanded[0] }, { friends, captureEffects: true });
  for (const effect of full.effects) try { effect(); } catch { /* services not needed here */ }
  const solo = full.updates.filter(u => u[0] === 'playerState').map(u => typeof u[1] === 'function' ? u[1](expanded[0].players) : u[1]).at(-1);
  assert.deepEqual(solo.map(p => p.id), ['me'], 'in solo only you take part; the others wait for a change of mode');
});

test('the full registration resumes the draft at Resultado, without reapplying the catalogue mode', async () => {
  const d = draft({ players: [{ id: 'me', username: 'Author', isWinner: true }, { id: 'f1', username: 'Carla', isWinner: false }] });
  const r = await renderNative(full, 'default', { currentUser: me, initialDraft: d }, { friends });
  assert.match(r.html, /Carla/);
  assert.match(r.html, /Resultado/);
  assert.ok(!r.updates.length, 'no state reset on opening');
});

test('a session that is not active is explained by the full registration', async () => {
  expanded = [];
  const r = await render({}, { props: { sessionId: 's1' }, captureEffects: true, game: { id: 's1', status: 'Closed', players: [] } });
  for (const effect of r.effects) effect();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(expanded.length, 1);
});

test('one idempotency key per draft: the same in every attempt, kept into the full registration, new only for a new match', async () => {
  const rules = (await renderNative(quick, 'default', { currentUser: me, onExpand() {} }, { friends })).load('src/features/games/matches/utils/matchDraft.ts');
  const a = rules.emptyDraft(), b = rules.emptyDraft();
  assert.match(a.requestId, /^[0-9a-f-]{36}$/); assert.notEqual(a.requestId, b.requestId, 'each draft has its own key');
  const key = a.requestId;
  const failed = await render({ draft: draft({ competitiveResult: 'Undefined', requestId: key }) }, { error: 'Sem ligação à Internet.' });
  await failed.press('Guardar partida'); await failed.press('Guardar partida');
  assert.deepEqual(submitted(failed).map(p => p.clientRequestId), [key, key], 'a retry after a lost response sends the same key');
  assert.equal(failed.load('src/features/games/matches/utils/mapMatchFormToRequest.ts').mapMatchFormToRequest(submitted(failed)[0]).clientRequestId, key);
  const d = draft({ players: [{ id: 'me', username: 'Author', isWinner: true }, { id: 'f1', username: 'Carla', isWinner: false }], requestId: key });
  const full = await renderNative(full_, 'default', { currentUser: me, initialDraft: d }, { friends, states: { step: 2, duration: { hours: '', minutes: '', method: 'Unknown', confirmed: false }, personalRating: 7 } });
  await full.press('Guardar partida');
  assert.equal(full.calls.find(c => c[0] === 'submitMatch')[1].clientRequestId, key, 'the full registration keeps the quick draft key');
});

test('the same key with other data: the saved match is offered instead of a second one', async () => {
  const r = await render({ draft: draft({ competitiveResult: 'Undefined' }) }, { error: 'x', registerHook: { savedMatchId: 'saved-1' } });
  assert.match(r.html, /já ficou guardada antes, com outros dados/);
  await r.press('Abrir a partida guardada');
  assert.deepEqual(r.routes.at(-1), ['replace', { pathname: '/games/matches/[id]', params: { id: 'saved-1' } }]);
});

test('expansions: quick offers only yours of this game, keeps them into the full registration and sends their ids', async () => {
  const r = await render({ draft: draft({ competitiveResult: 'Undefined' }) }, { states2: {} });
  const chips = await renderNative('src/features/games/matches/components/ExpansionChips.tsx', 'default',
    { options: [{ id: 'e2', name: 'Oceania' }, { id: 'e1', name: 'Europa', bggId: 1 }], selected: [], owned: e => e.id === 'e1', onChange: n => picked.push(n) });
  const picked = [];
  assert.ok(chips.html.indexOf('Europa') < chips.html.indexOf('Oceania'), 'yours first');
  await chips.press('Europa'); assert.deepEqual(picked[0].map(e => e.id), ['e1']);
  const rules = r.load('src/features/games/matches/utils/matchDraft.ts');
  const d = draft({ competitiveResult: 'Undefined', expansions: [{ id: 'e1', name: 'Europa' }] });
  assert.deepEqual(rules.quickForm(d).expansionIds, ['e1']);
  expanded = [];
  const q = await render({ draft: d });
  await q.press('Pontos, duração e avaliação');
  assert.deepEqual(expanded[0].expansions, [{ id: 'e1', name: 'Europa' }]);
  const full = await renderNative(full_, 'default', { currentUser: me, initialDraft: { ...expanded[0], players: [{ id: 'me', username: 'Author', isWinner: false }, { id: 'f1', username: 'Carla', isWinner: false }] } },
    { friends, states: { step: 2, duration: { hours: '', minutes: '', method: 'Unknown', confirmed: false }, personalRating: 7 } });
  assert.match(full.html, /com Europa/);
  await full.press('Guardar partida');
  assert.deepEqual(full.calls.find(c => c[0] === 'submitMatch')[1].expansionIds, ['e1']);
});

test('E8-01: a library that failed to load is not «Ainda não tens jogos»; offline is said and retry reloads it', async () => {
  const props = { currentUser: me, onExpand() {} };
  const failed = await renderNative(quick, 'default', props, { library: [], error: 'Network Error', offline: true });
  const text = failed.html.replace(/<[^>]+>/g, ' ');
  assert.ok(!text.includes(failed.i18n.t('quick.noGames', { ns: 'matches' })));
  assert.ok(text.includes(failed.i18n.t('errors.network', { ns: 'common' })));
  await failed.press(failed.i18n.t('errors.network', { ns: 'common' }));
  assert.ok(failed.calls.some(c => c[0] === 'refetch'));
  const loading = await renderNative(quick, 'default', props, { library: [], loading: true });
  assert.ok(!loading.html.includes(loading.i18n.t('quick.noGames', { ns: 'matches' })), 'loading claims nothing');
  const empty = await renderNative(quick, 'default', props, { library: [] });
  assert.ok(empty.html.includes(empty.i18n.t('quick.noGames', { ns: 'matches' })), 'a real empty library still says so');
});
