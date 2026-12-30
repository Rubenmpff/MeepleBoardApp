// Phases 5–6: the responsive library (columns as many as fit, filters beside the games on a wide landscape, the
// navigation rail), the weight filter and the cards, and «Escolher um jogo» (requirements apart from preferences,
// ranked suggestions with reasons, adjustments when nothing fits; fixed rules, no AI). Test-only data.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const SHEET = 'src/features/library/components/ChooseToPlaySheet.tsx';
const DAY = 86400000, now = Date.now();
const ago = days => new Date(now - days * DAY).toISOString();
const e = (id, extra = {}) => ({ gameId: id, gameName: extra.name ?? id, status: 1, timesPlayed: 0, minPlayers: 2, maxPlayers: 4, maxPlayTime: 45, ...extra });
const games = [
  e('crew', { name: 'The Crew', minPlayers: 2, maxPlayers: 5, maxPlayTime: 20, isCooperative: true, averageWeight: 1.98, averageRating: 7.8, timesPlayed: 21, lastPlayedAt: ago(100) }),
  e('azul', { name: 'Azul', maxPlayTime: 45, averageWeight: 1.77, averageRating: 7.7, timesPlayed: 7, lastPlayedAt: ago(200) }),
  e('brass', { name: 'Brass', maxPlayTime: 120, averageWeight: 3.87, averageRating: 8.6 }),
  e('spirit', { name: 'Spirit Island', minPlayers: 1, maxPlayTime: 120, isCooperative: true, averageWeight: 4.07, averageRating: 8.3, timesPlayed: 3, lastPlayedAt: ago(10) }),
  e('nodata', { name: 'No data', minPlayers: undefined, maxPlayers: undefined, maxPlayTime: undefined }),
  e('exp', { name: 'An expansion', isExpansion: true }),
  e('wish', { name: 'A wish', status: 3 }),
];
const host = () => renderNative(SHEET, 'ChooseToPlaySheet', { visible: false, entries: [], criteria: {}, onChangeCriteria() {}, onOpen() {}, onClose() {} });

test('requirements leave games out (unknown data counted apart); preferences only reorder; ties by BGG, then longest unplayed', async () => {
  const h = await host();
  const r = h.load('src/features/library/utils/recommend.ts');
  const all = r.recommend(games, {}, now);
  assert.equal(all.pool, 5, 'only games you have, never an expansion or a wish');
  assert.deepEqual(all.suggestions.map(s => s.entry.gameId), ['brass', 'spirit', 'crew', 'azul', 'nodata'], 'by BGG rating when nothing is preferred');
  const four = r.recommend(games, { players: 4, maxMinutes: 60 }, now);
  assert.deepEqual(four.suggestions.map(s => s.entry.gameId), ['crew', 'azul']);
  assert.equal(four.unknown, 1, 'the game without players or time is not guessed');
  const coop = r.recommend(games, { players: 4, maxMinutes: 60, mode: 'cooperative', history: 'stale' }, now);
  assert.deepEqual(coop.suggestions.map(s => [s.entry.gameId, s.score]), [['crew', 1], ['azul', 1]], 'a preference never leaves a game out');
  const light = r.recommend(games, { weight: 'heavy' }, now);
  assert.deepEqual(light.suggestions.slice(0, 2).map(s => s.entry.gameId), ['brass', 'spirit']);
  assert.equal(r.recommend(games, { players: 6 }, now).suggestions.length, 0, '6+ needs a game for six or more');
  assert.deepEqual(r.pageOf([1, 2, 3, 4, 5], 1), [4, 5]); assert.deepEqual(r.pageOf([1, 2, 3, 4, 5], 2), [1, 2, 3], '«Outras 3» starts again after the last');
});

test('nothing fits: one requirement changed at a time, the nearest first, each with its count; never applied on its own', async () => {
  const h = await host();
  const r = h.load('src/features/library/utils/recommend.ts');
  const c = { players: 3, maxMinutes: 15 };
  assert.equal(r.recommend(games, c, now).suggestions.length, 0);
  const fixes = r.adjustments(games, c);
  assert.deepEqual(fixes, [{ kind: 'time', value: 30, count: 1 }, { kind: 'anyTime', count: 4 }], 'changing the players alone would not help, so it is not offered');
  assert.deepEqual(r.applyAdjustment(c, fixes[0]), { players: 3, maxMinutes: 30 });
  assert.deepEqual(c, { players: 3, maxMinutes: 15 }, 'the criteria object is never changed in place');
  assert.deepEqual(r.adjustments(games, { players: 6, maxMinutes: 30 }), [{ kind: 'players', value: 5, count: 1 }]);
});

test('weight bands and the weight filter; unknown weight is left out and said', async () => {
  const h = await host();
  const c = h.load('src/features/library/utils/collectionHelpers.ts');
  assert.deepEqual([1.3, 1.99, 2, 2.99, 3, 4.07, 0, null].map(c.weightBand), ['light', 'light', 'medium', 'medium', 'heavy', 'heavy', null, null]);
  const owned = games.filter(g => g.status === 1);
  assert.deepEqual(c.applyFilters(owned, { weights: ['heavy'] }).map(g => g.gameId), ['brass', 'spirit']);
  assert.equal(c.countActiveFilters({ weights: ['light', 'heavy'] }), 1);
  assert.equal(c.unknownForFilters(owned, { weights: ['light'] }), 2, 'the two games without a BGG weight');
  const chips = h.load('src/features/library/components/ActiveFilterChips.tsx');
  const changes = [];
  const items = chips.activeFilterItems({ weights: ['light', 'heavy'] }, f => changes.push(f), key => ({ 'ui.weight_light': 'Leve', 'ui.weight_heavy': 'Pesado', 'ui.tagsOr': ' ou ' })[key] ?? key);
  assert.equal(items[0].label, 'Leve ou Pesado'); items[0].onRemove(); assert.equal(changes[0].weights, undefined);
});

test('the sheet: requirements apart from preferences, each with «Indiferente»/«Sem limite»; three suggestions with reasons', async () => {
  const changes = [], opened = [];
  const r = await renderNative(SHEET, 'ChooseToPlaySheet', { visible: true, entries: games, criteria: { players: 4, maxMinutes: 60 }, onChangeCriteria: c => changes.push(c), onOpen: g => opened.push(g.gameId), onClose() {} });
  assert.match(r.html, /Tem de ser[\s\S]*Um jogo que não cumpra fica de fora[\s\S]*De preferência[\s\S]*Sobe na lista, mas não exclui nenhum jogo/);
  for (const label of ['Quantos somos: Indiferente', 'Tempo que temos: Sem limite', 'Modo: Indiferente', 'Peso: Indiferente', 'Histórico: Indiferente', 'Quantos somos: 6+'])
    assert.ok(r.controls.some(c => c.accessibilityLabel === label), label);
  await r.press('Tempo que temos: Sem limite');
  assert.deepEqual(changes.at(-1), { players: 4, maxMinutes: undefined });
  await r.press('Modo: Cooperativo');
  assert.deepEqual(changes.at(-1), { players: 4, maxMinutes: 60, mode: 'cooperative' });
  await r.press('Ver sugestões · 2 jogos servem');
  const results = await renderNative(SHEET, 'ChooseToPlaySheet', { visible: true, entries: games, criteria: { players: 4, maxMinutes: 60, mode: 'cooperative' }, onChangeCriteria() {}, onOpen: g => opened.push(g.gameId), onClose() {} },
    { states: { step: 'results' } });
  assert.match(results.html, /2 jogos da tua coleção servem/);
  assert.ok(results.controls.some(c => c.accessibilityLabel === '1. The Crew. Para 2–5 · 20 min · cooperativo · não jogas há 3 meses'));
  assert.ok(results.controls.some(c => c.accessibilityLabel === '2. Azul. Para 2–4 · 45 min · não é cooperativo · não jogas há 6 meses'), 'what a preference missed is said');
  assert.match(results.html, /1 jogo ficou de fora por não ter jogadores ou duração conhecidos/);
  assert.match(results.html, /Regras fixas, sem sorteio nem IA/);
  assert.equal(results.controls.some(c => c.accessibilityLabel === 'Outras 3'), false, 'no «Outras 3» with only two');
  await results.press('Ver The Crew');
  assert.deepEqual(opened, ['crew']);
});

test('the sheet: nothing fits says so and offers the adjustments; tapping one is the only way the criteria change', async () => {
  const changes = [];
  const r = await renderNative(SHEET, 'ChooseToPlaySheet', { visible: true, entries: games, criteria: { players: 3, maxMinutes: 15 }, onChangeCriteria: c => changes.push(c), onOpen() {}, onClose() {} },
    { states: { step: 'results' } });
  assert.match(r.html, /Nenhum jogo cumpre tudo/); assert.match(r.html, /Os critérios ficam como escolheste/);
  assert.equal(changes.length, 0, 'nothing changed by itself');
  await r.press('Aceitar até 30 min. 1 jogo');
  assert.deepEqual(changes, [{ players: 3, maxMinutes: 30 }]);
  assert.ok(r.controls.some(c => c.accessibilityLabel === 'Sem limite de tempo. 4 jogos'));
  const empty = await renderNative(SHEET, 'ChooseToPlaySheet', { visible: true, entries: [], criteria: {}, onChangeCriteria() {}, onOpen() {}, onClose() {} }, { states: { step: 'results' } });
  assert.match(empty.html, /Ainda não tens jogos para escolher/);
});

test('wide screens: criteria and suggestions side by side, the list following each change', async () => {
  const r = await renderNative(SHEET, 'ChooseToPlaySheet', { visible: true, entries: games, criteria: { players: 4 }, onChangeCriteria() {}, onOpen() {}, onClose() {} }, { width: 1180, height: 820 });
  assert.match(r.html, /Tem de ser/); assert.match(r.html, /servem/);
  assert.ok(r.controls.some(c => c.accessibilityLabel === 'Outras 3'), 'four games fit: three shown and «Outras 3»');
});

test('responsive: columns are what fits, never fixed per device; the rail and the filters beside follow the width', async () => {
  const h = await host();
  const l = h.load('src/ui/layout.ts');
  assert.deepEqual([358, 812, 788, 1060].map(w => l.gridColumns(w)), [2, 5, 4, 6]);
  assert.equal(l.gridColumns(358, 1.4), 1, 'larger text, larger cards');
  assert.equal(l.gridColumns(100), 1);
  assert.deepEqual([[390, 844], [844, 390], [820, 1180], [1180, 820], [640, 360]].map(([w, hgt]) => l.sideRail(w, hgt)), [false, true, false, true, false]);
  const lib = 'src/features/library/screens/MyLibraryScreen.tsx';
  const library = [{ id: 'l1', gameId: 'g1', gameName: 'Azul', status: 1, game: { id: 'g1', averageWeight: 1.8, isCooperative: true } }];
  const wide = await renderNative(lib, 'default', {}, { library, width: 1180, height: 820 });
  assert.ok(wide.html.includes('Filtros da coleção') || wide.controls.some(c => c.accessibilityLabel === 'Peso: Leve'), 'the filters are on screen');
  assert.equal(wide.controls.some(c => /^Abrir filtros|^Filtros/.test(c.accessibilityLabel ?? '')), false, 'no sheet button when they are beside');
  const phone = await renderNative(lib, 'default', {}, { library });
  assert.equal(phone.controls.some(c => c.accessibilityLabel === 'Peso: Leve'), false, 'in a sheet on a phone');
  assert.match(phone.html, /Leve · Cooperativo/, 'the card says what kind of game it is');
});

test('Início\'s «Escolher um jogo» opens the chooser on the library; closing clears the request', async () => {
  const lib = 'src/features/library/screens/MyLibraryScreen.tsx';
  const library = [{ id: 'l1', gameId: 'g1', gameName: 'Azul', status: 1, game: { id: 'g1' } }];
  const r = await renderNative(lib, 'default', {}, { library, params: { choose: '1' } });
  assert.match(r.html, /Tem de ser/);
  const plain = await renderNative(lib, 'default', {}, { library });
  assert.doesNotMatch(plain.html, /Tem de ser/);
});
