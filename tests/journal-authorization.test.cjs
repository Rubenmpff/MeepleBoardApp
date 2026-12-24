const test = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const journal = 'src/features/games/journal/screens/MatchJournalScreen.tsx';
const detail = 'src/features/games/matches/screens/MatchDetailScreen.tsx';
const campaignScreen = 'src/features/games/campaigns/screens/CampaignDetailScreen.tsx';
const match = { id: 'match-test', gameId: 'game-test', gameName: 'Isolated game', players: [{ userId: 'me' }, { userId: 'other' }], journalStatus: 'Open' };
const entries = [{ id: 'own', userId: 'me', userName: 'Me', personalRating: 0, notes: 'OWN_PRIVATE', tags: 'own-tag', photoUrls: [] }, { id: 'other', userId: 'other', userName: 'Other', personalRating: 7, notes: 'FOREIGN_PRIVATE', tags: 'shared-tag', photoUrls: [] }];
// The diary holds only your own content; the participants' ratings and tags are on the match page (approved 18/10/2026).
for (const language of ['pt', 'en']) test(`Journal keeps own notes private; participant ratings/tags (zero included) are on the match page, never notes (${language})`, async () => {
  const ui = await renderNative(journal, 'default', {}, { language, states: { match: match, entries: entries, loading: false, personalRating: 0, notes: 'OWN_PRIVATE' } });
  assert.ok(!ui.html.includes('FOREIGN_PRIVATE'));
  assert.ok(!ui.html.includes('shared-tag'), 'the others are not in my diary');
  const page = await renderNative(detail, 'default', {}, { language, states: { match: { ...match, matchDate: '2026-10-06T12:00:00Z', players: [{ userId: 'me', userName: 'Me' }, { userId: 'other', userName: 'Other' }] }, loading: false, entries: [entries[0], { ...entries[1], personalRating: 0 }], viewingPlayer: 'other' }, params: { id: 'match-test' } });
  assert.ok(page.html.includes('#shared-tag') && page.html.includes('0 / 10'));
  assert.ok(!page.html.includes('FOREIGN_PRIVATE'), 'no one else\'s note');
  assert.ok(ui.inputs.some(input => input.value === 'OWN_PRIVATE'));
  // The saved rating (zero) is closed: shown, not editable; the private note and tags still save.
  assert.ok(ui.html.includes(ui.i18n.t('diary.locked', { ns: 'matches' })));
  assert.ok(!ui.controls.some(control => control.accessibilityLabel === ui.i18n.t('rating.plus', { ns: 'matches' })));
  assert.ok(ui.controls.some(control => control.accessibilityLabel === ui.i18n.t('diary.save', { ns: 'matches' })));
  assert.ok(ui.inputs.some(input => input.accessibilityLabel === ui.i18n.t('diary.note', { ns: 'matches' })));
});

const campaign = { id: 'campaign-test', name: 'Isolated campaign', gameId: 'game-test', status: 'Active', creatorId: 'me', members: [{ userId: 'me', userName: 'Me', status: 'Accepted' }], matches: [{ id: 'encounter', matchId: 'match-test', matchDate: '2026-10-06T12:00:00Z', sessionTitle: 'Encounter', canReadJournal: true }] };
test('Campaign membership alone never enables the journal editor', async () => {
  const data = { ...campaign, matches: campaign.matches.map(match => ({ ...match, canReadJournal: false })) };
  const ui = await renderNative(campaignScreen, 'default', {}, { states: { campaign: data, loading: false, journalEntries: { 'match-test': entries }, expandedMatch: 'match-test' } });
  assert.ok(ui.controls.find(control => control.accessibilityLabel === 'Encounter').disabled);
  assert.ok(!ui.controls.some(control => control.accessibilityLabel === 'Guardar avaliação'));
  assert.ok(!ui.html.includes('FOREIGN_PRIVATE'));
  assert.ok(ui.html.includes('Apenas participantes'));
});
test('Campaign participant reads shared ratings and tags, never notes (not even their own: those stay in the match diary)', async () => {
  const ui = await renderNative(campaignScreen, 'default', {}, { states: { campaign: campaign, loading: false, journalEntries: { 'match-test': entries }, expandedMatch: 'match-test' } });
  assert.ok(!ui.html.includes('OWN_PRIVATE') && !ui.html.includes('FOREIGN_PRIVATE'));
  assert.ok(ui.html.includes('shared-tag'));
  assert.ok(ui.controls.some(c => c.accessibilityLabel === 'Abrir o teu diário desta partida'), 'the own diary, with its rules, is one tap away');
});
test('Preserved legacy photos count toward the upload cap without exposing public URLs', async () => {
  const ui = await renderNative(journal, 'default', {}, { states: { match: match, entries: [{ ...entries[0], unavailablePhotoCount: 5 }], loading: false } });
  assert.ok(ui.html.includes('5 de 5'));
  assert.ok(ui.html.includes('fotografias antigas preservadas'));
  assert.ok(!ui.controls.some(control => control.accessibilityLabel === 'Adicionar fotografia'));
});
test('Photo source sends authentication only to the API and rejects public/external URLs', async () => {
  const ui = await renderNative(journal, 'default', {}, { states: { match: match, loading: false } });
  const source = ui.load('src/features/games/journal/components/JournalPhoto.tsx').journalPhotoSource;
  const path = '/MeepleBoard/campaigns/matches/12345678-1234-1234-1234-123456789012/journal/photos/12345678-1234-1234-1234-123456789013/' + 'a'.repeat(64);
  const result = source(path, 'https://api.isolated.invalid/MeepleBoard', 'isolated-fixture-token');
  assert.equal(result.uri, 'https://api.isolated.invalid' + path);
  assert.equal(result.headers.Authorization, 'Bearer isolated-fixture-token');
  assert.equal(result.cache, 'reload');
  for (const uri of ['https://res.cloudinary.com/public.jpg', '//evil.invalid/image', '/MeepleBoard/auth/login', path + '?token=secret']) assert.equal(source(uri, 'https://api.isolated.invalid', 'fixture'), undefined);
  assert.equal(source(path, 'https://api.isolated.invalid', ''), undefined);
});
