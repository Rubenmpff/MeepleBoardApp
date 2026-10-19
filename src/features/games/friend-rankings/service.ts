import api from '@/src/services/api';
import getEnvVars from '@/src/constants/env';
import type {Ranking,Review,Visibility,Metric,Period,Choice,RankingScope} from './model';
import {confirmation} from './model';
const base='/friend-rankings';
function local(){const {API_MODE,API_URL}=getEnvVars();return API_MODE==='local'&&new URL(API_URL).port==='5099'}
function guard(){if(!local())throw new Error('Rankings disponíveis apenas em DeviceTests.')}
const service={
 async available(){if(!local())return false;try{const {API_URL}=getEnvVars();const h=(await api.get(new URL('/device-test/health',API_URL).toString())).data;
 if(h?.environment!=='DeviceTests'||h?.database!=='MeepleBoard_DeviceTests'||h?.externalDelivery!==false)return false;
 return (await api.get(base+'/availability')).data?.available===true;}catch{return false}},
 async preference():Promise<Visibility>{guard();return (await api.get(base+'/preferences')).data.visibility},
 async savePreference(visibility:Visibility){guard();await api.put(base+'/preferences',{visibility,...(visibility==='Public'?{consentVersion:'public-v1'}:{})})},
 async ranking(gameId:string,metric:Metric,period:Period,timeZone:string,offset=0,scope:RankingScope='friends',cursor?:string):Promise<Ranking>{guard();return (await api.get(`${base}/games/${gameId}`,{params:{metric,period,timeZone,offset:scope==='world'?0:offset,scope,cursor,limit:30}})).data},
 async history(gameId:string,period:Period,timeZone:string,offset=0,includeConfirmed=false):Promise<{items:Review[];total:number}>{guard();return (await api.get(base+'/history',{params:{gameId,period,timeZone,offset,limit:20,includeConfirmed}})).data},
 async review(id:string):Promise<Review>{guard();return (await api.get(`${base}/matches/${id}`)).data},
 async confirm(choices:Choice[]){guard();await api.post(base+'/confirmations',{items:choices.map(confirmation)})},
 async remove(id:string,participation:boolean){guard();await api.post(base+'/declarations/remove',{items:[{matchId:id,participation,result:!participation}]})},
 async contest(review:Review,reason:string,detail:string){guard();await api.post(`${base}/matches/${review.matchId}/contests`,{resultRevision:review.resultRevision,reason,detail})},
 async close(review:Review,id:string,action:'Resolve'|'Withdraw'){guard();await api.post(`${base}/contests/${id}/close`,{resultRevision:review.resultRevision,action})},
 async correct(review:Review,result:string,resultPlayerIds:string[],sharedVictoryAllowed:boolean,mode:string){guard();await api.post(`${base}/matches/${review.matchId}/correction`,{participationRevision:review.participationRevision,resultRevision:review.resultRevision,mode,result,resultPlayerIds,sharedVictoryAllowed})},
};
export default service;
