// E8-02: writes to matches, sessions and campaigns make the screens that stay mounted reload on return — only then.
const test = require('node:test');
const assert = require('node:assert/strict');
const { renderNative, loadTs } = require('./helpers/renderNative.cjs');
const revision = loadTs('src/services/dataRevision.ts');

test('only successful writes to matches, sessions, campaigns and friend-ranking corrections change the play data', () => {
  const before = revision.currentRevision('play');
  const changes = [['post', '/matches'], ['patch', '/matches/m1/duration'], ['put', '/campaigns/matches/m1/journal'], ['post', '/session/s1/respond'],
    ['delete', '/campaigns/c1/matches/m1'], ['post', 'http://192.168.1.116:5099/MeepleBoard/matches'],
    ['post', '/friend-rankings/declarations/remove'], ['post', '/friend-rankings/matches/m1/correction']];
  for (const [method, url] of changes) revision.noteWrite(method, url);
  assert.equal(revision.currentRevision('play'), before + changes.length);
  for (const [method, url] of [['get', '/matches/m1'], ['patch', '/users/me/profile'], ['post', '/game/import/1'], ['post', '/friendships/x'], [undefined, '/matches']])
    revision.noteWrite(method, url);
  assert.equal(revision.currentRevision('play'), before + changes.length);
});

test('the game page reloads its ratings, history and campaigns on return, quietly', async () => {
  const r = await renderNative('src/features/games/catalog/screens/GameDetailsScreen.tsx', 'default', {}, { params: { id: 'g1' }, game: { id: 'g1', name: 'Wingspan' } });
  const [topic, reload] = r.reloadsOnReturn.at(-1);
  assert.equal(topic, 'play');
  const before = r.calls.length;
  reload();
  await new Promise(resolve => setTimeout(resolve, 0));
  const after = r.calls.slice(before).map(c => c[0]);
  for (const call of ['getById', 'getHistoryByGame', 'getByGame']) assert.ok(after.includes(call), call);
});

test('the campaign detail reloads on return; a failed reload keeps it on screen without an alert', async () => {
  const campaign = { id: 'c1', name: 'Campanha', status: 'Active', creatorId: 'me', members: [], matches: [], gameName: 'Wingspan' };
  const r = await renderNative('src/features/games/campaigns/screens/CampaignDetailScreen.tsx', 'default', {}, {
    params: { id: 'c1' }, states: { campaign, loading: false }, services: { getById: new Error('Network Error') } });
  const [topic, reload] = r.reloadsOnReturn.at(-1);
  assert.equal(topic, 'play');
  reload();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.ok(r.calls.some(c => c[0] === 'getById' && c[1] === 'c1'));
  assert.ok(!r.calls.some(c => c[0] === 'alert'), 'no alert');
  assert.ok(!r.updates.some(([key, value]) => key === 'loadError' && value === true), 'the campaign stays');
});

test('the library reloads the played games on return; the profile its year and ratings', async () => {
  const library = await renderNative('src/features/library/screens/MyLibraryScreen.tsx', 'default');
  const [topic, reload] = library.reloadsOnReturn.at(-1);
  assert.equal(topic, 'play');
  reload();
  assert.ok(library.calls.some(c => c[0] === 'refetchPlayed'));
  const profile = await renderNative('src/features/users/screens/ProfileHomeScreen.tsx', 'default');
  assert.equal(profile.reloadsOnReturn.at(-1)[0], 'play');
});

test('useReloadOnReturn: an unchanged return makes no request; a change reloads once; markFresh skips what the screen loaded itself', () => {
  const fs = require('node:fs'), path = require('node:path'), Module = require('node:module'), ts = require('typescript');
  const file = path.resolve('src/hooks/useReloadOnReturn.ts'), m = new Module(file);
  const focus = [], refs = [];
  let refIndex = 0;
  m.require = id => {
    if (id === 'react') return { useRef: initial => (refs[refIndex] ??= { current: initial }, refs[refIndex++]), useCallback: fn => fn };
    if (id === 'expo-router') return { useFocusEffect: callback => focus.push(callback) };
    if (id === '@/src/services/dataRevision') return revision;
    throw new Error('Unexpected dependency: ' + id);
  };
  m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file);
  let reloads = 0;
  const render = () => { refIndex = 0; return m.exports.useReloadOnReturn('play', () => { reloads++; }); };
  const markFresh = render();
  focus.at(-1)();
  assert.equal(reloads, 0, 'first view: the screen loads by itself');
  revision.noteWrite('post', '/matches');
  render(); focus.at(-1)();
  assert.equal(reloads, 1);
  render(); focus.at(-1)();
  assert.equal(reloads, 1, 'no second reload for the same change');
  revision.noteWrite('post', '/matches');
  markFresh();
  render(); focus.at(-1)();
  assert.equal(reloads, 1, 'already loaded by the screen');
});
