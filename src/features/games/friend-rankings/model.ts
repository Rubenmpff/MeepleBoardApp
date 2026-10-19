export type RankingScope = 'friends' | 'world';
export type Visibility = 'Off' | 'Private' | 'Friends' | 'Public';
export type Metric = 'matches' | 'wins';
export type Period = '30days' | 'year' | 'all';
export type Outcome = 'Win' | 'Loss' | 'Draw' | 'Undefined';
export interface RankingRow {userId:string;name:string;matches:number;results:number;wins:number;position:number|null;isMe:boolean}
export interface Ranking {visibility:Visibility;items:RankingRow[];myRow:RankingRow|null;total:number|null;scope?:RankingScope;nextCursor?:string|null;empty:boolean;start:string|null;endExclusive:string;asOf:string}
export interface Review {matchId:string;gameId:string;gameName:string;matchDate:string;gameMode:string|null;ownOutcome:Outcome;result:Outcome;sharedVictoryAllowed:boolean;
 players:{userId:string;name:string;outcome:Outcome|null}[];participationRevision:number;resultRevision:number;participationConfirmed:boolean;resultConfirmed:boolean;contested:boolean;canCorrect:boolean;
 contests:{id:string;reason:string;detail:string|null;openedRevision:number;isMine:boolean;canResolve:boolean}[]}
export interface Choice {review:Review;participation:boolean;result:boolean}
export function canConfirmResult(review:Review, participation:boolean){return review.ownOutcome!=='Undefined' && !review.contested && (participation||review.participationConfirmed)}
export function confirmation(choice:Choice){return {matchId:choice.review.matchId,participationRevision:choice.review.participationRevision,resultRevision:choice.review.resultRevision,confirmParticipation:choice.participation,confirmResult:choice.result}}
export function selectedCounts(choices:Choice[]){return choices.reduce((n,c)=>({participations:n.participations+(c.participation?1:0),results:n.results+(c.result?1:0),wins:n.wins+(c.result&&c.review.gameMode==='COMPETITIVE'&&c.review.ownOutcome==='Win'?1:0)}),{participations:0,results:0,wins:0})}
