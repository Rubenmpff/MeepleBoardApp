// Stage 6.4 (Jogar): response deadline suggestion (S04), cancelled sessions kept (SESS-CANCEL), forgotten matches after
// the end (SESS-ESQ01), encounters by local day (C07), campaign status changes once at a time (C08), inviting members
// (C01) and creating a campaign from the game page (C09). Isolated services; see docs/pendencias-funcionais.md.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const S = 'src/features/games/sessions/screens/';
const C = 'src/features/games/campaigns/screens/';
const render = (file, options = {}) => renderNative(file, 'default', {}, options);
const hour = 3600e3;
const ended = new Date(Date.now() - 2 * hour).toISOString();
const session = { id: 'session-test', name: 'Test-only session', organizerId: 'me', organizerUserName: 'Test player', status: 'Closed', scheduledStartDate: new Date(Date.now() - 5 * hour).toISOString(),
  endDate: ended, acceptedGuestCount: 1, players: [{ userId: 'me', userName: 'Test player', isOrganizer: true, status: 'Accepted' }, { userId: 'other', userName: 'Other player', status: 'Accepted' }], matches: [] };
const campaign = { id: 'campaign-test', name: 'Test-only campaign', gameId: 'game-test', gameName: 'Test-only game', status: 'Active', creatorId: 'me', memberCount: 2, matchCount: 0, notes: '',
  members: [{ userId: 'me', userName: 'Test player', isCreator: true, status: 'Accepted' }, { userId: 'other', userName: 'Other player', status: 'Pending' }], matches: [] };

test('S04: the suggested deadline is a day before, or halfway for a session soon, never after the start', async () => {
  const host = await render(S + 'CreateSessionScreen.tsx');
  const { suggestedDeadline } = host.load('src/features/games/sessions/utils/deadline.ts');
  const now = new Date('2026-12-08T10:00:00Z');
  assert.equal(suggestedDeadline(new Date('2026-12-12T20:00:00Z'), now).toISOString(), '2026-12-11T20:00:00.000Z');
  const soon = suggestedDeadline(new Date('2026-12-08T12:00:00Z'), now);
  assert.equal(soon.toISOString(), '2026-12-08T11:00:00.000Z', 'halfway to a session in two hours');
  assert.ok(suggestedDeadline(new Date('2026-12-08T10:02:00Z'), now) < new Date('2026-12-08T10:02:00Z'));
  const close = await render(S + 'CreateSessionScreen.tsx', { states: { sessionDate: new Date(Date.now() + 20 * 60e3) } });
  assert.ok(close.html.includes('A sessão começa daqui a menos de 30 minutos'), 'no separate deadline under 30 minutes');
});

test('SESS-CANCEL: a cancelled session stays, says so and offers no answers or actions', async () => {
  const cancelled = { ...session, status: 'Cancelled', organizerId: 'other', players: [{ userId: 'me', userName: 'Test player', status: 0 }] };
  const view = await render(S + 'GameSessionDetailScreen.tsx', { states: { session: cancelled, loading: false } });
  assert.match(view.html, /Cancelada a/);
  for (const label of ['Aceitar', 'Recusar', 'Registar partida', 'Registar partida esquecida'])
    assert.equal(view.controls.some(c => c.accessibilityLabel === label), false, label);
  const list = await render(S + 'SessionsListScreen.tsx', { states: { sessions: [cancelled], loading: false, tab: 'Closed' } });
  assert.deepEqual(list.lists[0].data.map(s => s.id), ['session-test'], 'shown under Terminadas');
});

test('SESS-ESQ01: accepted players register a forgotten match within 48 hours; later ones are marked', async () => {
  const host = await render(S + 'GameSessionDetailScreen.tsx', { states: { session: session, loading: false } });
  const { gameSessionGuards } = host.load('src/features/games/sessions/types/GameSession.ts');
  const open = { ...session, lateRegistrationUntil: new Date(Date.now() + 46 * hour).toISOString() };
  assert.equal(gameSessionGuards.acceptsMatches(open), true);
  assert.equal(gameSessionGuards.acceptsMatches({ ...open, lateRegistrationUntil: new Date(Date.now() - 1).toISOString() }), false);
  assert.equal(gameSessionGuards.acceptsMatches({ ...open, status: 'Cancelled' }), false);
  const late = { id: 'm1', gameName: 'Test-only game', matchDate: new Date(Date.now() - 3 * hour).toISOString(), createdAt: new Date(Date.now() - hour).toISOString(), players: [] };
  const view = await render(S + 'GameSessionDetailScreen.tsx', { params: { id: session.id }, states: { session: { ...open, matches: [late] }, loading: false } });
  assert.match(view.html, /Possível até/);
  assert.match(view.html, /registada depois do fim/);
  await view.press('Registar partida esquecida');
  assert.deepEqual(view.routes[0], { pathname: '/games/sessions/register', params: { sessionId: session.id } });
  const outsider = await render(S + 'GameSessionDetailScreen.tsx', { states: { session: { ...open, organizerId: 'other', players: [{ userId: 'me', userName: 'Test player', status: 2 }] }, loading: false } });
  assert.equal(outsider.controls.some(c => c.accessibilityLabel === 'Registar partida esquecida'), false, 'only accepted players');
  const expired = await render(S + 'GameSessionDetailScreen.tsx', { states: { session: { ...open, lateRegistrationUntil: null }, loading: false } });
  assert.equal(expired.controls.some(c => c.accessibilityLabel === 'Registar partida esquecida'), false, 'not after the window');
});

test('C07: encounters are grouped by the local day they were played', async () => {
  const host = await render(C + 'CampaignDetailScreen.tsx', { states: { campaign: campaign, loading: false } });
  const { groupMatchesByDay } = host.load(C + 'CampaignDetailScreen.tsx');
  const at = (y, m, d, h) => new Date(y, m, d, h).toISOString();
  const days = groupMatchesByDay([{ matchId: 'a', matchDate: at(2026, 11, 5, 23) }, { matchId: 'b', matchDate: at(2026, 11, 5, 0) }, { matchId: 'c', matchDate: at(2026, 11, 6, 1) }]);
  assert.equal(days.length, 2);
  const ids = id => days.find(d => d.matches.some(m => m.matchId === id)).matches.map(m => m.matchId).sort();
  assert.deepEqual(ids('a'), ['a', 'b'], 'midnight and 23:00 of the same local day together');
  assert.deepEqual(ids('c'), ['c']);
});

test('C08: completing a campaign runs once, refreshes and reports a failure', async () => {
  let release;
  const view = await render(C + 'CampaignDetailScreen.tsx', { params: { id: campaign.id }, states: { campaign: campaign, loading: false }, services: { complete: () => new Promise(r => { release = r; }), getById: campaign } });
  await view.press('Concluir campanha');
  const confirm = view.calls.filter(c => c[0] === 'alert').at(-1)[3].find(b => b.onPress);
  const first = confirm.onPress(); confirm.onPress();
  await new Promise(r => setImmediate(r));
  assert.equal(view.calls.filter(c => c[0] === 'complete').length, 1, 'a second tap does nothing');
  release(); await first;
  const failing = await render(C + 'CampaignDetailScreen.tsx', { params: { id: campaign.id }, states: { campaign: campaign, loading: false }, services: { complete: () => Promise.reject({ response: { data: { message: 'Recusado pela API' } } }) } });
  await failing.press('Concluir campanha');
  await failing.calls.filter(c => c[0] === 'alert').at(-1)[3].find(b => b.onPress).onPress();
  assert.deepEqual(failing.calls.filter(c => c[0] === 'alert').at(-1).slice(1, 3), ['Erro', 'Recusado pela API']);
});

test('C01: members invite friends who are not in the campaign yet', async () => {
  const friends = [{ id: 'other', userName: 'Other player' }, { id: 'new', userName: 'New friend' }];
  const view = await render(C + 'CampaignDetailScreen.tsx', { params: { id: campaign.id }, friends, states: { campaign: campaign, loading: false, tab: 'members', inviting: true }, services: { invite: undefined, getById: campaign } });
  assert.equal(view.controls.some(c => c.accessibilityLabel === 'Convidar Other player'), false, 'already invited');
  await view.press('Convidar New friend');
  assert.deepEqual(view.calls.find(c => c[0] === 'invite'), ['invite', campaign.id, 'new']);
  const none = await render(C + 'CampaignDetailScreen.tsx', { params: { id: campaign.id }, friends: friends.slice(0, 1), states: { campaign: campaign, loading: false, inviting: true } });
  assert.match(none.html, /Todos os teus amigos já estão nesta campanha/);
});

test('C09: from the game page the game stays and support is only warned when known to be missing', async () => {
  const unknown = await render(C + 'CreateCampaignScreen.tsx', { params: { gameId: 'game-test', gameName: 'Test-only game' } });
  assert.ok(unknown.html.includes('Test-only game'));
  assert.doesNotMatch(unknown.html, new RegExp(unknown.i18n.t('create.notCampaignGameWarning', { ns: 'campaigns' }).slice(0, 30)));
  const unsupported = await render(C + 'CreateCampaignScreen.tsx', { params: { gameId: 'game-test', gameName: 'Test-only game', supportsCampaign: '0' } });
  assert.match(unsupported.html, new RegExp(unsupported.i18n.t('create.notCampaignGameWarning', { ns: 'campaigns' }).slice(0, 30)));
});

test('a completed campaign keeps its encounters but offers no new encounter, invitation or status change', async () => {
  const done = { ...campaign, status: 'Completed' };
  const view = await render(C + 'CampaignDetailScreen.tsx', { states: { campaign: done, loading: false } });
  assert.match(view.html, /Campanha concluída: os encontros ficam guardados/);
  for (const label of ['Novo encontro', 'Concluir campanha', 'Abandonar campanha'])
    assert.equal(view.controls.some(c => c.accessibilityLabel === label), false, label);
  const members = await render(C + 'CampaignDetailScreen.tsx', { states: { campaign: done, loading: false, tab: 'members' } });
  assert.equal(members.controls.some(c => c.accessibilityLabel === 'Convidar membro'), false);
});

test('the response deadline row is one touch target: tapping anywhere on it turns the deadline on', async () => {
  const view = await render(S + 'CreateSessionScreen.tsx', { states: { sessionDate: new Date(Date.now() + 3 * 24 * hour) } });
  const row = view.controls.find(c => c.accessibilityLabel === 'Prazo de resposta');
  assert.equal(row.accessibilityRole, 'switch');
  await view.press('Prazo de resposta');
  assert.ok(view.updates.some(([i, v]) => i === 'useDeadline' && v === true), 'the deadline is on');
});

test('S-LIST02: the session list says the real number of matches from the API, zero included', async () => {
  const list = await render(S + 'SessionsListScreen.tsx', { states: { sessions: [{ ...session, matchCount: 3 }, { ...session, id: 's2', name: 'Outra', matchCount: 0 }], loading: false, tab: 'Closed' } });
  assert.match(list.html, /3 partidas/); assert.match(list.html, /0 partidas/);
});

test('C-LIST01: the campaign list says the real number of matches, zero included', async () => {
  const view = await render(C + 'CampaignListScreen.tsx', { states: { campaigns: [{ ...campaign, matchCount: 3 }, { ...campaign, id: 'c2', name: 'Outra', matchCount: 0 }], loading: false } });
  assert.match(view.html, /3 partidas/); assert.match(view.html, /0 partidas/);
});

test('E8 campaign ratings: «Avaliar» follows the campaign answer before the diary is opened, also for a match rated before it joined', async () => {
  const match = (matchId, viewerRated) => ({ id: 'cm-' + matchId, matchId, canReadJournal: true, canEdit: false, canRemove: false, gameName: 'Test-only game', matchDate: '2026-12-20T20:00:00Z', sessionNumber: 1, sessionTitle: 'Encontro ' + matchId, isSoloGame: false, viewerRated, journalEntries: [] });
  const withMatches = { ...campaign, members: [{ userId: 'me', userName: 'Test player', isCreator: true, status: 'Accepted' }], matchCount: 2, matches: [match('rated', true), match('open', false)] };
  const view = await render(C + 'CampaignDetailScreen.tsx', { params: { id: campaign.id }, states: { campaign: withMatches, loading: false }, services: { getById: withMatches } });
  const text = view.html.replace(/<[^>]+>/g, ' ');
  assert.equal((text.match(/Avaliar/g) || []).length, 1, text);
});
