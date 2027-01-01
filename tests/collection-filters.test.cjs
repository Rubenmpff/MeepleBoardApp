// Stage 6.1 — Jogos e coleção: C1 common list pattern, C2 «Escolher o que jogar», C6 quick filters, C7 duration,
// D5 no registration on cards, BL01 registered value of «Tenho». Unknown data is never estimated.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const screen = 'src/features/library/screens/MyLibraryScreen.tsx';
const quick = 'src/features/library/components/CollectionQuickFilters.tsx';
const g = (id, name, extra = {}) => ({ id: 'e-' + id, gameId: id, gameName: name, status: 1, addedAt: '2026-01-01', game: { id, name, ...extra }, ...(extra.entry || {}) });
const library = [
  g('a', 'Azul', { minPlayers: 2, maxPlayers: 4, minPlayTime: 30, maxPlayTime: 45 }),
  g('b', 'Brass', { minPlayers: 2, maxPlayers: 4, minPlayTime: 60, maxPlayTime: 120, isCooperative: false }),
  g('c', 'Spirit Island', { minPlayers: 1, maxPlayers: 4, minPlayTime: 90, maxPlayTime: 180, isCooperative: true, supportsSoloMode: true }),
  g('d', 'Sem dados', {}),
  { ...g('w', 'Desejo', { minPlayers: 2, maxPlayers: 2, maxPlayTime: 20 }), status: 3 },
];
const helpers = async () => (await renderNative(quick, 'CollectionQuickFilters', { filters: {}, onChange() {}, showDuration: true })).load('src/features/library/utils/collectionHelpers.ts');

test('C7: duration tiers and a custom range use the catalogue time; games without it are left out and counted', async () => {
  const h = await helpers();
  const entries = h.buildCollectionEntries(library, []);
  const ids = f => h.applyFilters(entries, f).map(e => e.gameId).sort();
  assert.deepEqual(ids({ duration: { max: 30 } }), ['w']);
  assert.deepEqual(ids({ duration: { max: 60 } }), ['a', 'w'], 'the usual length is the catalogue maximum');
  assert.deepEqual(ids({ duration: { max: 120 } }), ['a', 'b', 'w']);
  assert.deepEqual(ids({ duration: { min: 121 } }), ['c'], 'more than 120 minutes');
  assert.deepEqual(ids({ duration: { min: 40, max: 120 } }), ['a', 'b']);
  assert.equal(h.unknownForFilters(entries, { duration: { max: 60 } }), 1, '«Sem dados» is counted, never estimated');
  assert.equal(h.countActiveFilters({ duration: { max: 60 }, playerCount: 2 }), 2);
  assert.deepEqual(ids({ duration: { max: 120 }, playerCount: 3, modes: ['solo', 'cooperative'] }), [], 'every group must match');
});

test('C2 → phase 6: the library opens «Escolher um jogo» over every game you have, with its own criteria', async () => {
  const r = await renderNative(screen, 'default', {}, { library, states: { filters: { duration: { max: 60 } }, choosing: true } });
  assert.match(r.html, /Tem de ser/); assert.match(r.html, /De preferência/);
  assert.ok(r.controls.some(c => /^Ver sugestões · \d+ jogos? serve/.test(c.accessibilityLabel ?? '')), 'the count of games that fit');
  const closed = await renderNative(screen, 'default', {}, { library });
  await closed.press('Escolher um jogo');
  assert.ok(closed.updates.some(([k, v]) => k === 'choosing' && v === true));
}); 

test('C6 quick filters toggle at once; selected chips show what is applied; duration only when the catalogue gives it', async () => {
  const changes = [];
  const r = await renderNative(quick, 'CollectionQuickFilters', { filters: { modes: ['solo'] }, onChange: f => changes.push(f), showDuration: true });
  for (const label of ['Vamos ser…', 'Duração', 'Cooperativo', 'Solo', 'Nunca jogado']) assert.ok(r.controls.some(c => c.accessibilityLabel === label), label);
  await r.press('Cooperativo'); assert.deepEqual(changes.at(-1).modes, ['solo', 'cooperative']);
  await r.press('Solo'); assert.equal(changes.at(-1).modes, undefined, 'tapping a selected one removes it');
  await r.press('Nunca jogado'); assert.equal(changes.at(-1).history, 'never');
  const without = await renderNative(quick, 'CollectionQuickFilters', { filters: {}, onChange() {}, showDuration: false });
  assert.equal(without.controls.some(c => c.accessibilityLabel === 'Duração'), false);
  const picked = await renderNative(quick, 'CollectionQuickFilters', { filters: { playerCount: 3, duration: { min: 121 } }, onChange() {}, showDuration: true });
  assert.ok(picked.controls.some(c => c.accessibilityLabel === 'Vamos ser 3')); assert.match(picked.html, /Mais de 120 min/);
});

test('C1 on the collection: count always shown, applied filters removable, what lacked data said; BL01 value of «Tenho»; D5', async () => {
  const all = await renderNative(screen, 'default', {}, { library });
  assert.match(all.html, /5 jogos/); assert.ok(all.controls.some(c => c.accessibilityLabel === 'Escolher um jogo'));
  assert.doesNotMatch(all.html, /Registar|Jogar novamente/, 'no registration on the cards');
  const priced = library.map((e, i) => i === 0 ? { ...e, pricePaid: 30 } : i === 1 ? { ...e, pricePaid: 0 } : e);
  const owned = await renderNative(screen, 'default', {}, { library: priced, states: { activeTab: 1 } });
  assert.match(owned.html, /Valor registado da coleção: .*30,00.*€.* · 2 jogos com preço \(1 a 0 €\) · 2 sem preço indicado/, 'only «Tenho»; 0 € is a known price, apart from unknown ones; the wish is not counted');
  const filtered = await renderNative(screen, 'default', {}, { library, states: { filters: { duration: { max: 60 }, minBggRating: 7, history: 'stale' } } });
  assert.ok(filtered.controls.some(c => c.accessibilityLabel === 'Retirar filtro: BGG 7+'), 'filters not in the quick row are removable chips');
  assert.ok(filtered.controls.some(c => c.accessibilityLabel === 'Até 60 min'), 'duration shows in its quick chip');
  const some = await renderNative(screen, 'default', {}, { library, states: { filters: { duration: { max: 60 } } } });
  assert.match(some.html, /2 de 5 jogos/); assert.match(some.html, /1 sem esta informação ficou de fora/);
});
