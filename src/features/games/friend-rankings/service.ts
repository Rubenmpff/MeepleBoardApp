import api from '@/src/services/api';
import type {Ranking,Review,Visibility,Metric,Period,Choice,RankingScope} from './model';
import {confirmation} from './model';
const base='/friend-rankings';
const service={
 // RK01: served by the API itself; an API without the routes (older deployment) answers 404 and hides them.
 async available(){try{return (await api.get(base+'/availability')).data?.available===true}catch{return false}},
 async preference():Promise<Visibility>{return (await api.get(base+'/preferences')).data.visibility},
 async savePreference(visibility:Visibility){await api.put(base+'/preferences',{visibility,...(visibility==='Public'?{consentVersion:'public-v1'}:{})})},
 async ranking(gameId:string,metric:Metric,period:Period,timeZone:string,offset=0,scope:RankingScope='friends',cursor?:string):Promise<Ranking>{return (await api.get(`${base}/games/${gameId}`,{params:{metric,period,timeZone,offset:scope==='world'?0:offset,scope,cursor,limit:30}})).data},
 async history(gameId:string,period:Period,timeZone:string,offset=0,includeConfirmed=false):Promise<{items:Review[];total:number}>{return (await api.get(base+'/history',{params:{gameId,period,timeZone,offset,limit:20,includeConfirmed}})).data},
 async review(id:string):Promise<Review>{return (await api.get(`${base}/matches/${id}`)).data},
 async confirm(choices:Choice[]){await api.post(base+'/confirmations',{items:choices.map(confirmation)})},
 async remove(id:string,participation:boolean){await api.post(base+'/declarations/remove',{items:[{matchId:id,participation,result:!participation}]})},
 async contest(review:Review,reason:string,detail:string){await api.post(`${base}/matches/${review.matchId}/contests`,{resultRevision:review.resultRevision,reason,detail})},
 async close(review:Review,id:string,action:'Resolve'|'Withdraw'){await api.post(`${base}/contests/${id}/close`,{resultRevision:review.resultRevision,action})},
 async correct(review:Review,result:string,resultPlayerIds:string[],sharedVictoryAllowed:boolean,mode:string){await api.post(`${base}/matches/${review.matchId}/correction`,{participationRevision:review.participationRevision,resultRevision:review.resultRevision,mode,result,resultPlayerIds,sharedVictoryAllowed})},
};
export default service;
