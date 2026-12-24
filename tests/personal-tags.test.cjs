// 7.4 personal tags: private labels of the own collection, filtered with any (default) or all of the selected ones.
const test = require('node:test'), assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const sheet = 'src/features/library/components/CollectionFiltersSheet.tsx';
const library = 'src/features/library/screens/MyLibraryScreen.tsx';
const tags = [{ id: 't1', name: 'Festa', gameIds: ['a', 'b'] }, { id: 't2', name: 'A dois', gameIds: ['b'] }];
const entries = [{ gameId: 'a', gameName: 'A', timesPlayed: 0, tagIds: ['t1'] }, { gameId: 'b', gameName: 'B', timesPlayed: 0, tagIds: ['t1', 't2'] }, { gameId: 'c', gameName: 'C', timesPlayed: 0 }];

test('Tags filter any (default) or all, count as one filter, and forget tags that no longer exist', async () => {
  const r = await renderNative(sheet, 'CollectionFiltersSheet', { visible: true, filters: {}, entries, onApply() {}, onClose() {} }, { language: 'pt' });
  const h = r.load('src/features/library/utils/collectionHelpers.ts');
  assert.deepEqual(h.applyFilters(entries, { tagIds: ['t1', 't2'] }).map(e => e.gameId), ['a', 'b']);
  assert.deepEqual(h.applyFilters(entries, { tagIds: ['t1', 't2'], tagMatch: 'all' }).map(e => e.gameId), ['b']);
  assert.equal(h.countActiveFilters({ tagIds: ['t1', 't2'], tagMatch: 'all' }), 1);
  assert.deepEqual(h.withKnownTags({ tagIds: ['t1', 'gone'], tagMatch: 'all' }, ['t1']), { tagIds: ['t1'], tagMatch: undefined });
  const same = { tagIds: ['t1'] }; assert.equal(h.withKnownTags(same, ['t1']), same);
});

test('The way to combine tags appears only with more than one tag selected; any is the default', async () => {
  const one = await renderNative(sheet, 'CollectionFiltersSheet', { visible: true, filters: { tagIds: ['t1'] }, entries, tags, onApply() {}, onClose() {} }, { language: 'pt' });
  assert.ok(one.html.includes('Etiquetas') && one.html.includes('Festa'));
  assert.ok(!one.html.includes('Combinar etiquetas'));
  let applied;
  const two = await renderNative(sheet, 'CollectionFiltersSheet', { visible: true, filters: { tagIds: ['t1', 't2'] }, entries, tags, onApply: v => applied = v, onClose() {} }, { language: 'pt' });
  assert.ok(two.html.includes('Combinar etiquetas') && two.html.includes('Qualquer uma') && two.html.includes('Todas as selecionadas'));
  assert.ok(two.controls.some(c => c.accessibilityLabel === 'Ver 2 resultados'), 'any: both tagged games');
  assert.ok(two.controls.some(c => c.accessibilityLabel === 'Combinar etiquetas: Qualquer uma' && c.accessibilityState?.selected), 'any by default');
  const all = await renderNative(sheet, 'CollectionFiltersSheet', { visible: true, filters: { tagIds: ['t1', 't2'], tagMatch: 'all' }, entries, tags, onApply: v => applied = v, onClose() {} }, { language: 'pt' });
  assert.ok(all.controls.some(c => c.accessibilityLabel === 'Ver 1 resultado'), 'all: only the game with both');
  await all.press('Aplicar'); assert.deepEqual(applied, { tagIds: ['t1', 't2'], tagMatch: 'all' });
});

test('Without the own tags (a friend\'s collection) there is no tag filter at all', async () => {
  const r = await renderNative(sheet, 'CollectionFiltersSheet', { visible: true, filters: {}, entries, onApply() {}, onClose() {} }, { language: 'pt' });
  assert.ok(!r.html.includes('Etiquetas') && !r.html.includes('Gerir etiquetas'));
  const friends = require('node:fs').readFileSync('src/features/friends/screens/WhatCanWePlayScreen.tsx', 'utf8');
  assert.ok(!/tags=|usePersonalTags/.test(friends), 'the shared view never receives the personal tags');
});

test('The library shows applied tags as one removable chip, «A ou B» or «A e B»', async () => {
  const lib = [{ id: 'e1', gameId: 'a', gameName: 'A', status: 'Owned', timesPlayed: 0 }, { id: 'e2', gameId: 'b', gameName: 'B', status: 'Owned', timesPlayed: 0 }];
  const any = await renderNative(library, 'default', {}, { library: lib, personalTags: tags, states: { filters: { tagIds: ['t1', 't2'] } } });
  assert.ok(any.controls.some(c => c.accessibilityLabel === 'Retirar filtro: Festa ou A dois'));
  const all = await renderNative(library, 'default', {}, { library: lib, personalTags: tags, states: { filters: { tagIds: ['t1', 't2'], tagMatch: 'all' } } });
  assert.ok(all.controls.some(c => c.accessibilityLabel === 'Retirar filtro: Festa e A dois'));
});

test('Tags sheet for a game: ticks its tags, creates one, saves the selection; managing is in the same sheet', async () => {
  const file = 'src/features/library/components/PersonalTagsSheet.tsx';
  const calls = [];
  const props = { visible: true, tags, game: { id: 'a', name: 'A' }, onClose: () => calls.push('close'), onCreate: async n => ({ id: 'new', name: n, gameIds: [] }),
    onRename: async () => {}, onRemove: async () => {}, onSaveGame: async (...a) => calls.push(a) };
  const r = await renderNative(file, 'PersonalTagsSheet', props, { language: 'pt' });
  assert.ok(r.html.includes('Só tu vês as tuas etiquetas'));
  assert.ok(r.controls.some(c => c.accessibilityLabel === 'Festa' && c.accessibilityState?.selected), 'the game\'s tag is ticked');
  assert.ok(r.controls.some(c => c.accessibilityLabel === 'A dois' && !c.accessibilityState?.selected));
  await r.press('Guardar alterações');
  assert.deepEqual(calls[0], ['a', ['t1']]); assert.equal(calls[1], 'close');
  const manage = await renderNative(file, 'PersonalTagsSheet', { ...props, game: null }, { language: 'pt' });
  assert.ok(manage.html.includes('Gerir etiquetas') && manage.html.includes('2 jogos'));
});
