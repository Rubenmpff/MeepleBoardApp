import { useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatDuration } from '@/src/ui/format';
import { useEffect, useState } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import { useTranslation } from "react-i18next";
import ScreenHeader from "@/src/ui/ScreenHeader";
import ScreenState from "@/src/ui/ScreenState";
import { Button, EmptyState, List, Note } from "@/src/ui/components";
import { ListToolbar } from "@/src/ui/Filters";
import { locale } from "@/src/ui/format";
import { colors, space, themedStyles } from "@/src/ui/theme";
import MatchHistoryRow from "@/src/features/games/matches/components/MatchHistoryRow";
import { MatchPage, Metric, Mode, Query, GroupContext } from "../types/Statistics";
import service from "../services/statisticsService";
import { inclusiveEnd } from "../utils/period";
export default function StatisticsMatchesScreen() {
 useThemeScheme();
 const account=useSelector((state:RootState)=>state.auth.user?.id);
 const params=useLocalSearchParams();const router=useRouter();const {t,i18n}=useTranslation("statistics");
 const value=(key:string)=>{const v=params[key];return Array.isArray(v)?v[0]:v;};
 const query:Query={start:value("start")??"",endExclusive:value("endExclusive")??"",timeZone:value("timeZone")??"UTC",gameId:value("gameId"),mode:value("mode") as Mode|undefined};
 const metric=(value("metric")??"all") as Metric,bucket=value("bucket"),friendId=value("friendId"), scoreValue=value("scoreValue"), groupContext=value("groupContext") as GroupContext | undefined, key=JSON.stringify({...query,metric,bucket,friendId,scoreValue,groupContext});
 const scope=key+account;
 const [loadedScope,setLoadedScope]=useState(scope);
 const [page,setPage]=useState<MatchPage|null>(null),[offset,setOffset]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(false),[refresh,setRefresh]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();let active=true;setLoading(true);setError(false);
  const requestOffset=loadedScope===scope?offset:0;
  if(requestOffset===0)setPage(null);
  const {metric,bucket,friendId,scoreValue,groupContext,...filter}=JSON.parse(key);
  service.matches(filter,metric,requestOffset,bucket,controller.signal,{friendId,groupContext,scoreValue:scoreValue==null?undefined:Number(scoreValue)}).then(result=>{if(active){setPage(previous=>({...result,items:requestOffset===0?result.items:[...(previous?.items??[]),...result.items]}));setLoadedScope(scope);if(requestOffset!==offset)setOffset(requestOffset);}})
   .catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;controller.abort();};
 },[key,offset,refresh,account]);
 const visiblePage=loadedScope===scope?page:null;
 const visibleLoading=loading||(!error&&loadedScope!==scope);
 const back=()=>router.canGoBack()?router.back():router.replace("/statistics");
 const day=(iso:string)=>formatDate(`${iso}T12:00:00Z`,i18n.language,"UTC");
 const num=(v:number)=>new Intl.NumberFormat(i18n.language,{maximumFractionDigits:2}).format(v);
 // The period in words; a month or day of the evolution chart is named the same way.
 const range=query.start?`${day(query.start)} – ${day(inclusiveEnd(query.endExclusive))}`:"";
 const bucketLabel=!bucket?null:bucket.length===7?new Intl.DateTimeFormat(locale(i18n.language),{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${bucket}-15T12:00:00Z`)):day(bucket);
 const scope2=[bucketLabel??range,query.mode?t(`modes.${query.mode}`):null,query.origin?t(`origins.${query.origin}`):null,friendId&&groupContext?t(`groupContexts.${groupContext}`):null].filter(Boolean).join(" · ");
 const extra=(match:MatchPage["items"][number])=>[
  match.durationInMinutes!=null?`${t("recordedTime")}: ${formatDuration(match.durationInMinutes,i18n.language)}`:null,
  match.score!=null?`${t("myScore")}: ${num(match.score)}`:null,
  friendId?`${t("friendScore")}: ${match.friendScore==null?t("unavailable"):num(match.friendScore)}`:null,
  friendId?`${t("friendResult")}: ${match.resultSource==="Legacy"?t("legacyItem"):match.friendOutcome==="Undefined"?t("undefinedItem"):match.friendOutcome?t(`outcomes.${match.friendOutcome}`):t("unavailable")}`:null,
 ].filter(Boolean) as string[];
 return <SafeAreaView style={s.screen} edges={["top","left","right"]}>
  <ScreenHeader title={t(`metrics.${metric}`)} subtitle={scope2} leftAccessibilityLabel={t("back")} onLeftPress={back}/>
  <ScrollView contentContainerStyle={s.content}>
   {/* These lists join two states: a valid «Não definido» choice and older records with an incomplete result. */}
   {(metric==="undefined"||metric==="unknown-pair")&&<Note>{t("withoutKnownExplanation")}</Note>}
   {visiblePage&&visiblePage.total>0&&<ListToolbar filterCount={0} count={t("matchCount",{count:visiblePage.total})}/>}
   {!!visiblePage?.items.length&&<List>{visiblePage.items.map((match,index)=><MatchHistoryRow key={match.id} item={match} first={index===0} timeZone={query.timeZone} extra={extra(match)}
    onPress={()=>router.push({pathname:"/games/matches/[id]",params:{id:match.id}})}/>)}</List>}
   {visibleLoading&&<ScreenState loading message={t("loading")}/>}
   {error&&<ScreenState error message={t("error")} onRetry={()=>setRefresh(n=>n+1)} retryLabel={t("retry")}/>}
   {!visibleLoading&&!error&&visiblePage?.total===0&&<EmptyState title={t("empty")}/>}
   {!visibleLoading&&!error&&visiblePage&&visiblePage.items.length<visiblePage.total&&<Button title={t("more")} onPress={()=>setOffset(visiblePage.items.length)}/>}
   <Note>{t("timeZone",{zone:query.timeZone})}</Note>
  </ScrollView>
 </SafeAreaView>;
}

const s=themedStyles(()=>({
 screen:{flex:1,backgroundColor:colors.background},
 content:{width:"100%",maxWidth:680,alignSelf:"center",padding:space.lg,paddingTop:space.xs,paddingBottom:40,gap:space.md},
}));
