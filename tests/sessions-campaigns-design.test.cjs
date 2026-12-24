// Presentation/interaction checks with isolated services; see docs/pendencias-funcionais.md.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const S = 'src/features/games/sessions/screens/';
const C = 'src/features/games/campaigns/screens/';
const list = S + 'SessionsListScreen.tsx', create = S + 'CreateSessionScreen.tsx', detail = S + 'GameSessionDetailScreen.tsx';
const campaigns = C + 'CampaignListScreen.tsx', createCampaign = C + 'CreateCampaignScreen.tsx', campaignDetail = C + 'CampaignDetailScreen.tsx', encounter = C + 'CreateCampaignEncounterScreen.tsx';
const future = new Date(Date.now() + 3 * 86400000), deadline = new Date(future.getTime() - 86400000);
const session = { id: 'session-test', name: 'Test-only session', organizerId: 'me', organizerUserName: 'Test player', status: 'Upcoming', scheduledStartDate: future.toISOString(), effectiveDeadline: deadline.toISOString(), acceptedGuestCount: 0,
  players: [{ userId: 'me', userName: 'Test player', isOrganizer: true, status: 'Accepted' }, { userId: 'other', userName: 'Other player', status: 0 }], matches: [] };
const campaign = { id: 'campaign-test', name: 'Test-only campaign', gameId: 'game-test', gameName: 'Test-only game', status: 'Active', creatorId: 'me', memberCount: 2, matchCount: 1, averagePersonalRating: 0, notes: 'Test-only notes',
  members: [{ userId: 'me', userName: 'Test player', isCreator: true, status: 'Accepted' }, { userId: 'other', userName: 'Other player', status: 'Accepted' }],
  matches: [{ canReadJournal: true, id: 'campaign-match', matchId: 'match-test', matchDate: '2026-09-01T12:00:00Z', gameName: 'Test-only game', sessionTitle: 'Test-only encounter' }] };
// «Novo encontro» passes only the campaign (C06); its game and members are read from the API.
const params = { campaignId: campaign.id };
const campaignGame = { id: 'game-test', name: 'Test-only game', minPlayers: 1, maxPlayers: 4 };
const render = (file, options = {}) => renderNative(file, 'default', {}, options);
const confirm = async (view, style) => {
  const buttons = view.calls.filter(c => c[0] === 'alert').at(-1)[3];
  const action = style ? buttons.find(b => b.style === style) : buttons.find(b => b.onPress);
  await action.onPress();
};

test('session tabs preserve filters, numeric pending statuses and destinations in PT and EN', async () => {
  const invited = { ...session, id: 'invited', organizerId: 'other', players: [{ userId: 'me', status: 0 }] };
  const data = [session, invited, { ...invited, id: 'cancelled', status: 'Cancelled' }, { ...session, id: 'active', status: 'Active' }];
  for (const language of ['pt', 'en']) {
    const view = await render(list, { states: { sessions: data, loading: false, loaded: true, tab: 'Invites' }, language });
    assert.deepEqual(view.lists[0].data.map(s => s.id), ['invited']);
    // Each row says its status and its planned game, or that it is still to be decided.
    await view.press(language === 'pt' ? 'Test-only session. Agendada. Jogo previsto: Por definir' : 'Test-only session. Scheduled. Planned game: To be decided');
    assert.equal(view.routes[0], '/(app)/games/sessions/invited');
    await view.press(language === 'pt' ? 'Criar' : 'Create');
    assert.equal(view.routes[1], '/(app)/games/sessions/create');
    await view.press(language === 'pt' ? 'A decorrer, 1' : 'Happening now, 1');
    assert.deepEqual(view.updates.find(c => c[0] === 'tab'), ['tab', 'Active']);
  }
});

test('session loading and error do not masquerade as empty lists; retry uses getMine', async () => {
  const loading = await render(list);
  assert.doesNotMatch(loading.html, /Sem sessões ativas/);
  const error = await render(list, { states: { loading: false, loadError: true }, services: { getMine: [] } });
  assert.match(error.html, /Não foi possível carregar/);
  assert.doesNotMatch(error.html, /Sem sessões ativas/);
  await error.press('Tentar novamente');
  assert.deepEqual(error.calls.find(c => c[0] === 'getMine'), ['getMine']);
  assert.deepEqual(error.updates.find(c => c[0] === 'loadError'), ['loadError', false]);
});

test('E8-01: before a successful load the tabs show no counts; a failed reload keeps the list and says it is the last one', async () => {
  const first = await render(list, { states: { loading: true } });
  assert.doesNotMatch(first.html.replace(/<[^>]+>/g, ' '), /A decorrer 0|Agendadas 0|0 sessões/);
  const session = { id: 's1', name: 'Noite de jogos', status: 'Upcoming', organizerId: 'me', players: [], scheduledStartDate: '2026-12-30T19:00:00Z' };
  const stale = await render(list, { states: { sessions: [session], loading: false, loaded: true, loadError: true, offline: true, tab: 'Upcoming' }, services: { getMine: [session] } });
  assert.match(stale.html, /Noite de jogos/);
  assert.match(stale.html, /Sem ligação: estás a ver os últimos dados carregados/);
  await stale.press('Sem ligação: estás a ver os últimos dados carregados.');
  assert.ok(stale.calls.some(c => c[0] === 'getMine'));
});

test('session creation preserves trimmed fields, ISO dates, deadline, invitations and success destination', async () => {
  const view = await render(create, { states: { name: ' Test session ', location: ' Table ', selectedIds: ['other'], sessionDate: future, deadlineDate: deadline, useDeadline: true }, createdSession: session });
  await view.press('Criar sessão');
  assert.deepEqual(view.calls.find(c => c[0] === 'createSession')[1], { name: 'Test session', location: 'Table', scheduledStartDate: future.toISOString(), responseDeadline: deadline.toISOString(), playerIds: ['other'] });
  await confirm(view);
  assert.deepEqual(view.routes[0], ['replace', '/(app)/games/sessions/session-test']);
  const noDeadline = await render(create, { states: { name: 'Test session', selectedIds: ['other'], sessionDate: future, useDeadline: false } });
  await noDeadline.press('Criar sessão');
  assert.equal(noDeadline.calls.find(c => c[0] === 'createSession')[1].responseDeadline, undefined);
});

test('session creation keeps minimum name and chronological validation', async () => {
  for (const states of [{ name: 'ab', sessionDate: future }, { name: 'Valid', sessionDate: new Date(0) }, { name: 'Valid', sessionDate: future, deadlineDate: future, useDeadline: true }, { name: 'Valid', sessionDate: future, deadlineDate: new Date(0), useDeadline: true }]) {
    const view = await render(create, { states });
    assert.equal(view.controls.find(c => c.accessibilityLabel === 'Criar sessão').disabled, true);
    assert.equal(view.calls.some(c => c[0] === 'createSession'), false);
  }
});

test('session creation exposes the hook failure instead of silently retaining the form', async () => {
  const view = await render(create, { createSessionError: 'Não foi possível guardar a sessão.' });
  assert.ok(view.html.includes('Não foi possível guardar a sessão.'));
  assert.ok(!view.routes.length);
});

test('friend invitation and native date/time controls retain selection and merging', async () => {
  const view = await render(create, { states: { sessionDate: future, pickerTarget: 'session_time' }, friends: [{ id: 'other', userName: 'Other player' }], language: 'en' });
  await view.press('Select Other player for invitation');
  assert.deepEqual(view.updates.find(c => c[0] === 'selectedIds'), ['selectedIds', ['other']]);
  assert.equal(view.datePickers[0].locale, 'en-GB');
  assert.equal(view.datePickers[0].themeVariant, 'light');
  assert.ok(view.datePickers[0].textColor);
  assert.equal(view.datePickers[0].style.width, '100%');
  const time = new Date(future); time.setHours(19, 15, 0, 0);
  view.datePickers[0].onChange({}, time);
  assert.equal(view.updates.find(c => c[0] === 'sessionDate')[1].toISOString(), time.toISOString());
  await view.press('Done');
  assert.deepEqual(view.updates.find(c => c[0] === 'pickerTarget'), ['pickerTarget', null]);
});

test('session friend load failure is distinct from empty results and retries the API', async () => {
  const view = await render(create, { friendsError: 'Falha ao carregar amigos' });
  assert.match(view.html, /Falha ao carregar amigos/);
  assert.doesNotMatch(view.html, /Ainda não tens amigos/);
  await view.press('Tentar novamente');
  assert.deepEqual(view.calls.find(c => c[0] === 'refetchFriends'), ['refetchFriends', true]);
});

test('automatic response limit is distinguished from a custom deadline in both locales', async () => {
  for (const language of ['pt', 'en']) {
    const automatic = await render(detail, { language, states: { session: { ...session, responseDeadline: null, effectiveDeadline: session.scheduledStartDate }, loading: false } });
    assert.ok(automatic.html.includes(language === 'pt' ? 'Respostas até ao início:' : 'Reply before the session starts:'));
    const custom = await render(detail, { language, states: { session: { ...session, responseDeadline: deadline.toISOString() }, loading: false } });
    assert.ok(custom.html.includes(language === 'pt' ? 'Prazo de resposta:' : 'Reply by:'));
    const form = await render(create, { language });
    assert.ok(form.html.includes(language === 'pt' ? 'Até ao início' : 'Until start'));
  }
});

test('session invitations still call respondInvite with true or false', async () => {
  const invited = { ...session, organizerId: 'other', players: [{ userId: 'me', userName: 'Test player', status: 0 }] };
  for (const accept of [true, false]) {
    const view = await render(detail, { states: { session: invited, loading: false }, services: { respondInvite: undefined, getById: invited } });
    await view.press(accept ? 'Aceitar' : 'Recusar');
    assert.deepEqual(view.calls.find(c => c[0] === 'respondInvite'), ['respondInvite', 'game-id', accept]);
  }
});

test('organiser cancel/close actions require confirmation and remain status-specific', async () => {
  for (const [status, label, service] of [['Upcoming', 'Cancelar sessão', 'cancel'], ['Active', 'Terminar sessão', 'close']]) {
    const data = { ...session, status };
    const view = await render(detail, { states: { session: data, loading: false }, stubRegisterForm: true, services: { [service]: undefined, getById: data } });
    await view.press(label);
    assert.equal(view.calls.some(c => c[0] === service), false);
    await confirm(view, 'destructive');
    assert.deepEqual(view.calls.find(c => c[0] === service), [service, 'game-id']);
  }
});

test('active accepted members open standalone registration; closed and unaccepted sessions hide it', async () => {
  const active = await render(detail, { states: { session: { ...session, status: 'Active' }, loading: false }, params: { id: session.id }, stubRegisterForm: true });
  assert.equal(active.calls.some(c => c[0] === 'registerForm'), false);
  await active.press('Registar partida nesta sessão');
  assert.deepEqual(active.routes[0], { pathname: '/games/sessions/register', params: { sessionId: session.id } });
  for (const data of [{ ...session, status: 'Closed' }, { ...session, status: 'Active', players: [{ userId: 'me', userName: 'Me', status: 'Pending' }] }]) {
    const view = await render(detail, { states: { session: data, loading: false } });
    assert.equal(view.controls.some(c => c.accessibilityLabel === 'Registar partida nesta sessão'), false);
  }
});

test('match rows associate named players with zero and absent scores, and distinguish missing winner name/result', async () => {
  const matches = [
    { id: 'one', gameName: 'Game A', winnerId: 'me', winnerName: 'Test player', players: [{ userId: 'me', userName: 'Test player', score: 17 }, { userId: 'other', userName: 'Other player', score: 0 }] },
    { id: 'two', gameName: 'Game B', winnerId: 'other', winnerName: null, players: [{ userId: 'other', userName: 'Other player', score: null }] },
    { id: 'three', gameName: 'Game C', winnerId: null, winnerName: null, isSoloGame: true, players: [] },
  ];
  const view = await render(detail, { states: { session: { ...session, matches }, loading: false } });
  assert.match(view.html, /Vencedor registado: Test player/);
  assert.match(view.html, /Test player: 17/);
  assert.match(view.html, /Other player: 0/);
  assert.match(view.html, /Other player: Não definida/);
  assert.match(view.html, /Nome do vencedor indisponível/);
  assert.match(view.html, /Registo antigo com resultado incompleto/);
  assert.doesNotMatch(view.html, /Sem vencedor/);
});

test('standalone session registration passes context and returns to the same session after success', async () => {
  const view = await render('src/features/games/sessions/screens/RegisterSessionMatchScreen.tsx', { params: { sessionId: session.id }, stubRegisterForm: true });
  const props = view.calls.find(c => c[0] === 'registerForm')[1];
  assert.equal(props.sessionId, session.id);
  assert.equal(props.currentUser.id, 'me');
  assert.equal(props.disableScroll, undefined);
  props.onRegistered();
  assert.deepEqual(view.routes[0], ['dismissTo', { pathname: '/games/sessions/[id]', params: { id: session.id } }]);
});

test('planned game: chosen on the game page and changeable; optional; organizer changes it while open; registering starts with it', async () => {
  // CreateSessionScreen states: name, location, invited, saving, date, deadline, useDeadline, picker, inviteValidation, plannedGame, pickingGame.
  for (const language of ['pt', 'en']) {
    const fromPage = await render(create, { language, params: { gameId: 'game-w', gameName: 'Wingspan' }, states: { name: 'Noite de jogos', selectedIds: ['other'], sessionDate: future } });
    const t = key => fromPage.i18n.t(key, { ns: 'matches' });
    assert.ok(fromPage.html.includes(t('sessions.plannedGameOptional')) && fromPage.html.includes('Wingspan') && fromPage.html.includes(t('sessions.plannedFromGame')));
    await fromPage.press(`${t('sessions.plannedGameOptional')}: Wingspan`);
    assert.ok(fromPage.updates.some(([index, value]) => index === 'pickingGame' && value === true), 'opens the choice');
    await fromPage.press(language === 'pt' ? 'Criar sessão' : 'Create session');
    assert.equal(fromPage.calls.find(c => c[0] === 'createSession')[1].plannedGameId, 'game-w');
  }
  const cleared = await render(create, { params: { gameId: 'game-w', gameName: 'Wingspan' }, states: { name: 'Noite de jogos', selectedIds: ['other'], sessionDate: future, plannedGame: null } });
  assert.ok(cleared.controls.some(c => c.accessibilityLabel === 'Jogo previsto (opcional): Escolher jogo'));
  await cleared.press('Criar sessão');
  assert.equal('plannedGameId' in cleared.calls.find(c => c[0] === 'createSession')[1], false, 'a session without a game stays valid');

  const picker = await renderNative('src/features/games/sessions/components/PlannedGame.tsx', 'PlannedGamePicker', { visible: true, current: { id: 'game-w', name: 'Wingspan' }, onClose() {}, onPick: game => picked.push(game) },
    { library: [{ gameId: 'game-w', gameName: 'Wingspan', status: 1 }, { gameId: 'game-s', gameName: 'Meeple Teste Solo', status: 3 }] });
  const picked = [];
  assert.ok(picker.html.indexOf('Wingspan') < picker.html.indexOf('Meeple Teste Solo'), 'owned games first');
  await picker.press('Sem jogo definido');
  await picker.press('Meeple Teste Solo');
  assert.deepEqual(picked, [null, { id: 'game-s', name: 'Meeple Teste Solo', imageUrl: undefined }]);

  // Detail: the organizer changes it while open; guests only see it; it never limits which games are recorded.
  const planned = { ...session, plannedGameId: 'game-w', plannedGameName: 'Wingspan' };
  const organizer = await render(detail, { params: { id: session.id }, states: { session: planned, loading: false, pickingGame: true }, services: { setPlannedGame: { ...planned, plannedGameId: null, plannedGameName: null } } });
  assert.ok(organizer.html.includes('Jogo previsto') && organizer.html.includes('Podem registar partidas de qualquer jogo.'));
  assert.ok(organizer.controls.some(c => c.accessibilityLabel === 'Alterar: Jogo previsto'));
  await organizer.press('Sem jogo definido');
  assert.deepEqual(organizer.calls.find(c => c[0] === 'setPlannedGame'), ['setPlannedGame', 'session-test', null]);
  const guest = await render(detail, { states: { session: { ...planned, organizerId: 'other' }, loading: false } });
  assert.ok(guest.html.includes('Wingspan') && !guest.controls.some(c => /^Alterar/.test(c.accessibilityLabel || '')));
  const closed = await render(detail, { states: { session: { ...planned, status: 'Closed' }, loading: false } });
  assert.ok(!closed.controls.some(c => /^Alterar/.test(c.accessibilityLabel || '')), 'not after the session ends');
  const undecided = await render(detail, { states: { session: session, loading: false } });
  assert.ok(undecided.html.includes('Por definir') && undecided.controls.some(c => c.accessibilityLabel === 'Escolher jogo: Jogo previsto'));
  const active = await render(detail, { states: { session: { ...planned, status: 'Active' }, loading: false }, stubRegisterForm: true });
  await active.press('Registar partida nesta sessão');
  assert.deepEqual(active.routes[0], { pathname: '/games/sessions/register', params: { sessionId: session.id, gameId: 'game-w' } });
  const register = await render('src/features/games/sessions/screens/RegisterSessionMatchScreen.tsx', { params: { sessionId: session.id, gameId: 'game-w' }, stubRegisterForm: true, states: { initialGame: { id: 'game-w', name: 'Wingspan' } } });
  const props = register.calls.find(c => c[0] === 'registerForm')[1];
  assert.equal(props.sessionId, session.id, 'the match stays in the session');
  assert.equal(props.initialGame.id, 'game-w', 'starts with the planned game; the form lets you change it');
});

test('campaign list retains status sections, zero ratings and existing destinations', async () => {
  const view = await render(campaigns, { states: { campaigns: [campaign], loading: false }, language: 'en' });
  assert.match(view.html, /0.0/);
  await view.press(campaign.name);
  assert.equal(view.routes[0], '/(app)/games/campaigns/campaign-test');
  await view.press('New');
  assert.equal(view.routes[1], '/(app)/games/campaigns/create');
});

test('campaign list failure has a working retry and is not an empty campaign list', async () => {
  const view = await render(campaigns, { states: { loading: false, loadError: true }, services: { getMine: [] } });
  assert.doesNotMatch(view.html, /Cria uma campanha/);
  await view.press('Tentar novamente');
  assert.equal(view.calls.some(c => c[0] === 'getMine'), true);
});

test('campaign creation keeps game lock, name minimum, request and success navigation', async () => {
  const game = { id: 'game-test', name: 'Test-only game', supportsCampaign: true };
  const view = await render(createCampaign, { params: { gameId: game.id, gameName: game.name }, states: { selectedGame: game, name: ' Test campaign ', notes: ' Notes ' }, services: { create: campaign } });
  assert.equal(view.controls.find(c => c.accessibilityLabel === 'Mudar jogo').disabled, true);
  await view.press('Criar campanha');
  assert.deepEqual(view.calls.find(c => c[0] === 'create')[1], { name: 'Test campaign', gameId: game.id, notes: 'Notes' });
  await confirm(view);
  assert.equal(view.routes[0][1].params.id, campaign.id);
  const invalid = await render(createCampaign, { states: { selectedGame: game, name: 'a' } });
  assert.equal(invalid.controls.find(c => c.accessibilityLabel === 'Criar campanha').disabled, true);
});

test('campaign invitation response and member removal preserve requests and confirmation', async () => {
  const invited = { ...campaign, creatorId: 'other', members: [{ userId: 'me', userName: 'Test player', status: 'Pending' }] };
  const view = await render(campaignDetail, { states: { campaign: invited, loading: false }, services: { respondInvite: undefined, getById: invited } });
  await view.press('Aceitar');
  assert.deepEqual(view.calls.find(c => c[0] === 'respondInvite'), ['respondInvite', 'game-id', true]);
  const members = await render(campaignDetail, { states: { campaign: campaign, loading: false, tab: 'members' }, services: { removeMember: undefined, getById: campaign } });
  await members.press('Remover Other player');
  assert.equal(members.calls.some(c => c[0] === 'removeMember'), false);
  await confirm(members, 'destructive');
  assert.deepEqual(members.calls.find(c => c[0] === 'removeMember'), ['removeMember', 'game-id', 'other']);
});

test('campaign new encounter passes only the campaign id, on narrow screens too', async () => {
  const view = await render(campaignDetail, { states: { campaign: campaign, loading: false }, width: 320, fontScale: 1.6 });
  await view.press('Novo encontro');
  assert.deepEqual(view.routes[0].params, params);
});

test('campaign completion, abandonment and leaving retain confirmation and existing service calls', async () => {
  for (const [label, method] of [['Concluir campanha', 'complete'], ['Abandonar campanha', 'abandon']]) {
    const view = await render(campaignDetail, { states: { campaign: campaign, loading: false }, services: { [method]: undefined, getById: campaign } });
    await view.press(label);
    assert.equal(view.calls.some(c => c[0] === method), false);
    await confirm(view);
    assert.deepEqual(view.calls.find(c => c[0] === method), [method, 'game-id']);
  }
  const member = { ...campaign, creatorId: 'other' };
  const view = await render(campaignDetail, { states: { campaign: member, loading: false, tab: 'members' }, services: { leave: undefined } });
  await view.press('Sair da campanha');
  assert.equal(view.calls.some(c => c[0] === 'leave'), false);
  await confirm(view, 'destructive');
  assert.deepEqual(view.calls.find(c => c[0] === 'leave'), ['leave', 'game-id']);
  assert.equal(view.routes.at(-1), 'back');
});

test('session and campaign detail failures have translated retry actions using existing services', async () => {
  const sessions = await render(detail, { states: { loading: false, loadError: true }, services: { getById: session } });
  assert.match(sessions.html, /Não foi possível carregar/);
  await sessions.press('Tentar novamente');
  assert.deepEqual(sessions.calls.find(c => c[0] === 'getById'), ['getById', 'game-id']);
  const campaigns = await render(campaignDetail, { states: { loading: false, loadError: true }, services: { getById: campaign } });
  assert.match(campaigns.html, /Não foi possível carregar/);
  await campaigns.press('Tentar novamente');
  assert.deepEqual(campaigns.calls.find(c => c[0] === 'getById'), ['getById', 'game-id']);
});

test('campaign notes and journal requests preserve trimmed text, optional rating and zero', async () => {
  const view = await render(campaignDetail, { states: { campaign: campaign, loading: false, tab: 'notes', editingNotes: true, notesDraft: ' New notes ' }, services: { update: undefined, getById: campaign } });
  await view.press('Guardar');
  assert.deepEqual(view.calls.find(c => c[0] === 'update')[2], { name: campaign.name, notes: 'New notes' });
  // The encounter's ratings are read here; rating, private note and photos are kept in the match's diary, with its rules.
  const entries = [{ id: 'e1', userId: 'me', userName: 'Test player', personalRating: 0, tags: 'tag' }, { id: 'e2', userId: 'other', userName: 'Other player', personalRating: null, notes: 'OTHER_PRIVATE' }];
  const diary = await render(campaignDetail, { params: { id: campaign.id }, states: { campaign: campaign, loading: false, journalEntries: { 'match-test': entries }, expandedMatch: 'match-test' } });
  assert.match(diary.html, /Test player \(tu\)/); assert.match(diary.html, />0,0</, 'zero is a rating'); assert.match(diary.html, /#tag/);
  assert.match(diary.html, /Avaliar/, 'who has not rated yet'); assert.doesNotMatch(diary.html, /OTHER_PRIVATE/, 'no one else\'s note');
  assert.equal(diary.calls.some(c => c[0] === 'upsertJournalEntry'), false, 'no second way to save a rating');
  await diary.press('Abrir o teu diário desta partida');
  assert.deepEqual(diary.routes.at(-1), { pathname: '/games/matches/[id]/journal', params: { id: 'match-test' } });
});

test('the encounter opens the match registration with the campaign: its game, fixed, and its accepted members', async () => {
  const view = await render(encounter, { params, stubRegisterForm: true, captureEffects: true, services: { getById: id => id === campaign.id ? campaign : campaignGame } });
  for (const effect of view.effects) effect();
  await new Promise(setImmediate); await new Promise(setImmediate);
  const pending = { ...campaign, members: [...campaign.members, { userId: 'invited', userName: 'Invited', status: 'Pending' }] };
  const loaded = await render(encounter, { params, stubRegisterForm: true, states: { context: { campaign: pending, game: campaignGame } } });
  const props = loaded.calls.find(c => c[0] === 'registerForm')[1];
  assert.equal(props.campaign.id, campaign.id); assert.equal(props.campaign.game.id, 'game-test');
  assert.deepEqual(props.campaign.members.map(m => m.userId), ['me', 'other'], 'accepted members only');
  assert.deepEqual(view.calls.filter(c => c[0] === 'getById').map(c => c[1]), [campaign.id, 'game-test'], 'read from the API, not from the route');
  const outsider = await render(encounter, { params, stubRegisterForm: true, user: { id: 'stranger' }, states: { context: { campaign, game: campaignGame } } });
  assert.equal(outsider.calls.some(c => c[0] === 'registerForm'), false); assert.match(outsider.html, /Só membros da campanha podem registar encontros/);
  const failed = await render(encounter, { params, stubRegisterForm: true, states: { failed: true } });
  assert.match(failed.html, /Não foi possível carregar a campanha/); assert.ok(failed.controls.some(c => c.accessibilityLabel === 'Tentar novamente'));
});

test('an encounter is the registration: game cannot change, members only, title, and one atomic request with the draft key', async () => {
  const form = 'src/features/games/matches/components/RegisterMatchForm.tsx';
  const props = { currentUser: { id: 'me', userName: 'Test player' }, campaign: { id: campaign.id, name: campaign.name, game: campaignGame, members: [{ userId: 'me', userName: 'Test player' }, { userId: 'other', userName: 'Other player' }] } };
  const start = await renderNative(form, 'default', props, { friends: [{ id: 'friend', userName: 'Not a member' }] });
  assert.match(start.html, /Novo encontro/); assert.match(start.html, /Test-only campaign/); assert.match(start.html, /Título do encontro/);
  assert.equal(start.controls.some(c => c.accessibilityLabel === 'Mudar de jogo'), false, 'the game is the campaign\'s');
  assert.ok(start.controls.some(c => c.accessibilityLabel === 'Other player')); assert.equal(start.controls.some(c => c.accessibilityLabel === 'Not a member'), false);
  const players = [{ id: 'me', username: 'Test player', score: '', isWinner: true }, { id: 'other', username: 'Other player', score: '', isWinner: false }];
  const save = await renderNative(form, 'default', props, { states: { step: 2, playerState: players, duration: { hours: '', minutes: '', method: 'Unknown', confirmed: false }, personalRating: 0, encounterTitle: ' Cenário 3 ' }, services: { addMatch: undefined } });
  await Promise.all([save.press('Guardar partida'), save.press('Guardar partida')]);
  const sent = save.calls.filter(c => c[0] === 'submitMatch').map(c => c[1]);
  assert.equal(sent.length, 1, 'several taps send one request');
  const request = save.load('src/features/games/matches/utils/mapMatchFormToRequest.ts').mapMatchFormToRequest(sent[0]);
  assert.equal(request.campaignId, campaign.id); assert.equal(request.addToCampaign, true); assert.equal(request.campaignSessionTitle, 'Cenário 3');
  assert.equal(request.gameId, 'game-test'); assert.match(request.clientRequestId, /^[0-9a-f-]{36}$/); assert.equal(request.personalRating, 0);
  assert.equal(save.calls.some(c => c[0] === 'addMatch'), false, 'no second request to associate it');
  const failed = await renderNative(form, 'default', props, { error: 'Sem ligação à Internet.', states: { step: 2, playerState: players, duration: { hours: '', minutes: '', method: 'Unknown', confirmed: false }, personalRating: 0, encounterTitle: 'X' } });
  await failed.press('Guardar partida'); await failed.press('Guardar partida');
  const tries = failed.calls.filter(c => c[0] === 'submitMatch').map(c => c[1].clientRequestId);
  assert.equal(tries.length, 2); assert.equal(tries[0], tries[1], 'a retry after a failure sends the same key');
  assert.ok(!failed.updates.some(u => u[0] === 'encounterTitle'), 'the title stays');
});

test('campaign detail: encounter title and removal only for who may, with confirmation', async () => {
  const withRights = { ...campaign, matches: [{ ...campaign.matches[0], canEdit: true, canRemove: true }] };
  const view = await render(campaignDetail, { params: { id: campaign.id }, states: { campaign: withRights, loading: false, expandedMatch: 'match-test', titleEdit: { matchId: 'match-test', title: ' Novo título ' } }, services: { updateEncounter: undefined, removeMatch: undefined, getById: withRights } });
  await view.press('Guardar');
  assert.deepEqual(view.calls.find(c => c[0] === 'updateEncounter'), ['updateEncounter', campaign.id, 'match-test', 'Novo título']);
  await view.press('Retirar da campanha'); await confirm(view, 'destructive');
  assert.deepEqual(view.calls.find(c => c[0] === 'removeMatch'), ['removeMatch', campaign.id, 'match-test']);
  const reader = await render(campaignDetail, { states: { campaign: campaign, loading: false, expandedMatch: 'match-test' } });
  assert.equal(reader.controls.some(c => c.accessibilityLabel === 'Mudar título' || c.accessibilityLabel === 'Retirar da campanha'), false);
});

test('all seven screens translate headings and existing actions in English', async () => {
  for (const [file, states] of [[list, { loading: false }], [create, {}], [detail, { session, loading: false }], [campaigns, { campaigns: [campaign], loading: false }], [createCampaign, {}], [campaignDetail, { campaign, loading: false }], [encounter, {}]]) {
    const view = await render(file, { states, language: 'en', params, stubRegisterForm: true });
    assert.doesNotMatch(view.html, /Criar sessão|Sessões|Prazo de resposta|Quem jogou hoje|Registar encontro|Não definido|A tua avaliação/);
    assert.doesNotMatch(view.html, /sessions\.(?:title|tabs|deadline)|encounter\.(?:title|submit)|ui\.detailTitle/);
  }
});

test('sessions and campaigns: search and game filter narrow the list and its counts; no results offers clearing', async () => {
  const sessions = [{ ...session, id: 's1', name: 'Noite de Wingspan', status: 'Active', plannedGameId: 'w', plannedGameName: 'Wingspan' },
    { ...session, id: 's2', name: 'Domingo', status: 'Active' }, { ...session, id: 's3', name: 'Outra', status: 'Upcoming', plannedGameId: 'w', plannedGameName: 'Wingspan' }];
  const byGame = await render(list, { states: { sessions: sessions, loading: false, loaded: true, tab: 'Active', planned: 'w' } });
  assert.deepEqual(byGame.lists[0].data.map(s => s.id), ['s1']);
  assert.ok(byGame.controls.some(c => c.accessibilityLabel === 'Agendadas, 1') && byGame.controls.some(c => c.accessibilityLabel === 'A decorrer, 1'), 'counts follow the filter');
  assert.ok(byGame.controls.some(c => c.accessibilityLabel === 'Retirar filtro: Jogo previsto: Wingspan'));
  const undecided = await render(list, { states: { sessions: sessions, loading: false, loaded: true, tab: 'Active', planned: 'none' } });
  assert.deepEqual(undecided.lists[0].data.map(s => s.id), ['s2']);
  const searched = await render(list, { states: { sessions: sessions, loading: false, loaded: true, tab: 'Active', search: 'zzz' } });
  assert.match(searched.html, /Nenhum resultado com estes filtros/);
  await searched.press('Limpar filtros');
  assert.ok(searched.updates.some(([i, v]) => i === 'search' && v === ''));
  const many = [campaign, { ...campaign, id: 'c2', name: 'Outra campanha', gameId: 'other', gameName: 'Other game', status: 'Completed' }];
  const camps = await render(campaigns, { states: { campaigns: many, loading: false, gameId: 'game-test' } });
  assert.ok(camps.html.includes('Test-only campaign') && !camps.html.includes('Outra campanha'));
  assert.ok(camps.controls.some(c => c.accessibilityLabel === 'Concluídas, 0'), 'status counts follow the game filter');
  const none = await render(campaigns, { states: { campaigns: many, loading: false, search: 'zzz' } });
  assert.match(none.html, /Nenhuma campanha com esta pesquisa ou filtro/);
});

test('E8-06: once loaded, an empty tab gives way to the first tab with sessions; a tab with sessions stays', async () => {
  const session = { id: 's1', name: 'Noite de jogos', status: 'Upcoming', organizerId: 'me', players: [], scheduledStartDate: '2026-12-30T19:00:00Z' };
  const empty = await render(list, { states: { sessions: [session], loading: false, loaded: true, tab: 'Active' }, services: { getMine: [session] } });
  assert.ok(empty.updates.some(u => u[0] === 'tab' && u[1] === 'Upcoming'), JSON.stringify(empty.updates));
  const kept = await render(list, { states: { sessions: [session], loading: false, loaded: true, tab: 'Upcoming' }, services: { getMine: [session] } });
  assert.ok(!kept.updates.some(u => u[0] === 'tab'));
  const before = await render(list, { states: { sessions: [], loading: true, loaded: false, tab: 'Active' } });
  assert.ok(!before.updates.some(u => u[0] === 'tab'), 'nothing is chosen before the list arrives');
});
