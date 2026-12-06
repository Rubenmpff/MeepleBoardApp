const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const form = 'src/features/games/matches/components/RegisterMatchForm.tsx';
const me = { id: 'me', userName: 'Author' };
const players = [{ id: 'me', username: 'Author', score: '-17', isWinner: true }, { id: 'peer', username: 'Peer', score: '0', isWinner: false }];
const session = { id: 'session', status: 'Active', name: 'Test', players: players.map(p => ({ userId: p.id, userName: p.username, status: 'Accepted' })) };
// Detalhes is step 2 (the last); the duration (state 10) is answered.
const baseline = { 0: session, 2: 2, 10: { hours: '', minutes: '', method: 'Unknown', confirmed: false }, 3: { id: 'game', name: 'Test', minPlayers: 2, maxPlayers: 4 }, 4: false, 8: players, 12: 7.5, 23: true };
const render = (states = {}, props = {}, options = {}) => renderNative(form, 'default', { currentUser: me, ...props }, { ...options, states: { ...baseline, ...states } });
test('competitive one player or repeated ID cannot save in quick or session; mode stays unchanged', async () => {
  for (const props of [{}, { sessionId: session.id }]) for (const selected of [[players[0]], [players[0], players[0]]]) {
    const view = await render({ 8: selected }, props);
    await view.press('Guardar partida');
    assert.equal(view.calls.some(c => c[0] === 'submitMatch'), false);
    assert.match(view.calls.find(c => c[0] === 'alert')[2], /dois participantes distintos/);
    assert.equal(view.updates.some(([i]) => i === 6), false);
    assert.deepEqual(view.updates.find(([i]) => i === 2), [2, 0], 'back to Partida, where the players are');
  }
});
test('one player: the hint points to the mode on the same page; in a session Solo is not offered and is guarded', async () => {
  const quick = await render({ 2: 0, 8: [players[0]] });
  assert.match(quick.html, /Adiciona jogadores ou escolhe Solo no modo de jogo/); assert.match(quick.html, /Modo de jogo.*Quem jogou\?/s);
  await quick.press('Continuar');
  assert.match(quick.calls.find(c => c[0] === 'alert')[2], /dois participantes distintos/); assert.equal(quick.updates.some(([i]) => i === 2), false);
  assert.ok(quick.controls.some(c => c.accessibilityLabel === 'Outro modo (não oficial)'), 'solo stays reachable as an unofficial mode');
  const within = await render({ 2: 0, 8: [players[0]] }, { sessionId: session.id });
  assert.match(within.html, /participante confirmado/);
  assert.equal(within.controls.some(c => c.accessibilityLabel === 'Solo'), false);
  const blocked = await render({ 6: 'solo', 8: [players[0]] }, { sessionId: session.id });
  await blocked.press('Guardar partida'); assert.equal(blocked.calls.some(c => c[0] === 'submitMatch'), false);
});
test('rating is required outside optional fields, and missing/invalid ratings never save', async () => {
  const result = await render({ 26: false });
  assert.match(result.html, /A tua avaliação.*Obrigatória/); assert.match(result.html, /cada pessoa avalia/);
  for (const rating of [undefined, null, NaN, -.5, 10.5, 7.25]) {
    const view = await render({ 12: rating }); await view.press('Guardar partida');
    assert.equal(view.calls.some(c => c[0] === 'submitMatch'), false);
  }
});
test('zero/halves are reviewed and submitted only as own rating; failed save preserves rating and retry payload', async () => {
  for (const rating of [0, .5, 7.5, 10]) {
    const view = await render({ 12: rating }, {}, { submitError: new Error('offline') });
    assert.match(view.html, new RegExp(`>${String(rating).replace('.', ',')}</span><span> / 10`));
    await view.press('Guardar partida'); await view.press('Guardar partida');
    const submits = view.calls.filter(c => c[0] === 'submitMatch');
    assert.equal(submits.length, 2); assert.equal(submits[0][1].personalRating, rating);
    assert.equal(submits[0][1].players.some(p => 'personalRating' in p), false);
    assert.equal(view.updates.some(([i]) => i === 12), false);
    assert.deepEqual(submits[0][1], submits[1][1]);
  }
});
 test('shared diary stars distinguish explicit zero from an absent rating', async () => {
  for (const readonly of [true, false]) {
    const zero = await renderNative('src/features/games/campaigns/components/StarRating.tsx', 'StarRating', { value: 0, readonly, appearance: 'refresh' });
    assert.match(zero.html, /0.0\/10/); assert.match(zero.html, /Avaliação zero/);
    assert.doesNotMatch(zero.html, /Toca.*avaliar/);
  }
  const empty = await renderNative('src/features/games/campaigns/components/StarRating.tsx', 'StarRating', { appearance: 'refresh' });
  assert.doesNotMatch(empty.html, /0.0\/10|Avaliação zero/);
});
