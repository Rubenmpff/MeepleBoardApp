// Static proposal fixtures only. No HTTP, credentials or persistence.
export const game = { id: 'proposal-game', name: 'Wingspan', yearPublished: 2019, isExpansion: false, imageUrl: null, bggId: null,
  minPlayers: 1, maxPlayers: 5, minPlayTime: 40, maxPlayTime: 70, supportsSoloMode: true,
  meepleBoardScore: 84, meepleBoardRatingsCount: 12, meepleBoardRaters: 4,
  description: 'Uma proposta visual com dados fictícios. A página conserva as áreas e os componentes atuais do jogo, incluindo a descrição, a tua experiência e as restantes secções.', expansions: [] };
const user = { id: 'proposal-me', userName: 'Tu' };
const history = [18, 11, 4].map((day, i) => ({id: `proposal-match-${i}`, gameId: game.id, gameName: game.name,
  matchDate: `2026-10-${String(day).padStart(2,'0')}T19:00:00Z`, durationInMinutes: 60, personalRating: 8,
  gameMode: 'COMPETITIVE', result: 'Win', winnerIds: [i === 1 ? 'proposal-friend' : user.id], journalStatus: 'Closed',
  players: [{userId: user.id, userName: 'Tu', outcome: i === 1 ? 'Loss' : 'Win', isWinner: i !== 1},
    {userId:'proposal-friend',userName:'Leonor',outcome:i===1?'Win':'Loss',isWinner:i===1}] }));
export const friendlyErrorMessage = (_: unknown, fallback: string) => fallback;
const reject = async () => { throw new Error('Maqueta sem escritas'); };
export default {
  async get(url: string) {
    let data: any = [];
    if (url === '/game/proposal-game') data = game;
    else if (url === '/users/me') data = user;
    else if (url.includes('/durations')) data = null;
    else if (url.includes('history/game/')) data = history;
    else if (url.includes('rating/game/')) data = {rating:8,hasRating:true};
    else if (url.includes('friend-owners') || url.includes('/experiences')) data = {items:[],total:0};
    else if (url === '/users/proposal-me/games') data = [{id:'proposal-entry',gameId:game.id,gameName:game.name,status:1}];
    return {data,status:200};
  }, post: reject, put: reject, patch: reject, delete: reject,
};
