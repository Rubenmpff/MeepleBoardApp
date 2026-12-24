const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const { renderNative } = require('./helpers/renderNative.cjs');
function load(file) { const module = { exports: {} }; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { module, exports: module.exports, require, Intl }); return module.exports; }
const model = load('src/features/games/matches/share/model.ts');
const screen = 'src/features/games/matches/share/MatchShareScreen.tsx';
const card = 'src/features/games/matches/share/MatchShareCard.tsx';
const data = (patch = {}) => ({ gameName: 'Wingspan', matchDate: '2026-10-17T12:00:00Z', gameMode: 'COMPETITIVE', outcome: 'Win', ownScore: 0, durationInMinutes: 70, durationMethod: 'Measured', ordinal: null, ...patch });
const options = patch => ({ ...model.DEFAULT_CARD_OPTIONS, ...patch });
const flush = async () => { await new Promise(setImmediate); await new Promise(setImmediate); };
async function context(patch = {}, overrides = {}) {
  const d = data(patch); const first = await renderNative(screen, 'default', {}, { states: { data: d, loading: false }, params: { id: 'm' } });
  const opts = overrides.options || options();
  const display = model.cardDisplay(d, opts, (k, v) => first.i18n.t(k, { ns: 'matches', ...v }), 'pt');
  const key = JSON.stringify({ display, photo: overrides.photo?.uri ?? null });
  const states = { data: d, loading: false, options: opts, logoReady: key, measurement: { key, height: 600 }, ...(overrides.states || {}) };
  if (overrides.photo) Object.assign(states, { photo: overrides.photo, photoReady: overrides.photo.uri, reviewed: true });
  Object.assign(states, overrides.states || {});
  const view = await renderNative(screen, 'default', {}, { states, params: { id: 'm' }, refs: { capture: { current: {} }, sharing: { current: false }, active: { current: true }, ordinalRequest: { current: 0 } }, ...overrides.harness });
  return { view, display, key };
}

test('default exports only selected own facts, with no score or ordinal; full title and no identities', async () => {
  const { view, display } = await context({ players: [{ userName: 'SECRET OTHER', score: 999 }], personalNotes: 'SECRET NOTE', location: 'SECRET LOCATION', gameImageUrl: 'SECRET COVER' });
  assert.equal(display.score, null); assert.equal(display.ordinal, null);
  assert.match(view.html, /O meu resultado/); assert.doesNotMatch(view.html, /O teu resultado|SECRET/);
  assert.equal(view.controls.find(c => c.accessibilityLabel === 'A minha pontuação').accessibilityState.checked, false);
  assert.ok(view.controls.some(c => c.accessibilityLabel === 'Partilhar imagem' && !c.disabled));
  assert.equal(view.images.some(i => i.source?.uri?.includes('SECRET')), false);
});

test('unknown, draw, cooperative and solo use explicit labels without deriving winners from scores', async () => {
  for (const [patch, label] of [[{ outcome: 'Undefined' }, 'Resultado não definido'], [{ outcome: 'Draw' }, 'Empate'], [{ gameMode: 'COOPERATIVE' }, 'Vitória da equipa'], [{ gameMode: 'COOPERATIVE', outcome: 'Undefined' }, 'Resultado da equipa não definido'], [{ gameMode: 'SOLO' }, 'Solo · vitória'], [{ outcome: 'Loss', ownScore: 9999 }, 'Derrota']]) {
    const { display } = await context(patch); assert.equal(display.result, label);
  }
});

test('zero is a score, unknown duration is omitted, estimated duration is labelled, and choices leave no placeholders', async () => {
  const { display, view } = await context({ ownScore: 0, durationInMinutes: null, durationMethod: 'Unknown' }, { options: options({ score: true }) });
  assert.match(display.score, /^0 pontos/); assert.equal(display.duration, null);
  assert.equal(view.controls.find(c => c.accessibilityLabel === 'Duração').disabled, true);
  assert.match((await context({ durationMethod: 'Estimated' })).display.duration, /^≈ 70 min · estimada$/);
  const empty = (await context({}, { options: { result: false, score: false, date: false, duration: false, ordinal: false } })).display;
  assert.deepEqual(Object.values(empty).filter(x => x !== null), ['Wingspan']);
  const missing = await context({ ownScore: null }); assert.ok(missing.view.controls.find(c => c.accessibilityLabel === 'A minha pontuação').disabled);
});

test('chronological number is requested separately and failure never enables it with a current count', async () => {
  const { view } = await context({}, { harness: { services: { getShareCard: new Error('offline') } } });
  await view.press('Número da partida'); await flush();
  assert.deepEqual(view.calls.filter(c => c[0] === 'getShareCard'), [['getShareCard', 'm', true]]);
  assert.ok(view.updates.some(([index, value]) => index === 'ordinalError' && value === true));
  assert.equal(view.updates.some(([index, value]) => index === 'options' && value.ordinal), false);
});

test('a long full title reaches the image without truncation, and overflow prevents export', async () => {
  const title = 'A Grande Expedição: Os Guardiões do Reino das Nuvens — Uma Aventura à Mesa';
  const { display } = await context({ gameName: title });
  const rendered = await renderNative(card, 'default', { display, photo: null, crop: model.INITIAL_CROP, resultLabel: 'O meu resultado' });
  assert.ok(rendered.html.includes(title));
  const { view } = await context({}, { states: { measurement: { key: 'old-layout', height: 800 } } });
  assert.ok(view.controls.find(c => c.accessibilityLabel === 'Partilhar imagem').disabled);
});

test('photo picker cancellation preserves the previous photo; reframing resets explicit review', async () => {
  const photo = { uri: 'file:///my-photo.jpg', width: 1600, height: 900 };
  const { view } = await context({}, { photo });
  await view.press('Trocar fotografia'); await flush();
  assert.equal(view.updates.some(([index]) => index === 'photo'), false);
  await view.press('Ampliar');
  assert.ok(view.updates.some(([index, value]) => index === 'reviewed' && value === false));
  const blocked = await context({}, { photo, states: { reviewed: false } });
  assert.ok(blocked.view.controls.find(c => c.accessibilityLabel === 'Partilhar imagem').disabled);
});

test('all crop positions and zoom levels cover the 9:16 canvas without revealing empty edges', () => {
  for (const photo of [{ width: 1600, height: 900 }, { width: 900, height: 1600 }, { width: 100, height: 3000 }])
    for (const zoom of [0, 1, 2, 3, 10]) for (const x of [-2, -1, 0, 1, 2]) for (const y of [-1, 0, 1]) {
      const f = model.photoFrame(photo, { zoom, x, y });
      assert.ok(f.left <= 1e-6 && f.top <= 1e-6 && f.left + f.width >= model.CARD_WIDTH - 1e-6 && f.top + f.height >= model.CARD_HEIGHT - 1e-6);
    }
});

test('system share keeps a single exact-size PNG until completion/cancellation, then releases it', async () => {
  const shell = await renderNative(card, 'default', { display: { title: 'Game' }, photo: null, crop: model.INITIAL_CROP, resultLabel: 'O meu resultado' });
  const { shareSingleCard } = shell.load('src/features/games/matches/share/shareSingleCard.ts');
  const events = []; let finish;
  const pending = shareSingleCard({}, 'Partilhar', { available: async () => true, capture: async (_, opts) => { events.push(opts); return 'file:///card.png'; }, share: async uri => { events.push(uri); await new Promise(resolve => { finish = resolve; }); }, release: uri => events.push(['release', uri]) });
  await flush(); assert.equal(events.length, 2);
  assert.equal(events[0].width * 3, 1080); assert.equal(events[0].height * 3, 1920); assert.equal(events[0].format, 'png');
  finish(); await pending; assert.deepEqual(events.at(-1), ['release', 'file:///card.png']);
});

test('capture/share errors release only files actually created; unavailable sharing creates no file', async () => {
  const shell = await renderNative(card, 'default', { display: { title: 'Game' }, photo: null, crop: model.INITIAL_CROP, resultLabel: 'O meu resultado' });
  const { shareSingleCard } = shell.load('src/features/games/matches/share/shareSingleCard.ts');
  for (const stage of ['unavailable', 'capture', 'share']) {
    const releases = [], captures = [];
    await assert.rejects(shareSingleCard({}, 'Share', { available: async () => stage !== 'unavailable', capture: async () => { captures.push(1); if (stage === 'capture') throw new Error(stage); return 'file:///card.png'; }, share: async () => { throw new Error(stage); }, release: uri => releases.push(uri) }));
    assert.equal(releases.length, stage === 'share' ? 1 : 0); assert.equal(captures.length, stage === 'unavailable' ? 0 : 1);
  }
});

test('cancelling the mocked system sheet preserves choices, clears busy state and guards a double tap', async () => {
  const { view } = await context({}, { options: options({ score: true, date: false }) });
  const frames = [], previous = global.requestAnimationFrame;
  global.requestAnimationFrame = callback => { frames.push(callback); return frames.length; };
  try {
    await view.press('Partilhar imagem'); await view.press('Partilhar imagem');
    assert.equal(frames.length, 1, 'one in-flight export despite a rapid second press');
    frames.shift()(0); frames.shift()(0); await flush();
    assert.equal(view.calls.filter(c => c[0] === 'shareImage').length, 1);
    assert.equal(view.calls.filter(c => c[0] === 'releaseCapture').length, 1);
    assert.ok(view.updates.some(([index, value]) => index === 'busy' && value === false));
    assert.equal(view.updates.some(([index]) => index === 'options'), false, 'the selected options do not change');
    assert.equal(view.updates.some(([index, value]) => index === 'shareError' && value === true), false, 'cancel is not an export error');
  } finally { if (previous) global.requestAnimationFrame = previous; else delete global.requestAnimationFrame; }
});

test('pixel dimensions account for the installed iOS renderer scale, with fixed pixel options on Android', async () => {
  const shell = await renderNative(card, 'default', { display: { title: 'Game' }, photo: null, crop: model.INITIAL_CROP, resultLabel: 'O meu resultado' });
  const { captureSize } = shell.load('src/features/games/matches/share/shareSingleCard.ts');
  for (const density of [1, 2, 3]) {
    const size = captureSize('ios', density); assert.equal(size.width * density, 1080); assert.equal(size.height * density, 1920);
    assert.deepEqual(captureSize('android', density), { width: 1080, height: 1920 });
  }
  assert.throws(() => captureSize('ios', 0));
});

test('the detail entry requires participation, and opens the dedicated editor without publishing', async () => {
  const match = { id: 'm', gameId: 'g', gameName: 'Wingspan', matchDate: '2026-10-17T12:00:00Z', players: [{ userId: 'me' }, { userId: 'friend' }] };
  const path = 'src/features/games/matches/screens/MatchDetailScreen.tsx';
  const own = await renderNative(path, 'default', {}, { states: { match: match, loading: false, friendRankingsAvailable: true }, params: { id: 'm' } });
  await own.press('Partilhar'); assert.deepEqual(own.routes.at(-1), { pathname: '/games/matches/[id]/share', params: { id: 'm' } });
  const outsider = await renderNative(path, 'default', {}, { states: { match: match, loading: false, friendRankingsAvailable: true }, user: { id: 'other' }, params: { id: 'm' } });
  assert.equal(outsider.controls.some(c => c.accessibilityLabel === 'Partilhar'), false);
});

test('selecting a new local photo keeps only URI and dimensions, resets framing/review and never uploads it', async () => {
  const old = { uri: 'file:///old.jpg', width: 900, height: 1600 };
  const selected = { uri: 'file:///board.jpg', width: 1600, height: 900, fileName: 'PRIVATE NAME.jpg', exif: { GPSLatitude: 38, Artist: 'PRIVATE OWNER' } };
  const { view } = await context({}, { photo: old, harness: { photoResult: { canceled: false, assets: [selected] } } });
  await view.press('Trocar fotografia'); await flush();
  assert.deepEqual(view.updates.find(([index]) => index === 'photo'), ['photo', { uri: selected.uri, width: 1600, height: 900 }]);
  assert.ok(view.updates.some(([index, value]) => index === 'reviewed' && value === false));
  assert.equal(view.calls.some(([name]) => /upload|publish|upsert/i.test(name)), false);
  assert.equal(view.updates.some(([index, value]) => index === 'photo' && ('exif' in value || 'fileName' in value)), false);
});

test('expansions used appear under the game name, can be left out, and the option exists only when there are some', async () => {
  const { view, display } = await context({ expansions: ['Europa', 'Oceania'] });
  assert.equal(display.expansions, 'Com Europa, Oceania'); assert.match(view.html, /Com Europa, Oceania/);
  assert.equal(view.controls.find(c => c.accessibilityLabel === 'Expansões').accessibilityState.checked, true);
  const off = await context({ expansions: ['Europa'] }, { options: options({ expansions: false }) });
  assert.equal(off.display.expansions, null);
  const none = await context();
  assert.equal(none.display.expansions, null); assert.equal(none.view.controls.some(c => c.accessibilityLabel === 'Expansões'), false);
});

test('D6: an older record shows no result (not «não definido»); explicit results keep their wording, shared victory included', async () => {
  const legacy = await context({ outcome: 'Undefined', resultSource: 'Legacy' });
  assert.equal(legacy.display.result, null, 'nothing invented for an older record');
  assert.doesNotMatch(legacy.view.html, /não definido/);
  const option = legacy.view.controls.find(c => c.accessibilityLabel === 'Resultado');
  assert.equal(option.accessibilityState.checked, false); assert.equal(option.accessibilityState.disabled, true);
  assert.match(legacy.view.html, /Registo antigo: o resultado não foi indicado/);
  const undefinedNow = await context({ outcome: 'Undefined', resultSource: 'Explicit' });
  assert.equal(undefinedNow.display.result, 'Resultado não definido', '«Não definido» chosen explicitly stays');
  const label = (patch) => model.cardDisplay(data(patch), options(), (k, v) => k, 'pt').result;
  assert.equal(label({ outcome: 'Win', resultSource: 'Explicit', sharedVictory: true }), 'shareCard.results.sharedWin');
  assert.equal(label({ outcome: 'Win', resultSource: 'Explicit' }), 'shareCard.results.Win');
  assert.equal(label({ outcome: 'Draw', resultSource: 'Explicit' }), 'shareCard.results.Draw');
  assert.equal(label({ outcome: 'Loss', resultSource: 'Explicit', sharedVictory: true }), 'shareCard.results.Loss', 'a loser of a shared victory lost');
  assert.equal(label({ outcome: 'Win', gameMode: 'COOPERATIVE', resultSource: 'Explicit', sharedVictory: false }), 'shareCard.results.teamWin');
  assert.equal(label({ outcome: 'Loss', gameMode: 'SOLO', resultSource: 'Explicit' }), 'shareCard.results.soloLoss');
});

test('D6: the card reads the result source and shared victory from the match detail; without it nothing is shown', async () => {
  const card = data({ outcome: 'Win' });
  const detail = { id: 'm', gameMode: 'COMPETITIVE', result: 'Win', resultSource: 'Explicit', winnerIds: ['me', 'other'] };
  const view = await renderNative(screen, 'default', {}, { params: { id: 'm' }, captureEffects: true, services: { getShareCard: card, getById: detail } });
  for (const effect of view.effects) effect();
  await flush();
  const loaded = view.updates.filter(u => u[0] === 'data' && u[1]).at(-1)[1];
  assert.equal(loaded.resultSource, 'Explicit'); assert.equal(loaded.sharedVictory, true);
  const missing = await renderNative(screen, 'default', {}, { params: { id: 'm' }, captureEffects: true, services: { getShareCard: card, getById: null } });
  for (const effect of missing.effects) effect();
  await flush();
  assert.ok(missing.updates.some(u => u[0] === 'loadError' && u[1] === true), 'a load error, never a guessed result');
});
