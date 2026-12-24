// DeviceTests only: 7.4 personal tags against the real API and SQL — private labels of the own collection. Limits and
// duplicates, tags only on games of the own collection, any/all filtering with the app's helpers, rename and delete,
// nothing ever reaches friends (public collection, friend owners, profile), statistics or rankings, removing a game
// takes its tags off, and deleting the account deletes the tags. Not the diary tags of a match.
//   node tools/device-tests/verify-personal-tags.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// Fresh people (the API's disposable.cjs); everything is removed at the end. Never the iPhone accounts; never prints
// credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';
const GAMES = ['Meeple Teste Competitivo', 'Meeple Teste Cooperativo', 'Meeple Teste Solo'];

run({ label: 'personal-tags', people: [
  { role: 'autor', privacy: 'Public', library: [{ game: GAMES[0], status: 'Owned' }, { game: GAMES[1], status: 'Owned' }, { game: GAMES[2], status: 'Wishlist' }] },
  { role: 'participante', privacy: 'Public', library: [{ game: GAMES[0], status: 'Owned' }] }, { role: 'alheio' }],
  friends: [['autor', 'participante']] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const call = async (u, method, route, body) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; }
    return { status: r.status, data, text: t };
  };
  const [A, P, X] = await Promise.all(['autor', 'participante', 'alheio'].map(r => world.login(r)));
  const library = (await call(A, 'GET', `/users/${A.id}/games`)).data;
  const game = name => library.find(e => e.gameName === name).gameId;
  const [g0, g1, g2] = GAMES.map(game);
  const stamp = crypto.randomBytes(2).toString('hex');
  const party = `Festa ${stamp}`, duo = `A dois ${stamp}`;

  // 1. Creating: names, duplicates without case or accents, limits.
  const created = async (u, name) => { const r = await call(u, 'POST', '/users/me/tags', { name }); assert.equal(r.status, 201, `${name}: ${r.text.slice(0, 120)}`); return r.data; };
  const t1 = await created(A, `  ${party}  `), t2 = await created(A, duo);
  assert.equal(t1.name, party, 'spaces trimmed');
  assert.equal((await call(A, 'POST', '/users/me/tags', { name: party.toUpperCase() })).status, 409, 'case does not make a new tag');
  assert.equal((await call(A, 'POST', '/users/me/tags', { name: party.replace('e', 'é') })).status, 409, 'accents do not make a new tag');
  for (const name of ['', '   ', 'x'.repeat(31)]) assert.equal((await call(A, 'POST', '/users/me/tags', { name })).status, 400, `invalid name of ${name.length}`);
  assert.equal((await created(P, party)).name, party, 'another person may use the same name');
  const extra = [];
  for (let i = 0; i < 28; i++) extra.push(await created(A, `Extra ${i} ${stamp}`));
  assert.equal((await call(A, 'POST', '/users/me/tags', { name: `Uma a mais ${stamp}` })).status, 400, 'at most 30 per person');
  pass('names trimmed; duplicates refused regardless of case and accents; 1–30 characters; up to 30 tags per person; names are per person');

  // 2. Tags on games: only own games of the collection, only own tags, at most 10 per game.
  const put = (u, gameId, tagIds) => call(u, 'PUT', `/users/me/games/${gameId}/tags`, { tagIds });
  assert.equal((await put(A, g0, [t1.id, t2.id])).status, 200);
  assert.equal((await put(A, g1, [t1.id])).status, 200);
  assert.equal((await put(A, g2, [t2.id])).status, 200, 'a wish in the collection can have tags too');
  assert.equal((await put(A, g1, extra.slice(0, 11).map(t => t.id))).status, 400, 'at most 10 per game');
  assert.equal((await put(P, g0, [t1.id])).status, 400, 'another person\'s tag is refused');
  assert.equal((await put(X, g0, [])).status, 404, 'a game outside one\'s collection is refused');
  assert.equal((await call(P, 'PATCH', `/users/me/tags/${t1.id}`, { name: 'x' })).status, 404, 'another person cannot rename it');
  assert.equal((await call(P, 'DELETE', `/users/me/tags/${t1.id}`)).status, 404, 'another person cannot delete it');
  for (const t of extra) assert.equal((await call(A, 'DELETE', `/users/me/tags/${t.id}`)).status, 204);
  let mine = (await call(A, 'GET', '/users/me/tags')).data;
  const byId = Object.fromEntries(mine.map(t => [t.id, t]));
  assert.deepEqual(byId[t1.id].gameIds.sort(), [g0, g1].sort()); assert.deepEqual(byId[t2.id].gameIds.sort(), [g0, g2].sort());
  assert.deepEqual((await call(P, 'GET', '/users/me/tags')).data.map(t => t.name), [party], 'each person reads only their own tags');
  assert.deepEqual((await call(X, 'GET', '/users/me/tags')).data, []);
  pass('tags only on games of the own collection (Tenho and Quero), only own tags, at most 10 per game; others cannot read, rename or delete them');

  // 3. The app's filter over the real collection: any (default) or all.
  const host = await renderNative('src/features/library/components/CollectionFiltersSheet.tsx', 'CollectionFiltersSheet', { visible: false, filters: {}, entries: [], onApply() {}, onClose() {} });
  const h = host.load('src/features/library/utils/collectionHelpers.ts');
  const entries = h.buildCollectionEntries(library, []).map(e => ({ ...e, tagIds: mine.filter(t => t.gameIds.includes(e.gameId)).map(t => t.id) }));
  const names = list => list.map(e => e.gameName).sort();
  assert.deepEqual(names(h.applyFilters(entries, { tagIds: [t1.id, t2.id] })), [...GAMES].sort(), 'any: every game with one of them');
  assert.deepEqual(names(h.applyFilters(entries, { tagIds: [t1.id, t2.id], tagMatch: 'all' })), [GAMES[0]], 'all: only the game with both');
  pass('the app\'s filter over the real collection: any gives 3 games, all gives 1');

  // 4. Private: nothing reaches friends, the shared collection, statistics or rankings.
  const period = 'start=2026-01-01&endExclusive=2027-01-01&timeZone=Europe%2FLisbon';
  const reads = [[P, `/users/${A.id}/games`], [P, `/game/${g0}/friend-owners`], [P, `/friendships/profile/${A.id}`], [P, `/users/${A.id}/played-games`],
    [A, `/users/${A.id}/games`], [A, `/statistics/me?${period}`], [A, `/statistics/me/explore?${period}`], [A, `/statistics/me/year?year=2026&timeZone=Europe%2FLisbon`],
    [A, '/game/rankings/mine'], [A, `/friend-rankings/games/${g0}?scope=friends`], [P, `/game/${g0}`]];
  for (const [u, route] of reads) {
    const r = await call(u, 'GET', route);
    assert.ok(r.status < 500, `${route}: HTTP ${r.status}`);
    for (const secret of [stamp, t1.id, t2.id]) assert.ok(!r.text.includes(secret), `${route} never carries a personal tag`);
    assert.ok(!/"tagIds"|"personalTags"/.test(r.text), `${route} has no tag field`);
  }
  pass(`${reads.length} readings by the friend and of statistics and rankings never carry a personal tag`);

  // 5. Rename and delete; removing a game takes its tags off.
  assert.equal((await call(A, 'PATCH', `/users/me/tags/${t2.id}`, { name: party })).status, 409, 'renaming onto another tag is refused');
  const renamed = await call(A, 'PATCH', `/users/me/tags/${t2.id}`, { name: `Para levar ${stamp}` });
  assert.equal(renamed.status, 200); assert.equal(renamed.data.name, `Para levar ${stamp}`);
  assert.equal((await call(A, 'DELETE', `/users/${A.id}/games/${g2}`)).status, 204);
  mine = (await call(A, 'GET', '/users/me/tags')).data;
  assert.deepEqual(mine.find(t => t.id === t2.id).gameIds, [g0], 'the removed game leaves the tag');
  assert.equal((await call(A, 'DELETE', `/users/me/tags/${t1.id}`)).status, 204);
  assert.equal((await call(A, 'GET', `/users/${A.id}/games`)).data.length, 2, 'deleting a tag keeps the games');
  pass('rename (no duplicate), delete a tag (games stay), remove a game (its tags go)');

  // 6. Deleting the account deletes the tags and their links.
  const del = await fetch(base + '/MeepleBoard/users/me', { method: 'DELETE', headers: { Authorization: `Bearer ${A.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: world.people.autor.password }) });
  assert.ok(del.status === 200 || del.status === 204, 'account deleted: HTTP ' + del.status);
  const state = await (await fetch(base + '/device-test/account-deletion/state', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ users: [A.id], sessions: [], campaigns: [], matches: [], reporters: [], resources: [], photos: [] }) })).json();
  assert.equal(state.personalTags, 0, 'no tag left'); assert.equal(state.personalTagLinks, 0, 'no link left'); assert.equal(state.libraries, 0);
  pass('deleting the account deletes its tags and links with the collection');
});
