// DeviceTests only: the collection (stage 6.1) against the real API. The library is read and filtered by the app's own
// code (librarySlice.adapt + utils/collectionHelpers): playing time from the catalogue, unknown data never estimated,
// «Escolher o que jogar» only among games you have, the registered value of «Tenho» (BL01).
//   node tools/device-tests/verify-collection.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// A fresh person (the API's disposable.cjs) and fixture games; everything is removed at the end. Catalogue games are
// only read. Never the iPhone accounts; never prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'collection', people: [{ role: 'autor' }] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const call = async (u, method, route, body, expected) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    if (expected) assert.equal(r.status, expected, `${method} ${route} → ${r.status} ${await r.clone().text()}`);
    return r.status === 204 ? null : r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
  };
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const h = host.load('src/features/library/utils/collectionHelpers.ts');
  const { adapt } = host.load('src/features/library/store/librarySlice.ts');
  const [A] = await Promise.all(['autor'].map(r => world.login(r)));
  const g = await (await fetch(`${base}/device-test/disposable/match-records-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) })).json();

  // Two fixture games with a catalogue playing time (30–45 and 90–150 min), and the fixture game without one.
  const timed = g.timed;
  const add = (game, status, pricePaid) => call(A, 'POST', `/users/${A.id}/games`, { gameId: game.id, gameName: game.name, status, pricePaid }, 201)
    .catch(() => call(A, 'POST', `/users/${A.id}/games`, { gameId: game.id, gameName: game.name, status, pricePaid }, 200));
  await add(timed[0], 1, 30); await add(timed[1], 1, 0); await add(g.game, 1); await add(g.other, 3);

  // 1. The library carries the catalogue playing time; a game without it has none (never estimated).
  const raw = await call(A, 'GET', `/users/${A.id}/games`, null, 200);
  const list = Array.isArray(raw) ? raw : raw.games;
  for (const t of timed) {
    const row = list.find(e => e.gameId === t.id);
    assert.equal(row.maxPlayTime, t.maxPlayTime); assert.equal(row.minPlayTime ?? null, t.minPlayTime ?? null);
  }
  assert.equal(list.find(e => e.gameId === g.game.id).maxPlayTime ?? null, null);
  pass('the library carries the catalogue playing time; a game without it has none');

  // 2. The app's filters over the real library: duration tiers, unknown left out and counted.
  const entries = h.buildCollectionEntries(list.map(adapt), []);
  const limit = Math.max(...timed.map(t => t.maxPlayTime));
  const within = h.applyFilters(entries, { duration: { max: limit } }).map(e => e.gameId);
  assert.ok(timed.every(t => within.includes(t.id)) && !within.includes(g.game.id));
  assert.equal(h.unknownForFilters(entries, { duration: { max: limit } }), entries.filter(e => h.typicalMinutes(e) == null).length);
  pass('duration filters use the real playing times; games without one are left out and counted');

  // 3. «Escolher o que jogar» only among games you have; the wish is never offered. BL01: value of «Tenho» only.
  const offered = new Set(Array.from({ length: 30 }, (_, i) => h.pickToPlay(entries, null, () => i / 30)?.gameId));
  assert.ok(!offered.has(g.other.id)); assert.ok(offered.has(timed[0].id));
  const value = h.priceSummary(entries);
  assert.equal(value.total, 30); assert.equal(value.priced, 2, 'zero is a price'); assert.equal(value.free, 1); assert.equal(value.unknown, 1); assert.equal(value.owned, 3);
  pass('«Escolher o que jogar» offers only games you have; the registered value counts only «Tenho», zero included');
}).catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
