// Removing and leaving a session (the creator removes while it is open; a participant leaves; the creator never leaves),
// and correcting the players of a saved match together with its result. Isolated services.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const S = 'src/features/games/sessions/screens/';
const M = 'src/features/games/matches/screens/MatchPlayersScreen.tsx';
const hour = 3600e3;
const base = { id: 's1', name: 'Test-only session', organizerId: 'me', organizerUserName: 'Test player', scheduledStartDate: new Date(Date.now() + 5 * hour).toISOString(), matches: [] };
const people = (...rest) => [{ userId: 'me', userName: 'Test player', isOrganizer: true, status: 'Accepted' }, ...rest];
const detail = (session, user = 'me', services = {}) => renderNative(S + 'GameSessionDetailScreen.tsx', 'default', {},
  { params: { id: 's1' }, user: { id: user }, services, states: { session, loading: false } });
const alertOf = r => r.calls.filter(c => c[0] === 'alert').at(-1);
const confirm = async r => { const buttons = alertOf(r)[3] ?? []; await buttons.find(b => b.style === 'destructive').onPress(); };

test('the organizer removes an invitation or a participant while the session is open, after confirming', async () => {
  const r = await detail({ ...base, status: 'Upcoming', players: people({ userId: 'g1', userName: 'Guest one', status: 'Accepted' }, { userId: 'g2', userName: 'Guest two', status: 'Pending' }) }, 'me', { removePlayer: undefined });
  await r.press('Guest two, Pendente. Retirar da sessão');
  assert.match(alertOf(r)[2], /Retirar Guest two da sessão\? As partidas já registadas não mudam/);
  await confirm(r);
  assert.deepEqual(r.calls.find(c => c[0] === 'removePlayer'), ['removePlayer', 's1', 'g2']);
  assert.equal(r.controls.some(c => c.accessibilityLabel === 'Test player, Confirmado. Retirar da sessão'), false, 'never the organizer');
});

test('a running session keeps its last confirmed guest: the organizer is told to end it instead', async () => {
  const r = await detail({ ...base, status: 'Active', players: people({ userId: 'g1', userName: 'Guest one', status: 'Accepted' }) });
  await r.press('Guest one, Confirmado. Retirar da sessão');
  assert.match(alertOf(r)[2], /único convidado confirmado. Para acabar, termina a sessão/);
  assert.equal(alertOf(r)[3], undefined, 'nothing to confirm');
  const ended = await detail({ ...base, status: 'Closed', players: people({ userId: 'g1', userName: 'Guest one', status: 'Accepted' }) });
  assert.equal(ended.controls.some(c => /Retirar da sessão/.test(c.accessibilityLabel ?? '')), false, 'not after it ended');
});

test('a participant leaves after confirming; the last guest of a running session is told it ends; the organizer never sees «Sair»', async () => {
  const session = { ...base, organizerId: 'host', status: 'Active', players: [{ userId: 'host', userName: 'Host', isOrganizer: true, status: 'Accepted' },
    { userId: 'me', userName: 'Test player', status: 'Accepted' }, { userId: 'g2', userName: 'Guest two', status: 'Accepted' }] };
  const r = await detail(session, 'me', { leave: undefined });
  await r.press('Sair da sessão');
  assert.match(alertOf(r)[2], /^Sair desta sessão\? As partidas em que jogaste continuam no teu histórico/);
  await confirm(r);
  assert.deepEqual(r.calls.find(c => c[0] === 'leave'), ['leave', 's1']);
  const last = await detail({ ...session, players: session.players.slice(0, 2) });
  await last.press('Sair da sessão');
  assert.match(alertOf(last)[2], /És o último convidado confirmado: ao saíres, a sessão termina/);
  const host = await detail({ ...session, organizerId: 'me', players: [{ ...session.players[1], isOrganizer: true }, session.players[2]] });
  assert.equal(host.controls.some(c => c.accessibilityLabel === 'Sair da sessão'), false);
});

test('who left or was removed is shown as such, keeps reading the session as history and has no actions', async () => {
  const session = { ...base, organizerId: 'host', status: 'Active', players: [{ userId: 'host', userName: 'Host', isOrganizer: true, status: 'Accepted' },
    { userId: 'me', userName: 'Test player', status: 3 }, { userId: 'g2', userName: 'Guest two', status: 4 }] };
  const r = await detail(session);
  assert.match(r.html, /Saíste desta sessão/);
  assert.match(r.html, /Saiu/); assert.match(r.html, /Removido/);
  for (const label of ['Sair da sessão', 'Registar partida aqui', 'Aceitar']) assert.equal(r.controls.some(c => c.accessibilityLabel === label), false, label);
  const removed = await detail({ ...session, players: [session.players[0], { ...session.players[1], status: 'Removed' }] });
  assert.match(removed.html, /Já não estás nesta sessão/);
  const list = await renderNative(S + 'SessionsListScreen.tsx', 'default', {}, { states: { sessions: [session], loading: false, tab: 'Active' } });
  assert.deepEqual(list.lists[0].data.map(s => s.id), [], 'not among the running ones');
  const history = await renderNative(S + 'SessionsListScreen.tsx', 'default', {}, { states: { sessions: [session], loading: false, tab: 'Closed' } });
  assert.deepEqual(history.lists[0].data.map(s => s.id), ['s1'], 'under Terminadas');
});

const match = { id: 'm1', creatorId: 'me', gameId: 'g', gameName: 'Test-only game', matchDate: new Date().toISOString(), isSoloGame: false,
  gameMode: 'COMPETITIVE', result: 'Win', resultPlayerIds: ['friend'], sharedVictoryAllowed: false,
  players: [{ userId: 'me', userName: 'Test player', outcome: 'Loss', score: 10 }, { userId: 'friend', userName: 'Friend', outcome: 'Win', score: 20 }] };

test('correcting players: the stored match becomes the draft (older matches keep their single winner); the request restates the result', async () => {
  const host = await renderNative(M, 'default', {}, { params: { id: 'm1' }, states: { match, failed: false } });
  const { draftOf, playersRequest } = host.load(M);
  const d = draftOf(match);
  assert.deepEqual([d.mode, d.competitiveResult, d.scoresEnabled, d.players.filter(p => p.isWinner).map(p => p.id)], ['multiplayer', 'Win', true, ['friend']]);
  const legacy = draftOf({ ...match, gameMode: null, result: null, resultPlayerIds: null, winnerId: 'me', players: match.players.map(p => ({ ...p, outcome: null, score: null })) });
  assert.deepEqual([legacy.mode, legacy.scoresEnabled, legacy.players.filter(p => p.isWinner).map(p => p.id)], ['multiplayer', false, ['me']]);
  assert.equal(draftOf({ ...match, gameMode: 'COOPERATIVE', result: 'Loss' }).teamResult, 'loss');
  const third = { id: 'third', username: 'Third', score: '5', isWinner: true };
  assert.deepEqual(playersRequest({ ...d, players: [d.players[0], third] }), { playerIds: ['me', 'third'], gameMode: 'COMPETITIVE', result: 'Win',
    resultPlayerIds: ['third'], sharedVictoryAllowed: false, scoresEnabled: true, playerScores: [{ userId: 'me', score: 10 }, { userId: 'third', score: 5 }] });
  assert.deepEqual(playersRequest({ ...d, scoresEnabled: false }).playerScores, undefined, 'no scores when they are off');
});

test('correcting players: only whoever registered; saving sends the correction and goes back; a refusal is shown and nothing is lost', async () => {
  const other = await renderNative(M, 'default', {}, { params: { id: 'm1' }, user: { id: 'friend' }, states: { match, draft: {}, failed: false } });
  assert.match(other.html, /Só quem registou a partida pode corrigir os jogadores/);
  const host = await renderNative(M, 'default', {}, { params: { id: 'm1' }, states: { match } });
  const { draftOf } = host.load(M);
  const d = draftOf(match);
  const r = await renderNative(M, 'default', {}, { params: { id: 'm1' }, user: { id: 'me', userName: 'Test player' }, services: { updatePlayers: match },
    states: { match, draft: { ...d, players: [d.players[0], { id: 'third', username: 'Third', score: '5', isWinner: true }] }, initial: JSON.stringify(d) } });
  await r.press('Guardar correção');
  const sent = r.calls.find(c => c[0] === 'updatePlayers');
  assert.equal(sent[1], 'm1'); assert.deepEqual(sent[2].playerIds, ['me', 'third']); assert.deepEqual(sent[2].resultPlayerIds, ['third']);
  assert.deepEqual(r.routes, ['back'], 'back to the match, which reloads on focus');
  const refused = await renderNative(M, 'default', {}, { params: { id: 'm1' }, user: { id: 'me' }, services: { updatePlayers: Object.assign(new Error('x'), { response: { data: { message: 'Só podes registar partidas com amigos com amizade aceite.' } } }) },
    states: { match, draft: { ...d, players: [d.players[0], { id: 'third', username: 'Third', score: '5', isWinner: true }] }, initial: JSON.stringify(d) } });
  await refused.press('Guardar correção');
  assert.deepEqual(refused.routes, [], 'stays with what was chosen');
  assert.ok(refused.updates.some(([k, v]) => k === 'error' && /amizade aceite/.test(v)), 'the API reason is shown');
  assert.match((await renderNative('src/features/games/matches/screens/MatchDetailScreen.tsx', 'default', {}, { params: { id: 'm1' }, states: { match, loading: false } })).html, /Corrigir jogadores e resultado/);
});

// SESS-COMPAT01: the API sends whoever left (3) or was removed (4) in `formerPlayers`, apart from `players`.
const apiSession = { ...base, status: 'Upcoming',
  players: [{ userId: 'me', userName: 'Test player', isOrganizer: true, status: 1 }, { userId: 'g1', userName: 'Guest one', status: 1 }, { userId: 'g2', userName: 'Guest two', status: 2 }],
  formerPlayers: [{ userId: 'g3', userName: 'Guest three', status: 3 }, { userId: 'g4', userName: 'Guest four', status: 4 }] };

test('SESS-COMPAT01: the previous APK reads only statuses it knows and never crashes on the new session JSON', () => {
  // normalizeInviteStatus and the invite screen's label exactly as in the APK before this release.
  const oldNormalize = s => s === 0 ? 'Pending' : s === 1 ? 'Accepted' : s === 2 ? 'Declined' : s;
  const labels = apiSession.players.map(p => 'sessions.' + oldNormalize(p.status).toLowerCase());
  assert.deepEqual(labels, ['sessions.accepted', 'sessions.accepted', 'sessions.declined']);
  assert.throws(() => apiSession.formerPlayers.map(p => oldNormalize(p.status).toLowerCase()), TypeError, 'what the old APK would have met before');
});

test('SESS-COMPAT01: this app merges former players back, so it still says «Saiu» and «Removido»', async () => {
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const { withFormerPlayers } = host.load('src/features/games/sessions/services/sessionService.ts');
  const merged = withFormerPlayers(apiSession);
  assert.deepEqual(merged.players.map(p => [p.userId, p.status]), [['me', 1], ['g1', 1], ['g2', 2], ['g3', 3], ['g4', 4]]);
  assert.deepEqual(withFormerPlayers({ ...base, players: [] }).players, [], 'an API without the field still works');
  const r = await detail({ ...merged, players: merged.players.map(p => ({ ...p, leftAt: p.status > 2 ? new Date().toISOString() : null })) });
  assert.ok(r.html.includes('Saiu') && r.html.includes('Removido'), 'former players keep their status on screen');
});

test('whoever left or was removed can be invited again; pending, accepted and declined links cannot', async () => {
  const host = await renderNative('src/features/library/components/CollectionTabs.tsx', 'CollectionTabs', { active: 'ALL', onChange() {} });
  const { sendSessionInvitations } = host.load('src/features/games/sessions/utils/sendSessionInvitations.ts');
  const { withFormerPlayers } = host.load('src/features/games/sessions/services/sessionService.ts');
  const session = withFormerPlayers(apiSession);
  const sent = [];
  const out = await sendSessionInvitations('s1', ['g1', 'g2', 'g3', 'g4'], 'me', async () => session, async (_, id) => { sent.push(id); });
  assert.deepEqual(sent, ['g3', 'g4']);
  assert.deepEqual(out.results.map(x => [x.userId, x.status]), [['g1', 'alreadyInvited'], ['g2', 'alreadyInvited'], ['g3', 'sent'], ['g4', 'sent']]);
});
