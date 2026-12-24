const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const form = 'src/features/games/matches/components/RegisterMatchForm.tsx';
const result = 'src/features/games/matches/components/MatchResultFields.tsx';
const me = { id: 'me', userName: 'Author' };
const game = { id: 'game', name: 'Fixture game', imageUrl: 'fixture://cover', minPlayers: 2, maxPlayers: 4 };
const players = [{ id: 'me', username: 'Author', score: '-17', isWinner: true }, { id: 'peer', username: 'Peer', score: '0', isWinner: false }];
const session = { id: 'session', name: 'Private context', status: 'Active', players: [{ userId: 'me', userName: 'Author', status: 'Accepted' }, { userId: 'peer', userName: 'Peer', status: 'Accepted' }, { userId: 'declined', userName: 'Declined', status: 'Declined' }, { userId: 'pending', userName: 'Pending', status: 'Pending' }] };
// Steps: 0 Partida (jogo, modo, jogadores), 1 Resultado, 2 Detalhes. State 10 is the duration answer; 26 opens the notes; 36 opens «Quando».
const answered = { hours: '', minutes: '', method: 'Unknown', confirmed: false };
const states = { session: session, step: 1, selectedGame: game, editingGame: false, playerState: players, personalRating: 7.5, scoresEnabled: true, matchDate: new Date('2026-10-01T14:30:00Z') };
const render = (overrides = {}, options = {}, props = {}) => renderNative(form, 'default', { currentUser: me, sessionId: session.id, ...props }, { ...options, states: { ...states, ...overrides } });

test('three steps keep cover and mode accessible; Detalhes shows what was chosen with correction links', async () => {
  const start = await render({ step: 0 });
  assert.match(start.html, /Passo 1 de 3 · Partida/); assert.equal(start.images[0].resizeMode, 'contain');
  const view = await render({ step: 2, location: 'Table', duration: { hours: '', minutes: '45', method: 'Estimated', confirmed: false }, notes: 'Private notes', tags: 'test', pendingPhotos: ['fixture://photo'], showDetails: true });
  assert.match(view.html, /Passo 3 de 3 · Detalhes/);
  assert.match(view.html, /Fixture game · Competitivo · Tu, Peer/); assert.match(view.html, /Vencedor: Tu · Com pontuação/);
  for (const [label, step] of [['Corrigir Jogo', 0], ['Corrigir Resultado', 1]]) {
    await view.press(label); assert.deepEqual(view.updates.filter(([i]) => i === 'step').at(-1), ['step', step]);
  }
  assert.equal(view.inputs.find(p => p.accessibilityLabel === 'Notas privadas').value, 'Private notes'); assert.match(view.html, /1\/5/);
  assert.equal(view.inputs.find(p => p.accessibilityLabel === 'Minutos da partida').value, '45');
});

test('every active score is mandatory; blank, decimal, invalid and overflow never reach submit', async () => {
  for (const score of ['', ' ', '1.2', '1,2', 'NaN', '-', '2147483648', '-2147483649']) {
    const view = await render({ playerState: [players[0], { ...players[1], score }] });
    await view.press('Continuar');
    assert.equal(view.updates.some(([i]) => i === 'step'), false);
    assert.deepEqual(view.updates.find(([i]) => i === 'showResultErrors'), ['showResultErrors', true]);
    const guarded = await render({ step: 2, duration: answered, playerState: [players[0], { ...players[1], score }] });
    await guarded.press('Guardar partida'); assert.equal(guarded.calls.some(c => c[0] === 'submitMatch'), false);
  }
});

test('no scores omits all values including invalid saved draft text; toggling preserves raw draft and winner', async () => {
  const view = await render({ scoresEnabled: false, playerState: [players[0], { ...players[1], score: 'unfinished' }] });
  await view.press('Com pontuação'); assert.deepEqual(view.updates.find(([i]) => i === 'scoresEnabled'), ['scoresEnabled', true]);
  assert.equal(view.updates.some(([i]) => i === 'playerState'), false);
  const review = await render({ step: 2, duration: answered, scoresEnabled: false, playerState: [players[0], { ...players[1], score: 'unfinished' }] });
  await review.press('Guardar partida');
  const payload = review.calls.find(c => c[0] === 'submitMatch')[1];
  assert.equal(payload.scoresEnabled, false); assert.ok(payload.players.every(p => p.score === undefined));
  const request = review.load('src/features/games/matches/utils/mapMatchFormToRequest.ts').mapMatchFormToRequest(payload);
  assert.equal(request.playerScores, undefined); assert.equal(request.winnerId, 'me');
  const active = await render(); await active.press('Sem pontuação');
  assert.deepEqual(active.updates.find(([i]) => i === 'scoresEnabled'), ['scoresEnabled', false]);
  assert.equal(active.updates.some(([i]) => i === 'playerState'), false);
});

test('manual winner is required even with one competitive player and never follows higher score', async () => {
  const missing = await render({ playerState: [{ ...players[0], isWinner: false }] });
  await missing.press('Continuar'); assert.equal(missing.updates.some(([i]) => i === 'step'), false);
  const valid = await render({ step: 2, duration: answered }); await valid.press('Guardar partida');
  const payload = valid.calls.find(c => c[0] === 'submitMatch')[1];
  assert.equal(payload.winnerId, 'me'); assert.deepEqual(payload.players.map(p => p.score), [-17, 0]);
  assert.equal(payload.matchDate, '2026-10-01T14:30:00.000Z');
});

test('iPhone sign button edits negatives and pending minus without inventing zero or choosing winner', async () => {
  for (const [score, expected] of [['17', '-17'], ['-17', '17'], ['', '-'], ['0', '-0']]) {
    const changes = [];
    // The «±» key sits in the bar above the number pad and acts on the focused score (state 0 = focused player).
    const view = await renderNative(result, 'default', { players: [{ ...players[0], score }], onChange: p => changes.push(p), scoresEnabled: true, onScoresEnabled() {}, selection: 'winner', outcomeFor: () => 'Win', showErrors: false }, { states: { focused: 'me' } });
    await view.press('Alterar sinal da pontuação de Author');
    assert.equal(changes[0][0].score, expected); assert.equal(changes[0][0].isWinner, true);
    const input = view.inputs.find(p => p.accessibilityLabel === 'Pontuação de Author');
    assert.equal(input.keyboardType, 'number-pad'); input.onChangeText('');
    assert.equal(changes.at(-1)[0].score, '');
  }
});

test('session selection locks current actor and exposes only accepted participants', async () => {
  const view = await render({ step: 0, playerState: [players[0]] });
  const you = view.controls.find(c => c.accessibilityLabel === 'Tu');
  assert.equal(you.disabled, true, 'you take part and cannot be removed');
  assert.equal(view.controls.some(c => c.accessibilityLabel === 'Peer'), true);
  for (const name of ['Declined', 'Pending']) assert.equal(view.controls.some(c => c.accessibilityLabel === name), false);
  assert.equal(view.inputs.some(p => p.accessibilityLabel?.startsWith('Pontuação')), false);
});

test('date controls, duration and optional details sit in Detalhes; invalid future date and duration block saving', async () => {
  const view = await render({ step: 2, datePicker: 'date', showDetails: true, editingWhen: true });
  assert.equal(view.datePickers.length, 1);
  view.datePickers[0].onChange({}, new Date('2026-10-02T14:30:00Z'));
  assert.equal(view.updates.some(([i]) => i === 'matchDate'), false);
  await view.press('Concluir');
  assert.equal(view.updates.some(([i]) => i === 'matchDate'), true);
  assert.deepEqual(view.updates.find(([i]) => i === 'datePicker'), ['datePicker', null]);
  assert.equal(view.inputs.some(p => p.accessibilityLabel === 'Minutos da partida'), true, 'duration is outside the optional details');
  for (const values of [{ matchDate: new Date(Date.now() + 3600000), duration: answered }, { duration: { hours: '', minutes: '1.5', method: 'Estimated', confirmed: false } }, { duration: { hours: '', minutes: '-1', method: 'Estimated', confirmed: false } }, { duration: { hours: '', minutes: '0', method: 'Estimated', confirmed: false } }]) {
    const invalid = await render({ step: 2, ...values }); await invalid.press('Guardar partida');
    assert.equal(invalid.calls.some(c => c[0] === 'submitMatch'), false); assert.equal(invalid.calls.some(c => c[0] === 'alert'), true);
  }
});

test('keyboard avoidance and scroll remain active with larger text; English contains translated result controls', async () => {
  const view = await render({}, { fontScale: 1.8, width: 320, language: 'en' });
  assert.equal(view.nativeViews.find(([type]) => type === 'keyboard')[1].behavior, 'padding');
  assert.equal(view.nativeViews.find(([type, props]) => type === 'scroll' && props.keyboardShouldPersistTaps === 'handled')[1].keyboardDismissMode, 'on-drag');
  assert.match(view.html, /With scores|Without scores/); assert.doesNotMatch(view.html, /Com pontuação|Rever partida/);
});

test('quick saved confirmation protects the match and retries photos against its existing ID', async () => {
  const match = { id: 'saved', gameId: game.id, gameName: game.name, matchDate: '2026-10-01T14:30:00Z', winnerId: 'me', winnerName: 'Author', players: [{ userId: 'me', userName: 'Author', score: -17 }, { userId: 'peer', userName: 'Peer', score: 0 }] };
  const view = await render({ savedMatch: match, failedPhotos: ['failed://photo'] }, { services: { uploadJournalPhoto: undefined } }, { sessionId: undefined });
  assert.equal(view.controls.some(c => c.accessibilityLabel === 'Guardar partida'), false);
  await view.press('Repetir envio das fotografias');
  assert.deepEqual(view.calls.find(c => c[0] === 'uploadJournalPhoto'), ['uploadJournalPhoto', 'saved', 'failed://photo']);
  await view.press('Ver detalhes da partida');
  assert.equal(view.routes[0].params.id, 'saved');
  assert.equal(view.calls.some(c => c[0] === 'submitMatch'), false);
  await view.press('Registar outra partida');
  assert.deepEqual(view.updates.find(([i]) => i === 'savedMatch'), ['savedMatch', null]);
  assert.deepEqual(view.updates.find(([i]) => i === 'playerState'), ['playerState', []]);
});

test('cooperative preview never labels an unselected team result as a defeat', async () => {
  const view = await render({ step: 2, gameMode: 'cooperative', playerState: players.map(p => ({ ...p, isWinner: false })) });
  assert.match(view.html, /Não definido/); assert.doesNotMatch(view.html, /Perdemos|Derrota/);
});
