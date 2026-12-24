// DeviceTests only: FILT-TOTAL01 against the real API — the total shown in Descobrir is the count of what the search
// pages return, for the same query and filters (type, players, minimum BGG rating); sort and page never change it.
//   node tools/device-tests/verify-discover-total.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// 130 disposable catalogue rows with a unique prefix (POST /device-test/disposable/catalog-search) are removed at the
// end with the one disposable person who signs in. Never the iPhone accounts;
// never prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099/MeepleBoard';
const MAX_PAGES = 40, PAGE = 50;

run({ label: 'discover-total', people: [{ role: 'autor' }] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const A = await world.login('autor');
  const get = async (route, params) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    const r = await fetch(`${base}${route}?${qs}`, { headers: { Authorization: `Bearer ${A.token}` } });
    assert.equal(r.status, 200, `${route} ${qs}: HTTP ${r.status}`);
    return r.json();
  };
  const total = async params => (await get('/game/suggestions/count', params)).total;
  const paged = async params => {
    const ids = new Set();
    for (let page = 0; page < MAX_PAGES; page++) {
      const rows = await get('/game/suggestions', { ...params, offset: page * PAGE, limit: PAGE });
      rows.forEach(r => ids.add(r.bggId));
      if (rows.length < PAGE) return ids.size;
    }
    return null; // too many to page through here
  };

  const fixture = await fetch('http://127.0.0.1:5099/device-test/disposable/catalog-search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) });
  assert.equal(fixture.status, 200, 'disposable catalogue rows');
  const query = (await fixture.json()).prefix;
  try {
  assert.equal(await total({ query }), 130, 'every disposable row is found by its prefix');
  const combos = [{}, { isExpansion: false }, { isExpansion: true }, { playerCount: 2 }, { playerCount: 5 }, { minBggRating: 7 }, { isExpansion: false, playerCount: 4, minBggRating: 6 }, { isExpansion: true, playerCount: 1, minBggRating: 8 }];
  const seen = new Set();
  for (const filters of combos) {
    const params = { query, ...filters };
    const counted = await total(params), listed = await paged(params);
    assert.equal(counted, listed, `total ${JSON.stringify(params)}: count ${counted} vs pages ${listed}`);
    seen.add(counted);
    for (const sort of ['most_known', 'bgg_rating', 'year_desc', 'name_asc'])
      assert.equal(await total({ ...params, sort }), counted, `the sort ${sort} does not change the total`);
  }
  assert.ok(seen.size >= 5, 'the filters really narrow the results: ' + [...seen].join(', '));
  pass(`totals ${[...seen].join(', ')}: count equals every page of the search in ${combos.length} filter combinations; sort never changes it`);
  const all = await total({ query }), base_ = await total({ query, isExpansion: false }), exp = await total({ query, isExpansion: true });
  assert.equal(base_ + exp, all, 'base games and expansions add up to all');
  pass('base games and expansions add up to the unfiltered total');
  assert.equal(await total({ query: '' }), 0); assert.equal(await total({ query: '   ' }), 0);
  assert.equal(await total({ query: 'zzqxjvwk-sem-resultados' }), 0);
  pass('empty and resultless searches count 0');
  const one = await total({ query: query[0] }), onePages = await paged({ query: query[0] });
  assert.equal(one, onePages, `one character searches local games only: count ${one} vs pages ${onePages}`);
  pass('one-character search counts the same local results it lists');
  } finally {
    const removed = await (await fetch('http://127.0.0.1:5099/device-test/disposable/catalog-search', { method: 'DELETE' })).json();
    console.log(`CLEAN removed ${removed.removed} disposable catalogue rows`);
  }
});
