// Phases 3–4: the BGG community's player-count recommendation (October rules, computed by the API), categories and
// mechanics in the library filters, the cards, «Escolher um jogo» and the game page. Votes as in the real BGG sample
// of 2026-12-29 (Catan, Codenames, Wingspan); never recomputed or guessed here.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const SHEET = 'src/features/library/components/ChooseToPlaySheet.tsx';
const e = (id, extra = {}) => ({ gameId: id, gameName: extra.name ?? id, status: 1, timesPlayed: 0, maxPlayTime: 60, ...extra });
const catan = e('catan', { name: 'Catan', minPlayers: 3, maxPlayers: 4, averageRating: 7.1, averageWeight: 2.28, bestPlayers: ['4'], recommendedPlayers: ['3', '4'],
  playerPollVotes: 2231, categories: ['Negotiation', 'Economic'], mechanics: ['Dice Rolling', 'Trading'] });
const codenames = e('codenames', { name: 'Codenames', minPlayers: 2, maxPlayers: 8, maxPlayTime: 15, averageRating: 7.5, averageWeight: 1.25,
  bestPlayers: ['6', '8'], recommendedPlayers: ['4', '5', '6', '7', '8', '8+'], playerPollVotes: 1477, categories: ['Party Game', 'Word Game'], mechanics: ['Communication Limits', 'Team-Based Game'] });
const wingspan = e('wingspan', { name: 'Wingspan', minPlayers: 1, maxPlayers: 5, averageRating: 8.0, averageWeight: 2.48, bestPlayers: ['3'], recommendedPlayers: ['1', '2', '3', '4'],
  playerPollVotes: 2204, categories: ['Animals', 'Card Game'], mechanics: ['Dice Rolling', 'Hand Management'] });
const fresh = e('fresh', { name: 'Fresh game', minPlayers: 2, maxPlayers: 4, averageRating: 9, bestPlayers: [], recommendedPlayers: [], playerPollVotes: 4, categories: ['Card Game'], mechanics: [] });
const old = e('old', { name: 'Not read yet', minPlayers: 2, maxPlayers: 5, averageRating: 6.5 });
const games = [catan, codenames, wingspan, fresh, old];
const host = () => renderNative(SHEET, 'ChooseToPlaySheet', { visible: false, entries: [], criteria: {}, onChangeCriteria() {}, onOpen() {}, onClose() {} });

test('reading the conclusions: «N+» counts, ranges as BGG writes them, too few votes is no conclusion', async () => {
  const p = (await host()).load('src/features/library/utils/playerFit.ts');
  assert.ok(p.covers(['4', '8+'], 9) && p.covers(['8+'], 12) && !p.covers(['8+'], 8), '«8+» is more than 8');
  assert.ok(p.covers(['4', '5'], 6, true) === false && p.covers(['6'], 6, true) && p.covers(['5+'], 6, true), '«6 or more»');
  assert.equal(p.formatCounts(['4', '5', '6', '7', '8', '8+']), '4–8+');
  assert.equal(p.formatCounts(['3', '4']), '3–4');
  assert.equal(p.formatCounts(['6', '8']), '6, 8');
  assert.equal(p.communityVerdict(catan, 4), 'best');
  assert.equal(p.communityVerdict(catan, 3), 'recommended');
  assert.equal(p.communityVerdict(catan, 2), null);
  assert.equal(p.hasPlayerVotes(fresh), false, '4 votes: nothing');
  assert.equal(p.hasPlayerVotes(old), false, 'not read: nothing');
  assert.deepEqual(p.playerFit(fresh, 3, 'best'), { fit: 'yes', byBox: true }, 'without votes the box decides, and it is said');
  assert.deepEqual(p.playerFit(catan, 3, 'best'), { fit: 'no', byBox: false });
  assert.deepEqual(p.playerFit(codenames, 9, 'recommended'), { fit: 'yes', byBox: false }, 'beyond the box when the community says «8+»');
});

test('library: «Vamos ser N» by box, recommended or best; categories and mechanics; counts of games judged by box or not read', async () => {
  const h = await host();
  const c = h.load('src/features/library/utils/collectionHelpers.ts');
  const ids = f => c.applyFilters(games, f).map(g => g.gameId);
  assert.deepEqual(ids({ playerCount: 4 }), ['catan', 'codenames', 'wingspan', 'fresh', 'old']);
  assert.deepEqual(ids({ playerCount: 4, playerLevel: 'recommended' }), ['catan', 'codenames', 'wingspan', 'fresh', 'old']);
  assert.deepEqual(ids({ playerCount: 4, playerLevel: 'best' }), ['catan', 'fresh', 'old'], 'the two without votes count by the box');
  assert.equal(c.judgedByBox(c.applyFilters(games, { playerCount: 4, playerLevel: 'best' }), { playerCount: 4, playerLevel: 'best' }), 2);
  assert.equal(c.judgedByBox(games, { playerCount: 4 }), 0, 'the box level judges everything by the box: nothing to say');
  assert.deepEqual(ids({ playerCount: 5, playerLevel: 'recommended' }), ['codenames', 'old'], '«5+» with the community: Codenames (5–8+), the unread game by its box');
  assert.deepEqual(ids({ mechanics: ['Dice Rolling'] }), ['catan', 'wingspan']);
  assert.deepEqual(ids({ categories: ['Card Game', 'Party Game'] }), ['codenames', 'wingspan', 'fresh'], 'any of the chosen');
  assert.deepEqual(ids({ categories: ['Card Game'], mechanics: ['Dice Rolling'] }), ['wingspan'], 'groups combine');
  assert.equal(c.countActiveFilters({ playerCount: 4, playerLevel: 'best', categories: ['A', 'B'], mechanics: ['C'] }), 3);
  assert.equal(c.unknownForFilters(games, { mechanics: ['Trading'] }), 1, 'the game not read from BGG yet');
  assert.deepEqual(c.termOptions(games, 'categories').slice(0, 2), [{ name: 'Card Game', count: 2 }, { name: 'Animals', count: 1 }], 'the most frequent first');
  const chips = h.load('src/features/library/components/ActiveFilterChips.tsx');
  const changes = [];
  const items = chips.activeFilterItems({ playerCount: 4, playerLevel: 'best', mechanics: ['Dice Rolling', 'Trading'] }, f => changes.push(f),
    (key, o) => ({ 'ui.playersCount': `${o?.range} jogadores`, 'ui.playerLevelChip_best': `Melhor com ${o?.n}`, 'ui.tagsOr': ' ou ' })[key] ?? key);
  assert.deepEqual(items.map(i => i.label), ['4 jogadores', 'Melhor com 4', 'Dice Rolling ou Trading']);
  items[0].onRemove(); assert.equal(changes[0].playerLevel, undefined, 'removing the count also drops its level');
  items[1].onRemove(); assert.deepEqual([changes[1].playerCount, changes[1].playerLevel], [4, undefined]);
});

test('the library receives weight, conclusions, categories and mechanics from the API (the weight was missing before)', async () => {
  const h = await host();
  const { adapt } = h.load('src/features/library/store/librarySlice.ts');
  const entry = adapt({ id: 'l1', gameId: 'catan', bggId: 13, gameName: 'Catan', status: 1, addedAt: '2026-01-01', averageWeight: 2.28,
    bestPlayers: ['4'], recommendedPlayers: ['3', '4'], playerPollVotes: 2231, categories: ['Negotiation'], mechanics: ['Trading'] });
  const c = h.load('src/features/library/utils/collectionHelpers.ts');
  const [merged] = c.buildCollectionEntries([entry], []);
  assert.equal(merged.averageWeight, 2.28, 'weight now reaches the weight filter and the chooser');
  assert.deepEqual([merged.bestPlayers, merged.recommendedPlayers, merged.playerPollVotes, merged.categories, merged.mechanics],
    [['4'], ['3', '4'], 2231, ['Negotiation'], ['Trading']]);
  const [played] = c.buildCollectionEntries([], [{ gameId: 'x', gameName: 'X', timesPlayed: 2, inLibrary: false, averageWeight: 3.1, playerPollVotes: 50, bestPlayers: ['2'] }]);
  assert.equal(played.averageWeight, 3.1); assert.deepEqual(played.bestPlayers, ['2']);
});

test('«Escolher um jogo»: the level is a requirement, the community breaks ties before the BGG rating, categories and mechanics only reorder', async () => {
  const r = (await host()).load('src/features/library/utils/recommend.ts');
  // Wingspan has the best BGG rating, but for 4 the community says «Melhor» for Catan and only «Recomendado» for Wingspan.
  const four = r.recommend(games, { players: 4 });
  assert.deepEqual(four.suggestions.slice(0, 3).map(s => s.entry.gameId), ['catan', 'wingspan', 'codenames'], '«Melhor» first; the two «Recomendado» by BGG rating');
  assert.equal(four.byBox, 0);
  const best = r.recommend(games, { players: 4, playersLevel: 'best' });
  assert.deepEqual(best.suggestions.map(s => s.entry.gameId), ['catan', 'fresh', 'old']);
  assert.equal(best.byBox, 2, 'said on the screen');
  assert.ok(best.suggestions.filter(s => s.entry.gameId !== 'catan').every(s => s.reason.some(p => p.kind === 'byBox') && !s.reason.some(p => p.kind === 'community')),
    'each game without enough votes says it is here by its box, never as «melhor»');
  assert.ok(!best.suggestions[0].reason.some(p => p.kind === 'byBox'), 'a confirmed one does not');
  const reason = best.suggestions[0].reason.find(p => p.kind === 'community');
  assert.deepEqual(reason, { kind: 'community', verdict: 'best', players: 4, votes: 2231 });
  const prefer = r.recommend(games, { mechanics: ['Dice Rolling'], categories: ['Card Game'] });
  assert.deepEqual(prefer.suggestions.map(s => [s.entry.gameId, s.score]).slice(0, 3), [['wingspan', 2], ['fresh', 1], ['catan', 1]], 'a preference never leaves a game out');
  assert.equal(prefer.suggestions.length, 5);
  assert.deepEqual(prefer.suggestions[0].reason.find(p => p.kind === 'terms'), { kind: 'terms', names: ['Card Game', 'Dice Rolling'] });
  // Nothing fits «Melhor com 2»: accept recommended, or the box.
  const none = { players: 2, playersLevel: 'best', maxMinutes: 15 };
  assert.equal(r.recommend([catan, codenames, wingspan], none).suggestions.length, 0);
  const fixes = r.adjustments([catan, codenames, wingspan], none);
  assert.deepEqual(fixes.filter(a => a.kind === 'level'), [{ kind: 'level', value: 'box', count: 1 }], '«recommended» gives the same nothing; the box gives Codenames');
  assert.deepEqual(r.applyAdjustment(none, fixes.find(a => a.kind === 'level')), { players: 2, playersLevel: undefined, maxMinutes: 15 });
  assert.deepEqual(r.applyAdjustment({ players: 3, playersLevel: 'best' }, { kind: 'level', value: 'recommended', count: 2 }), { players: 3, playersLevel: 'recommended' });
  assert.equal(r.hasCriteria({ categories: [] }), false);
});

test('the chooser sheet: «Como contar os jogadores» once a count is chosen, categories and mechanics as preferences, the vote in the reason', async () => {
  const changes = [];
  const sheet = await renderNative(SHEET, 'ChooseToPlaySheet', { visible: true, entries: games, criteria: { players: 4 }, onChangeCriteria: c => changes.push(c), onOpen() {}, onClose() {} });
  for (const label of ['Como contar os jogadores: Cabe na caixa', 'Como contar os jogadores: Recomendado', 'Como contar os jogadores: Melhor', 'Categorias (BGG): Card Game', 'Mecânicas (BGG): Dice Rolling'])
    assert.ok(sheet.controls.some(c => c.accessibilityLabel === label), label);
  await sheet.press('Como contar os jogadores: Melhor');
  assert.deepEqual(changes.at(-1), { players: 4, playersLevel: 'best' });
  await sheet.press('Quantos somos: Indiferente');
  assert.deepEqual(changes.at(-1), { players: undefined, playersLevel: undefined }, 'no count, no level');
  const none = await renderNative(SHEET, 'ChooseToPlaySheet', { visible: true, entries: games, criteria: {}, onChangeCriteria() {}, onOpen() {}, onClose() {} });
  assert.ok(!none.controls.some(c => /Como contar os jogadores/.test(c.accessibilityLabel ?? '')), 'hidden without a count');
  const results = await renderNative(SHEET, 'ChooseToPlaySheet', { visible: true, entries: games, criteria: { players: 4, playersLevel: 'best' }, onChangeCriteria() {}, onOpen() {}, onClose() {} },
    { states: { step: 'results' } });
  assert.ok(results.controls.some(c => c.accessibilityLabel === '1. Catan. Para 3–4 · melhor com 4 · 2231 votos BGG · 60 min · nunca jogado'), results.controls.map(c => c.accessibilityLabel).join('\n'));
  assert.match(results.html, /2 jogos sem votos BGG suficientes contam pela caixa/);
  assert.ok(results.controls.some(c => c.accessibilityLabel === '2. Fresh game. Para 2–4 · sem votos BGG suficientes: pela caixa · 60 min · nunca jogado'), 'the box, said per game');
});

test('cards: «Melhor com N» or «Recomendado com N» for the count chosen; nothing without a count or without enough votes', async () => {
  const card = 'src/features/library/components/CollectionGridCard.tsx';
  const props = entry => ({ entry, onPress() {}, onPrimaryAction() {}, players: 4 });
  assert.match((await renderNative(card, 'CollectionGridCard', props(catan))).html, /Melhor com 4/);
  assert.match((await renderNative(card, 'CollectionGridCard', props(wingspan))).html, /Recomendado com 4/);
  assert.doesNotMatch((await renderNative(card, 'CollectionGridCard', props(fresh))).html, /(Melhor|Recomendado) com|Pela caixa/);
  const byBox = (await renderNative(card, 'CollectionGridCard', { ...props(fresh), playerLevel: 'best' })).html;
  assert.match(byBox, /Pela caixa/); assert.doesNotMatch(byBox, /(Melhor|Recomendado) com/, 'filtered by «Melhor» without votes: «Pela caixa», never a confirmation');
  assert.doesNotMatch((await renderNative(card, 'CollectionGridCard', { ...props(old), playerLevel: 'recommended' })).html, /(Melhor|Recomendado) com/);
  assert.doesNotMatch((await renderNative(card, 'CollectionGridCard', { ...props(catan), players: undefined })).html, /(Melhor|Recomendado) com/);
  const row = await renderNative('src/features/library/components/CollectionListItem.tsx', 'CollectionListItem', { entry: codenames, onPress() {}, onPrimaryAction() {}, players: 5 });
  assert.match(row.html, /Melhor com 5\+/, '«5 or more»: Codenames is best with 6 and 8');
});

test('library filters: the level appears with a count, categories and mechanics come from the games', async () => {
  const changes = [];
  const r = await renderNative('src/features/library/components/CollectionFiltersSheet.tsx', 'CollectionFilterOptions', { value: { playerCount: 4, playerLevel: 'recommended' }, onChange: f => changes.push(f), entries: games });
  assert.match(r.html, /Segundo os votos da comunidade BGG. Um jogo sem votos suficientes conta pela caixa./);
  for (const label of ['Como contar os jogadores: Recomendado', 'Categorias (BGG): Card Game', 'Mecânicas (BGG): Trading']) assert.ok(r.controls.some(c => c.accessibilityLabel === label), label);
  assert.doesNotMatch(r.html, /Ver todas/, 'six categories: all shown');
  const many = games.map((g, i) => ({ ...g, categories: [`Cat ${i}a`, `Cat ${i}b`] }));
  const long = await renderNative('src/features/library/components/CollectionFiltersSheet.tsx', 'CollectionFilterOptions', { value: { categories: ['Cat 4b'] }, onChange() {}, entries: many });
  assert.match(long.html, /Ver todas \(10\)/, 'ten categories: the first eight and «Ver todas»');
  assert.ok(long.controls.some(c => c.accessibilityLabel === 'Categorias (BGG): Cat 4b'), 'a chosen one stays visible');
  await r.press('Como contar os jogadores: Cabe na caixa');
  assert.equal(changes.at(-1).playerLevel, undefined);
  await r.press('Mecânicas (BGG): Trading');
  assert.deepEqual(changes.at(-1).mechanics, ['Trading']);
  const none = await renderNative('src/features/library/components/CollectionFiltersSheet.tsx', 'CollectionFilterOptions', { value: {}, onChange() {}, entries: games });
  assert.ok(!none.controls.some(c => /Como contar os jogadores/.test(c.accessibilityLabel ?? '')));
});

test('game page: box, «Melhor com», «Recomendado com» and the votes; «not enough votes» said; nothing for a game not read yet; BGG terms', async () => {
  const COMP = 'src/features/games/catalog/components/GameBggCommunity.tsx';
  const game = { id: 'g', name: 'Codenames', minPlayers: 2, maxPlayers: 8, bestPlayers: ['6', '8'], recommendedPlayers: ['4', '5', '6', '7', '8', '8+'], playerPollVotes: 1477,
    playerVotes: [{ players: '6', best: 1130, recommended: 233, notRecommended: 15 }, { players: '8+', best: 161, recommended: 495, notRecommended: 357 }, { players: '1', best: 1, recommended: 2, notRecommended: 3 }],
    categories: ['Party Game', 'Word Game'], mechanics: ['Communication Limits'], designers: ['Vlaada Chvátil'], publishers: Array.from({ length: 8 }, (_, i) => `Publisher ${i + 1}`) };
  const r = await renderNative(COMP, 'GamePlayerCommunity', { game });
  assert.match(r.html, /Número de jogadores[\s\S]*Na caixa[\s\S]*2–8[\s\S]*Melhor com[\s\S]*6, 8[\s\S]*Recomendado com[\s\S]*4–8\+[\s\S]*1477 votos na comunidade BGG/);
  const table = await renderNative(COMP, 'VoteTable', { votes: game.playerVotes });
  assert.match(table.html, /1130 · 233 · 15[\s\S]*161 · 495 · 357[\s\S]*1 · 2 · 3 · poucos votos/);
  const few = await renderNative(COMP, 'GamePlayerCommunity', { game: { ...game, bestPlayers: [], recommendedPlayers: [], playerPollVotes: 4, playerVotes: [] } });
  assert.match(few.html, /ainda não tem votos suficientes para recomendar/);
  assert.doesNotMatch(few.html, /Melhor com/);
  assert.equal((await renderNative(COMP, 'GamePlayerCommunity', { game: { ...game, playerPollVotes: null } })).html.trim(), '');
  const terms = await renderNative(COMP, 'GameBggTerms', { game });
  assert.match(terms.html, /No BGG[\s\S]*Nomes originais do BGG, em inglês.[\s\S]*Categorias[\s\S]*Party Game · Word Game[\s\S]*Mecânicas[\s\S]*Autores[\s\S]*Vlaada Chvátil[\s\S]*Editoras[\s\S]*Publisher 6[\s\S]*Ver todas \(8\)/);
  assert.doesNotMatch(terms.html, /Publisher 7/, 'the first six, then «Ver todas»');
});
