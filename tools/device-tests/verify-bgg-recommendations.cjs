// DeviceTests only: phases 3–4 with the real BGG sample against the real API, read by the app's own code.
//   node tools/device-tests/verify-bgg-recommendations.cjs      (API on 127.0.0.1:5099; MEEPLE_API_DIR for the API repo)
// The five games of the local sample (.device-tests/bgg-sample-*.xml) are imported by the API's own import with BGG
// answered by the sample (fixture /bgg-sample-games; nothing is asked to BGG). A fresh person owns them plus a game
// never read from BGG; the library is then filtered and «Escolher um jogo» run with librarySlice.adapt,
// collectionHelpers and recommend.ts. Search, library, game page and recommendations must agree. Games created here
// and the person are removed at the end; an existing game (Wingspan) is only reused. Never prints credentials or tokens.
if (require.main !== module) return; // Importing a verifier never runs it: only `node <file>` does.
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderNative } = require('../../tests/helpers/renderNative.cjs');
const { run } = require(path.join(process.env.MEEPLE_API_DIR || path.resolve(__dirname, '../../../MeepleBoardApi'), 'tools/DeviceTestApi/disposable.cjs'));
const base = 'http://127.0.0.1:5099';

run({ label: 'bggrecommend', people: [{ role: 'autor' }] }, async world => {
  const pass = name => console.log('PASS ' + name);
  const call = async (u, method, route, body) => {
    const r = await fetch(base + '/MeepleBoard' + route, { method, headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); return { status: r.status, data: text ? JSON.parse(text) : null };
  };
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const h = host.load('src/features/library/utils/collectionHelpers.ts');
  const rec = host.load('src/features/library/utils/recommend.ts');
  const fit = host.load('src/features/library/utils/playerFit.ts');
  const { adapt } = host.load('src/features/library/store/librarySlice.ts');
  const A = await world.login('autor');

  // 1. Import through the API's own import; Wingspan already exists and is reused.
  const made = await fetch(`${base}/device-test/disposable/bgg-sample-games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: A.id }) });
  assert.equal(made.status, 200, 'fixture: ' + made.status);
  const { games } = await made.json();
  assert.equal(games.length, 5);
  assert.equal(games.find(g => g.bggId === 266192).created, false, 'Wingspan reused, not duplicated');
  const byBgg = Object.fromEntries(games.map(g => [g.bggId, g]));
  pass(`sample imported by the API's import: ${games.map(g => g.name).join(', ')}`);

  // 2. Game page data (GET /game/{id}) as the import stored it; the October rules as BGG summarises them.
  const expected = { 266192: [['3'], ['1', '2', '3', '4']], 178900: [['6', '8'], ['4', '5', '6', '7', '8', '8+']], 9209: [['4'], ['2', '3', '4', '5']], 174430: [['3'], ['1', '2', '3', '4']], 13: [['4'], ['3', '4']] };
  const box = { 266192: [1, 5], 178900: [2, 8], 9209: [2, 5], 174430: [1, 4], 13: [3, 4] };
  const detail = {};
  for (const g of games) {
    const d = (await call(A, 'GET', `/game/${g.id}`)).data;
    detail[g.bggId] = d;
    assert.deepEqual([d.bestPlayers, d.recommendedPlayers], expected[g.bggId], d.name);
    assert.deepEqual([d.minPlayers, d.maxPlayers], box[g.bggId], d.name + ': box players kept by the import');
    assert.ok(d.playerPollVotes > 1000 && d.playerVotes.length >= 5 && d.categories.length && d.mechanics.length && d.designers.length && d.publishers.length, d.name + ': votes and terms');
  }
  pass('game page: «Melhor com» / «Recomendado com» equal to BGG\'s own summary for the five games; raw votes, terms and box players stored');

  // 3. Search finds the same games, with the same players.
  for (const g of games) {
    // Filtered by the game's own maximum: its own cache entry (the API keeps a query's extras two minutes, so an
    // unfiltered «Catan» searched by another verifier just before could still be the answer without it).
    const found = (await call(A, 'GET', '/game/suggestions?query=' + encodeURIComponent(g.name) + '&limit=20&playerCount=' + detail[g.bggId].maxPlayers)).data.find(s => s.bggId === g.bggId);
    assert.ok(found, 'search: ' + g.name);
    assert.deepEqual([found.minPlayers, found.maxPlayers], [detail[g.bggId].minPlayers, detail[g.bggId].maxPlayers], 'search players: ' + g.name);
  }
  pass('search (filtered by players) returns each game with the players of its page');

  // 4. The library (own code: adapt + buildCollectionEntries) carries the same data, weight included.
  const solo = (await call(A, 'GET', '/game/search?name=' + encodeURIComponent('Meeple Teste Solo'))).data;
  for (const g of [...games, { id: solo.id, name: solo.name }])
    assert.ok([200, 201].includes((await call(A, 'POST', `/users/${A.id}/games`, { gameId: g.id, gameName: g.name, status: 1 })).status), 'add ' + g.name);
  const raw = (await call(A, 'GET', `/users/${A.id}/games`)).data;
  const entries = h.buildCollectionEntries((Array.isArray(raw) ? raw : raw.games ?? raw.items).map(adapt), []);
  for (const g of games) {
    const e = entries.find(x => x.gameId === g.id), d = detail[g.bggId];
    assert.deepEqual([e.bestPlayers, e.recommendedPlayers, e.playerPollVotes, e.categories, e.mechanics, e.averageWeight, e.minPlayers, e.maxPlayers],
      [d.bestPlayers, d.recommendedPlayers, d.playerPollVotes, d.categories, d.mechanics, d.averageWeight ?? undefined, d.minPlayers, d.maxPlayers], 'library = page: ' + g.name);
    // Imported from the sample: the weight is known. Wingspan was reused as the DeviceTests start leaves it (no weight).
    if (g.created) assert.ok(e.averageWeight >= 1, 'weight known: ' + g.name);
  }
  const unread = entries.find(x => x.gameId === solo.id);
  assert.ok(unread.playerPollVotes == null, 'a game never read from BGG has no votes');
  pass('library entries equal the game page (conclusions, votes, categories, mechanics, weight, players)');

  // 5. Filters: «Melhor»/«Recomendado» never take a game without enough votes as confirmed.
  const ids = f => h.applyFilters(entries, f).map(e => e.gameName).sort();
  const name = bgg => byBgg[bgg].name;
  const best4 = { playerCount: 4, playerLevel: 'best' };
  assert.deepEqual(ids(best4).filter(n => n !== solo.name), [name(13), name(9209)].sort(), '«Melhor com 4»: Catan and Ticket to Ride only');
  const soloFits = fit.boxFit(unread, 4) === 'yes';
  assert.equal(ids(best4).includes(solo.name), soloFits, 'the unread game only by its box');
  assert.equal(h.judgedByBox(h.applyFilters(entries, best4), best4), soloFits ? 1 : 0, 'and counted apart');
  assert.equal(fit.communityVerdict(unread, 4), null, 'never «melhor» or «recomendado»');
  assert.deepEqual(ids({ playerCount: 5, playerLevel: 'recommended' }).filter(n => n !== solo.name), [name(178900), name(9209)].sort(), '«5+» recommended: Codenames, Ticket to Ride');
  assert.deepEqual(ids({ playerCount: 2, playerLevel: 'best' }).filter(n => n !== solo.name), [], 'nobody is best with 2');
  const card = await renderNative('src/features/library/components/CollectionGridCard.tsx', 'CollectionGridCard', { entry: unread, onPress() {}, onPrimaryAction() {}, players: 4, playerLevel: 'best' });
  assert.match(card.html, /Pela caixa/); assert.doesNotMatch(card.html, /(Melhor|Recomendado) com/);
  const confirmed = await renderNative('src/features/library/components/CollectionGridCard.tsx', 'CollectionGridCard', { entry: entries.find(x => x.gameId === byBgg[13].id), onPress() {}, onPrimaryAction() {}, players: 4, playerLevel: 'best' });
  assert.match(confirmed.html, /Melhor com 4/);
  const mech = h.termOptions(entries, 'mechanics').find(o => o.name === 'Dice Rolling');
  assert.ok(mech && mech.count >= 2, 'mechanics offered from the stored terms');
  assert.ok(h.applyFilters(entries, { mechanics: ['Dice Rolling'] }).every(e => e.mechanics.includes('Dice Rolling')));
  assert.equal(h.unknownForFilters(entries, { mechanics: ['Dice Rolling'] }), 1, 'the unread game counted apart');
  pass('filters: «Melhor com 4» = Catan and Ticket to Ride; a game without votes only by its box, counted and marked «Pela caixa»; mechanics from stored terms');

  // 6. «Escolher um jogo» with the real data.
  const r4 = rec.recommend(entries, { players: 4 });
  const order = r4.suggestions.map(s => s.entry.bggId ? s.entry.gameName : s.entry.gameName);
  const firstTwo = r4.suggestions.slice(0, 2).map(s => s.reason.find(p => p.kind === 'community')?.verdict);
  assert.deepEqual(firstTwo, ['best', 'best'], 'the two «melhor com 4» first: ' + order.join(', '));
  assert.ok(r4.suggestions.findIndex(s => s.entry.gameId === solo.id) > r4.suggestions.findIndex(s => s.reason.some(p => p.kind === 'community')), 'the unread game after the confirmed ones');
  const strict = rec.recommend(entries, { players: 4, playersLevel: 'best' });
  const strictUnread = strict.suggestions.find(s => s.entry.gameId === solo.id);
  if (strictUnread) assert.ok(strictUnread.reason.some(p => p.kind === 'byBox') && !strictUnread.reason.some(p => p.kind === 'community'), 'said per game');
  assert.equal(strict.byBox, strictUnread ? 1 : 0);
  const sheet = await renderNative('src/features/library/components/ChooseToPlaySheet.tsx', 'ChooseToPlaySheet', { visible: true, entries, criteria: { players: 4, playersLevel: 'best' }, onChangeCriteria() {}, onOpen() {}, onClose() {} }, { states: { step: 'results' } });
  const first = sheet.controls.find(c => /^1\. /.test(c.accessibilityLabel ?? ''))?.accessibilityLabel ?? '';
  assert.match(first, /melhor com 4 · \d+ votos BGG/, first);
  const none = { players: 2, playersLevel: 'best', maxMinutes: 30 };
  const fixes = rec.adjustments(entries.filter(e => e.gameId !== solo.id), none);
  assert.ok(fixes.some(a => a.kind === 'level'), 'nothing best with 2 in 30 min: accept recommended or the box');
  pass(`«Escolher um jogo»: ${first.replace(/^1\. /, '')}; confirmed first, the unread game marked by box; adjustments offered`);
}).catch(error => { console.error('FAIL', error.message); process.exit(1); });
