// Stage 6.2 — game page: «Quem ganha» (C8, computed by the API) and D4 (the way to all your matches of the game).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');
const whoWins = 'src/features/games/catalog/components/WhoWins.tsx';
const history = 'src/features/games/matches/screens/MatchHistoryScreen.tsx';
const data = (o = {}) => ({ matches: 9, competitive: 7, decided: 6, draws: 1, shared: 1, cooperative: 2, cooperativeWins: 1, solo: 0, soloWins: 0, undefined: 1, legacy: 2,
  players: [{ userId: 'me', userName: 'Ana', wins: 4, matches: 7 }, { userId: 'c', userName: 'Carla', wins: 3, matches: 6 }, { userId: 't', userName: 'Tiago', wins: 0, matches: 2 }], ...o });

test('«Quem ganha»: wins per person in their colours, «Tu» for you, numbers beside names; what is apart is said, never turned into wins', async () => {
  const r = await renderNative(whoWins, 'default', { data: data(), me: 'me' });
  assert.match(r.html, /Quem ganha/); assert.match(r.html, /nas tuas 7 partidas competitivas com resultado/);
  assert.match(r.html, /Tu<\/span><span>4<\/span><span>de 7/); assert.match(r.html, /Carla<\/span><span>3<\/span><span>de 6/); assert.match(r.html, /Tiago<\/span><span>0<\/span><span>de 2/);
  assert.match(r.html, /1 vitória partilhada conta para cada vencedor · 1 empate no 1\.º sem vencedor · 1 sem resultado definido · 2 registos antigos sem resultado explícito ficam de fora/);
  assert.match(r.html, /Cooperativo: a equipa ganhou 1 de 2/);
});

test('«Quem ganha»: too few results says so instead of comparing; nothing at all without matches; only ties say nobody won', async () => {
  const few = await renderNative(whoWins, 'default', { data: data({ competitive: 2, decided: 2, draws: 0, players: [{ userId: 'me', userName: 'Ana', wins: 2, matches: 2 }] }), me: 'me' });
  assert.match(few.html, /Só 2 partidas competitivas com resultado\. Com 3 ou mais, vês aqui quem ganha\./);
  assert.doesNotMatch(few.html, /Tu<\/span><span>2/, 'no comparison with two matches');
  const none = await renderNative(whoWins, 'default', { data: data({ matches: 0, competitive: 0, decided: 0, draws: 0, cooperative: 0, legacy: 0, undefined: 0, players: [] }), me: 'me' });
  assert.equal(none.html, '');
  const ties = await renderNative(whoWins, 'default', { data: data({ decided: 0, draws: 3, shared: 0, players: [{ userId: 'me', userName: 'Ana', wins: 0, matches: 3 }, { userId: 'c', userName: 'Carla', wins: 0, matches: 3 }] }), me: 'me' });
  assert.match(ties.html, /Ninguém ganhou: todas terminaram em empate\./);
  const older = await renderNative(whoWins, 'default', { data: data({ competitive: 0, decided: 0, draws: 0, shared: 0, cooperative: 0, undefined: 0, legacy: 4, players: [] }), me: 'me' });
  assert.match(older.html, /4 registos antigos sem resultado explícito ficam de fora/); assert.doesNotMatch(older.html, /Tu</);
});

test('D4: the match history opened from a game page is filtered by that game', async () => {
  const r = await renderNative(history, 'default', {}, { params: { gameId: 'game-9' }, captureEffects: true });
  for (const effect of r.effects) { try { effect(); } catch { /* data loading is not part of this check */ } }
  const set = r.updates.map(u => typeof u[1] === 'function' ? (() => { try { return u[1]({ result: 'all', range: 'year' }); } catch { return null; } })() : u[1]).find(f => f && typeof f === 'object' && f.gameId);
  assert.equal(set?.gameId, 'game-9'); assert.equal(set?.range, 'all', 'all of your matches of the game');
});
