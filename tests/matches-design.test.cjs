const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const form = 'src/features/games/matches/components/RegisterMatchForm.tsx';
const journal = 'src/features/games/journal/screens/MatchJournalScreen.tsx';
const detail = 'src/features/games/matches/screens/MatchDetailScreen.tsx';
const pending = 'src/features/games/matches/screens/PendingJournalScreen.tsx';
const tokens = 'src/features/games/matches/components/PlayerTokens.tsx';
const me = { id: 'me', userName: 'Test player' };
const game = { id: 'game-id', name: 'Test-only game', minPlayers: 1, maxPlayers: 4 };
const players = [{ id: 'me', username: 'Test player', score: '0', isWinner: true }, { id: 'other', username: 'Other player', score: '-17', isWinner: false }];
const match = { id: 'match-id', gameId: game.id, gameName: game.name, matchDate: '2026-09-01', players: [{ userId: 'me', userName: me.userName, score: 0, isWinner: true }, { userId: 'other', userName: 'Other player' }], journalStatus: 'Open' };
// Review is step 4; the duration (state 10) is answered with «Não sei» unless a test sets it.
const unknownDuration = { hours: '', minutes: '', method: 'Unknown', confirmed: false };
const formStates = { step: 2, selectedGame: game, searching: false, playerState: players, duration: unknownDuration, personalRating: 7.5, scoresEnabled: true };
const submit = async (states = {}, props = {}, options = {}) => renderNative(form, 'default', { currentUser: me, ...props }, { states: { ...formStates, ...states }, ...options });

test('registration preserves zero and negative scores, manual winner, expansion and optional details', async () => {
  const view = await submit({ selectedExpansions: [{ id: 'exp', bggId: 123, name: 'Test expansion' }], location: ' Table ', duration: { hours: '', minutes: '45', method: 'Estimated', confirmed: false }, comments: ' Summary ', personalRating: 7.5, notes: ' Notes ', tags: ' tag ' });
  await view.press('Guardar partida');
  const payload = view.calls.find(c => c[0] === 'submitMatch')[1];
  assert.equal(payload.players[0].score, 0);
  assert.equal(payload.players[1].score, -17);
  assert.equal(payload.winnerId, 'me');
  assert.deepEqual(payload.expansionIds, ['exp'], 'the expansion goes as its id, as the API stores it');
  assert.deepEqual(view.load('src/features/games/matches/utils/mapMatchFormToRequest.ts').mapMatchFormToRequest(payload).expansionIds, ['exp']);
  assert.equal(payload.durationInMinutes, 45);
  assert.equal(payload.durationMethod, 'Estimated');
  assert.equal(view.load('src/features/games/matches/utils/mapMatchFormToRequest.ts').mapMatchFormToRequest(payload).durationMethod, 'Estimated');
  assert.equal(payload.location, 'Table');
  assert.equal(payload.personalRating, 7.5);
  assert.equal(payload.notes, 'Notes');
  const mapper = view.load('src/features/games/matches/utils/mapMatchFormToRequest.ts').mapMatchFormToRequest;
  assert.deepEqual(mapper(payload).playerScores, [{ userId: 'me', score: 0 }, { userId: 'other', score: -17 }]);
});

test('invalid or missing integer score prevents submission and returns to Result', async () => {
  for (const score of ['abc', '1.2', '', '-2147483649']) {
    const view = await submit({ playerState: [{ ...players[0], score }, players[1]] });
    await view.press('Guardar partida');
    assert.equal(view.calls.some(c => c[0] === 'submitMatch'), false);
    assert.deepEqual(view.updates.find(([i]) => i === 'step'), ['step', 1]);
  }
});

test('solo and cooperative submissions retain existing winner rules', async () => {
  const solo = await submit({ gameMode: 'solo', soloResult: 'player_win', playerState: [players[0]] });
  await solo.press('Guardar partida');
  assert.equal(solo.calls.find(c => c[0] === 'submitMatch')[1].winnerId, 'me');
  assert.equal(solo.calls.find(c => c[0] === 'submitMatch')[1].isSoloGame, true);
  const coop = await submit({ gameMode: 'cooperative' });
  await coop.press('Guardar partida');
  assert.equal(coop.calls.find(c => c[0] === 'submitMatch')[1].winnerId, undefined);
});

test('inline session form retains session id and accepted participants', async () => {
  const session = { id: 'session-id', status: 'Active', players: [{ userId: 'me', userName: me.userName, status: 'Accepted' }] };
  const view = await submit({ session: session }, { sessionId: 'session-id' });
  await view.press('Guardar partida');
  assert.equal(view.calls.find(c => c[0] === 'submitMatch')[1].sessionId, 'session-id');
});

test('step continuation retains game and player requirements', async () => {
  const initial = await renderNative(form, 'default', { currentUser: me });
  assert.equal(initial.controls.find(c => c.accessibilityLabel === 'Continuar').disabled, true);
  const match = await submit({ step: 0 });
  await match.press('Continuar');
  assert.deepEqual(match.updates.find(c => c[0] === 'step'), ['step', 1]);
  const noPlayers = await submit({ step: 1, playerState: [] });
  assert.equal(noPlayers.controls.find(c => c.accessibilityLabel === 'Continuar').disabled, true);
  const result = await submit({ step: 1 });
  await result.press('Continuar');
  assert.deepEqual(result.updates.find(c => c[0] === 'step'), ['step', 2]);
  await result.press('Voltar a Partida');
  assert.deepEqual(result.updates.filter(c => c[0] === 'step').at(-1), ['step', 0], 'going back keeps everything: only the step changes');
  assert.deepEqual(result.updates.filter(c => !['step', 'notice', 'datePicker', 'showResultErrors'].includes(c[0])), []);
});

test('who played: you are fixed, others toggle, the people beyond seven are in «Mais» and stay visible once chosen', async () => {
  const pool = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, name: `Person ${i}` }));
  const toggled = [];
  const view = await renderNative(tokens, 'default', { me, pool, players: [{ id: 'me' }, { id: 'p8' }], onToggle: p => toggled.push(p.id), tint: () => undefined });
  assert.equal(view.controls.find(c => c.accessibilityLabel === 'Tu').disabled, true);
  assert.match(view.html, /Person 6/); assert.doesNotMatch(view.html, /Person 7</); assert.match(view.html, /Person 8/, 'chosen in «Mais», so shown');
  assert.match(view.html, /Mais \(2\)/);
  await view.press('Person 1'); assert.deepEqual(toggled, ['p1']);
  const rules = view.load('src/features/games/matches/components/PlayerTokens.tsx');
  assert.deepEqual(rules.peoplePool([{ id: 'a', userName: 'Ana', sharedMatchesCount: 1 }, { id: 'b', userName: 'Bia', sharedMatchesCount: 5 }, { id: 'me', userName: 'Me' }], null, 'me').map(p => p.id), ['b', 'a']);
  assert.deepEqual(rules.peoplePool([], [{ userId: 'me', userName: 'Me' }, { userId: 's', userName: 'Sam' }], 'me').map(p => p.id), ['s'], 'a session offers its accepted players');
});

test('match details display zero, omit absent scores and preserve game navigation', async () => {
  const view = await renderNative(detail, 'default', {}, { states: { match: match, loading: false } });
  // Zero is shown as a score; a player without a score shows none (no invented 0).
  assert.match(view.html, /Test player · tu<\/span><span>[^<]+<\/span><\/div><span>0<\/span>/);
  assert.match(view.html, /Other player<\/span><span>[^<]+<\/span><\/div><\/div>/);
  await view.press('Ver jogo');
  assert.equal(view.routes[0].params.id, game.id);
  await view.press('Voltar');
  assert.equal(view.routes[1], 'back');
});

test('pending list preserves journal destination and separates error from empty', async () => {
  const view = await renderNative(pending, 'default', {}, { states: { matches: [match], loading: false } });
  await view.press('Avaliar esta partida: ' + game.name);
  assert.equal(view.routes[0], '/(app)/games/matches/match-id/journal');
  const empty = await renderNative(pending, 'default', {}, { states: { loading: false } });
  assert.match(empty.html, /Tudo em dia/);
  const error = await renderNative(pending, 'default', {}, { states: { loading: false, loadError: true }, services: { getPendingJournalMatches: [] } });
  assert.doesNotMatch(error.html, /Tudo em dia/);
  await error.press('Tentar novamente');
  assert.equal(error.calls.some(c => c[0] === 'getPendingJournalMatches'), true);
  assert.deepEqual(error.updates.find(c => c[0] === 'loadError'), ['loadError', false]);
});

test('detail and journal retry preserve service calls and show load failures separately', async () => {
  const details = await renderNative(detail, 'default', {}, { states: { loading: false, loadError: true }, services: { getById: new Error('test-only failure') } });
  assert.match(details.html, /Não foi possível carregar/);
  assert.doesNotMatch(details.html, /Partida não encontrada/);
  await details.press('Tentar novamente');
  assert.deepEqual(details.updates.filter(c => c[0] === 'loadError'), [['loadError', false], ['loadError', true]]);
  const diary = await renderNative(journal, 'default', {}, { states: { loading: false, loadError: true }, services: { getById: match, getJournalEntries: [] } });
  await diary.press('Tentar novamente');
  assert.deepEqual(diary.updates.find(c => c[0] === 'match'), ['match', match]);
  assert.deepEqual(diary.updates.find(c => c[0] === 'loadError'), ['loadError', false]);
});

test('journal zero remains saveable and existing half-rating rounding is unchanged', async () => {
  for (const rating of [0, 7.5]) {
    // A new rating is confirmed in a sheet (state 9) before it is saved and closed.
    const choose = await renderNative(journal, 'default', {}, { states: { match: match, loading: false, personalRating: rating, notes: ' Notes ', tags: ' tag ' } });
    await choose.press('Confirmar avaliação'); assert.deepEqual(choose.updates.find(([i]) => i === 'confirming'), ['confirming', true]);
    assert.equal(choose.calls.some(c => c[0] === 'upsertJournalEntry'), false, 'nothing saved before confirming');
    const view = await renderNative(journal, 'default', {}, { states: { match: match, loading: false, personalRating: rating, notes: ' Notes ', tags: ' tag ', confirming: true }, services: { upsertJournalEntry: undefined } });
    assert.match(view.html, /não pode ser alterada/);
    await view.press('Guardar avaliação');
    assert.deepEqual(view.calls.find(c => c[0] === 'upsertJournalEntry')[2], { personalRating: rating, notes: 'Notes', tags: 'tag' });
  }
  const unrated = await renderNative(journal, 'default', {}, { states: { match: match, loading: false } });
  await unrated.press('Cancelar');
  assert.deepEqual(unrated.routes, ['back']);
  assert.equal(unrated.guards[0].enabled, false);
  assert.equal(unrated.controls.find(c => c.accessibilityLabel === 'Guardar').disabled, true, 'nothing to save yet');
});

test('registration queues photos and uploads only after match creation', async () => {
  const view = await submit({ pendingPhotos: ['test-only-uri'] }, {}, { createdMatch: { id: 'created' }, services: { uploadJournalPhoto: undefined } });
  await view.press('Guardar partida');
  assert.deepEqual(view.calls.filter(c => c[0] === 'uploadJournalPhoto'), [['uploadJournalPhoto', 'created', 'test-only-uri']]);
  assert.ok(view.calls.findIndex(c => c[0] === 'submitMatch') < view.calls.findIndex(c => c[0] === 'uploadJournalPhoto'));
});

test('photo permission denial and picker cancellation never upload', async () => {
  for (const options of [{ photoPermission: false }, { photoResult: { canceled: true } }]) {
    const view = await renderNative(journal, 'default', {}, { states: { match: match, loading: false }, ...options });
    await view.press('Adicionar fotografia');
    assert.equal(view.calls.some(c => c[0] === 'uploadJournalPhoto'), false);
  }
});

test('journal photo selection uploads the picked URI and refreshes existing entries', async () => {
  const view = await renderNative(journal, 'default', {}, { states: { match: match, loading: false },
    photoResult: { canceled: false, assets: [{ uri: 'test-only-picked-photo' }] },
    services: { uploadJournalPhoto: undefined, getById: match, getJournalEntries: [] } });
  await view.press('Adicionar fotografia');
  assert.deepEqual(view.calls.find(c => c[0] === 'uploadJournalPhoto'), ['uploadJournalPhoto', 'game-id', 'test-only-picked-photo']);
  assert.equal(view.calls.some(c => c[0] === 'getJournalEntries'), true);
});

test('journal photo cap and confirmed removal preserve existing behaviour', async () => {
  const entries = [{ id: 'entry', userId: 'me', userName: me.userName, photoUrls: ['1', '2', '3', '4', '5'] }];
  const view = await renderNative(journal, 'default', {}, { states: { match: match, entries: entries, loading: false }, services: { removeJournalPhoto: undefined, getJournalEntries: entries } });
  assert.equal(view.controls.some(c => c.accessibilityLabel === 'Adicionar fotografia'), false);
  await view.press('Remover fotografia');
  assert.equal(view.calls.some(c => c[0] === 'removeJournalPhoto'), false);
  const confirm = view.calls.find(c => c[0] === 'alert')[3].find(b => b.style === 'destructive');
  await confirm.onPress();
  assert.deepEqual(view.calls.find(c => c[0] === 'removeJournalPhoto'), ['removeJournalPhoto', 'game-id', '1']);
});

test('new screen and selector strings are translated in English', async () => {
  const view = await renderNative(journal, 'default', {}, { states: { match: match, loading: false }, language: 'en' });
  assert.match(view.html, /Match diary/);
  assert.match(view.html, /Save/);
  assert.doesNotMatch(view.html, /Guardar|Adicionar|Notas|Fotografias/);
  const selection = await renderNative(tokens, 'default', { me, pool: [], players: [], onToggle() {}, tint: () => undefined }, { language: 'en' });
  assert.match(selection.html, /You/); assert.doesNotMatch(selection.html, /Tu<|amigos/);
});


test('session registration preserves draft on save failure and stores successful response without exiting', async () => {
  const session = { id: 'session-id', name: 'Session context', status: 'Active', players: [{ userId: 'me', userName: me.userName, status: 'Accepted' }, { userId: 'other', userName: 'Other player', status: 'Declined' }] };
  let returned = 0;
  const failed = await submit({ session: session }, { sessionId: session.id, onRegistered: () => returned++ });
  assert.match(failed.html, /Session context/);
  await failed.press('Guardar partida');
  assert.equal(returned, 0);
  assert.equal(failed.updates.some(([index, value]) => index === 'selectedGame' && value === null), false);
  const saved = await submit({ session: session }, { sessionId: session.id, onRegistered: () => returned++ }, { createdMatch: { id: 'new-match' } });
  await saved.press('Guardar partida');
  assert.equal(returned, 0);
  assert.equal(saved.calls.some(c => c[0] === 'alert'), false);
  assert.deepEqual(saved.updates.find(([index]) => index === 'savedMatch'), ['savedMatch', { id: 'new-match' }]);
  await saved.press('Guardar partida');
  assert.equal(saved.calls.filter(c => c[0] === 'submitMatch').length, 1);
  assert.equal(returned, 0);
});

test('session draft cancel uses its session as fallback and keeps editing until discard is confirmed', async () => {
  const session = { id: 'session-id', status: 'Active', players: [{ userId: 'me', userName: me.userName, status: 'Accepted' }] };
  const draft = await submit({ session: session }, { sessionId: session.id }, { canGoBack: false });
  const cancel = draft.controls.some(c => c.accessibilityLabel === 'Cancelar registo') ? 'Cancelar registo' : 'Cancelar';
  await draft.press(cancel);
  assert.equal(draft.routes.length, 0);
  const buttons = draft.calls.find(c => c[0] === 'alert')[3];
  buttons.find(b => b.style === 'cancel').onPress?.();
  assert.equal(draft.routes.length, 0);
  const now = Date.now; Date.now = () => now() + 1000; // a new attempt, not the same tap
  try { await draft.press(cancel); } finally { Date.now = now; }
  draft.calls.filter(c => c[0] === 'alert').at(-1)[3].find(b => b.style === 'destructive').onPress();
  assert.deepEqual(draft.routes, [['replace', '/games/sessions/session-id']]);
});

test('match detail: the expansions used are shown to everyone and corrected only by the creator, with compatible ones only', async () => {
  const withExp = { ...match, creatorId: 'me', expansions: [{ id: 'e1', name: 'Europa' }] };
  const reader = await renderNative(detail, 'default', {}, { states: { match: { ...withExp, creatorId: 'other' }, loading: false, notFound: false } });
  assert.match(reader.html, /Expansões usadas/); assert.match(reader.html, /Europa/); assert.doesNotMatch(reader.html, /Corrigir expansões/);
  const creator = await renderNative(detail, 'default', {}, { states: { match: withExp, loading: false, notFound: false },
    services: { getMatchExpansionOptions: { expansions: [{ id: 'e1', name: 'Europa', bggId: 1 }, { id: 'e2', name: 'Oceania', bggId: 2 }], external: 'ok' }, updateExpansions: undefined } });
  await creator.press('Europa');
  assert.deepEqual(creator.calls.find(c => c[0] === 'getMatchExpansionOptions'), ['getMatchExpansionOptions', 'game-id']);
  assert.deepEqual(creator.updates.find(u => u[1]?.[0]?.id === 'e1')?.[1].map(e => e.id), ['e1'], 'the sheet opens with what is stored');
  const editing = await renderNative(detail, 'default', {}, { states: { match: withExp, loading: false, notFound: false, expansionOptions: [{ id: 'e1', name: 'Europa' }, { id: 'e2', name: 'Oceania' }], expansionDraft: [{ id: 'e1', name: 'Europa' }, { id: 'e2', name: 'Oceania' }] },
    services: { updateExpansions: undefined } });
  await editing.press('Guardar');
  assert.deepEqual(editing.calls.find(c => c[0] === 'updateExpansions')?.[2].map(e => e.id), ['e1', 'e2']);
  const none = await renderNative(detail, 'default', {}, { states: { match: { ...match, creatorId: 'other' }, loading: false, notFound: false } });
  assert.doesNotMatch(none.html, /Expansões usadas/, 'nothing to show to others when none were indicated');
});
