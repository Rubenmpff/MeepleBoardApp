// One registration in three steps (Partida › Resultado › Detalhes) from every entry point; the quick registration no longer exists.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { renderNative } = require('./helpers/renderNative.cjs');

const form = 'src/features/games/matches/components/RegisterMatchForm.tsx';
const strip = 'src/features/games/matches/components/GameStrip.tsx';
const me = { id: 'me', userName: 'Author' };
const game = { id: 'game-a', name: 'Wingspan', minPlayers: 1, maxPlayers: 5, supportsSoloMode: true };
const players = [{ id: 'me', username: 'Author', score: '', isWinner: true }, { id: 'f1', username: 'Carla', score: '', isWinner: false }];
const unknown = { hours: '', minutes: '', method: 'Unknown', confirmed: false };
const review = { step: 2, selectedGame: game, playerState: players, duration: unknown, personalRating: 7 };
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const submitted = r => r.calls.filter(c => c[0] === 'submitMatch').map(c => c[1]);

test('every entry point uses the same three-step form; the quick registration is gone', () => {
  assert.ok(!fs.existsSync(path.join(__dirname, '..', 'src/features/games/matches/components/QuickRegister.tsx')));
  const entry = read('src/features/games/matches/components/MatchRegistration.tsx');
  assert.match(entry, /<RegisterMatchForm \{\.\.\.props\} \/>/);
  assert.doesNotMatch(entry, /useState|onExpand/);
});

test('Partida: your games most recently played first, one tap selects; nothing goes forward without a game', async () => {
  const library = [{ gameId: 'game-a', gameName: 'Wingspan', status: 1, lastPlayedAt: '2026-11-01' }, { gameId: 'game-b', gameName: 'Azul', status: 1, lastPlayedAt: '2026-12-01' }];
  const blank = await renderNative(form, 'default', { currentUser: me }, { library });
  assert.ok(blank.html.indexOf('Azul') < blank.html.indexOf('Wingspan'), 'most recently played first');
  assert.ok(blank.controls.some(c => c.accessibilityLabel === 'Continuar' && c.disabled), 'no game, no step forward');
  await blank.press('Azul');
  assert.equal(blank.updates.find(u => u[0] === 'selectedGame')[1].id, 'game-b');
  const search = await renderNative(form, 'default', { currentUser: me }, { library });
  await search.press('Procurar');
  assert.deepEqual(search.updates.find(u => u[0] === 'searching'), ['searching', true], '«Procurar» opens the catalogue search');
});

test('a game found by search that you do not own appears first in the strip, selected', async () => {
  const library = [{ gameId: 'game-b', gameName: 'Azul', status: 1, lastPlayedAt: '2026-12-01' }];
  const r = await renderNative(strip, 'default', { library, loading: false, failed: false, offline: false, onRetry() {}, selected: game, onPick() {} });
  assert.ok(r.html.indexOf('Wingspan') < r.html.indexOf('Azul'));
});

test('E8-01: a library that failed to load is not «Ainda não tens jogos»; offline is said and retry reloads it', async () => {
  const props = { library: [], loading: false, failed: true, offline: true, onRetry: () => retried.push(1), selected: null, onPick() {} };
  const retried = [];
  const failed = await renderNative(strip, 'default', props);
  const text = failed.html.replace(/<[^>]+>/g, ' ');
  assert.ok(!text.includes(failed.i18n.t('quick.noGames', { ns: 'matches' })));
  assert.ok(text.includes(failed.i18n.t('errors.network', { ns: 'common' })));
  await failed.press(failed.i18n.t('errors.network', { ns: 'common' }));
  assert.equal(retried.length, 1);
  const loading = await renderNative(strip, 'default', { ...props, failed: false, loading: true });
  assert.ok(!loading.html.includes(loading.i18n.t('quick.noGames', { ns: 'matches' })), 'loading claims nothing');
  const empty = await renderNative(strip, 'default', { ...props, failed: false });
  assert.ok(empty.html.includes(empty.i18n.t('quick.noGames', { ns: 'matches' })), 'a real empty library still says so');
});

test('a friend chosen on their profile is already a player, after you, never twice', async () => {
  const r = await renderNative(form, 'default', { currentUser: me, initialPlayers: [{ id: 'f1', userName: 'Carla' }, { id: 'me', userName: 'Author' }] },
    { states: { selectedGame: game }, friends: [{ id: 'f1', userName: 'Carla' }, { id: 'f2', userName: 'Miguel' }] });
  const { startingPlayers } = r.load('src/features/games/matches/utils/matchDraft.ts');
  assert.deepEqual(startingPlayers(me, [{ id: 'f1', userName: 'Carla' }, { id: 'me', userName: 'Author' }]).map(p => p.id), ['me', 'f1']);
  assert.ok(r.controls.some(c => /Carla/.test(c.accessibilityLabel || '') && (c.accessibilityState?.selected || c.accessibilityState?.checked)), 'Carla is chosen');
  assert.ok(!r.controls.some(c => /Miguel/.test(c.accessibilityLabel || '') && (c.accessibilityState?.selected || c.accessibilityState?.checked)));
});

test('Detalhes: duration needs a value or «Não sei», rating a value or «Avaliar depois»; nothing is sent otherwise', async () => {
  const noDuration = await renderNative(form, 'default', { currentUser: me }, { states: { ...review, duration: { hours: '', minutes: '', method: undefined, confirmed: false } } });
  await noDuration.press('Guardar partida');
  assert.equal(submitted(noDuration).length, 0);
  const noRating = await renderNative(form, 'default', { currentUser: me }, { states: { ...review, personalRating: undefined } });
  await noRating.press('Guardar partida');
  assert.equal(submitted(noRating).length, 0);
  const later = await renderNative(form, 'default', { currentUser: me }, { states: { ...review, personalRating: undefined, ratingDeferred: true } });
  await later.press('Guardar partida');
  assert.equal(submitted(later)[0].ratingDeferred, true);
  assert.equal(submitted(later)[0].durationMethod, 'Unknown');
});

test('Detalhes: date shown, place and the other optional fields collapsed until asked for', async () => {
  const r = await renderNative(form, 'default', { currentUser: me }, { states: review });
  assert.match(r.html, /Quando/);
  assert.doesNotMatch(r.html, /placeholder="[^"]*Casa/, 'the place field is inside «Detalhes opcionais»');
  assert.match(r.html, /Local, comentários, notas, etiquetas, fotografias/);
});

test('one idempotency key per form: the same in every attempt after a lost response', async () => {
  const r = await renderNative(form, 'default', { currentUser: me }, { states: { ...review, requestId: 'key-1' }, error: 'Sem ligação à Internet.' });
  await r.press('Guardar partida'); await r.press('Guardar partida');
  assert.deepEqual(submitted(r).map(p => p.clientRequestId), ['key-1', 'key-1']);
});

test('expansions: yours of this game first; their ids are sent', async () => {
  const picked = [];
  const chips = await renderNative('src/features/games/matches/components/ExpansionChips.tsx', 'default',
    { options: [{ id: 'e2', name: 'Oceania' }, { id: 'e1', name: 'Europa', bggId: 1 }], selected: [], owned: e => e.id === 'e1', onChange: n => picked.push(n) });
  assert.ok(chips.html.indexOf('Europa') < chips.html.indexOf('Oceania'), 'yours first');
  await chips.press('Europa'); assert.deepEqual(picked[0].map(e => e.id), ['e1']);
  const r = await renderNative(form, 'default', { currentUser: me }, { states: { ...review, selectedExpansions: [{ id: 'e1', name: 'Europa' }] } });
  assert.match(r.html, /com Europa/);
  await r.press('Guardar partida');
  assert.deepEqual(submitted(r)[0].expansionIds, ['e1']);
});
