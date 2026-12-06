import { useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatDuration } from '@/src/ui/format';
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import { useTranslation } from "react-i18next";
import StatisticsHeader from "../components/StatisticsHeader";
import GameCover from "@/src/ui/GameCover";
import { Button } from "@/src/ui/components";
import { APP_THEME as theme } from "@/src/styles/clubTheme";
import { MatchPage, Metric, Mode, Query, GroupContext } from "../types/Statistics";
import service from "../services/statisticsService";
import { inclusiveEnd } from "../utils/period";
import { styles } from "../styles/statisticsStyles";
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
 const date=(iso:string)=>formatDate(iso,i18n.language,query.timeZone);
 const num=(v:number)=>new Intl.NumberFormat(i18n.language,{maximumFractionDigits:2}).format(v);
 return <SafeAreaView style={styles.screen} edges={["top","left","right"]}><ScrollView contentContainerStyle={styles.content}>
  <StatisticsHeader title={t("supportingTitle")} subtitle={t(`metrics.${metric}`)} backLabel={t("back")} onBack={back}/>
  <Text style={styles.text}>{query.start} — {inclusiveEnd(query.endExclusive)}{bucket?` · ${bucket}`:""}</Text>
  <Text style={styles.muted}>{t("timeZone",{zone:query.timeZone})}{query.mode?` · ${t(`modes.${query.mode}`)}`:""}</Text>
  {friendId&&groupContext&&<Text style={styles.muted}>{t(`groupContexts.${groupContext}`)}</Text>}
  {visiblePage&&<Text style={styles.text}>{t("matchCount",{count:visiblePage.total})}</Text>}
  {/* These lists join two states: a valid «Não definido» choice and older records with an incomplete result. */}
  {(metric==="undefined"||metric==="unknown-pair")&&<Text style={styles.muted}>{t("withoutKnownExplanation")}</Text>}
  {visiblePage?.items.map(match=><TouchableOpacity key={match.id} style={styles.card} accessibilityRole="button" accessibilityLabel={match.gameName} onPress={()=>router.push({pathname:"/games/matches/[id]",params:{id:match.id}})}>
   <View style={styles.gameRow}><GameCover uri={match.gameImageUrl} style={styles.cover}/><View style={styles.grow}>
    <Text style={styles.gameName}>{match.gameName}</Text><Text style={styles.muted}>{date(match.matchDate)} · {t(`modes.${match.gameMode}`)}</Text>
   </View></View>
   <Text style={styles.text}>{match.resultSource==="Legacy"?t("legacyItem"):match.outcome?t(`outcomes.${match.outcome}`):t("undefinedItem")}{match.gameMode==="COOPERATIVE"?` · ${t("teamResult")}`:""}</Text>
   <Text style={styles.muted}>{t("recordedTime")}: {match.durationInMinutes==null?t("unavailable"):formatDuration(match.durationInMinutes,i18n.language)}</Text>
   {match.score!=null&&<Text style={styles.text}>{t("myScore")}: {num(match.score)}</Text>}
   {friendId&&<Text style={styles.text}>{t("friendScore")}: {match.friendScore==null?t("unavailable"):num(match.friendScore)}</Text>}
   {friendId&&<Text style={styles.text}>{t("friendResult")}: {match.resultSource==="Legacy"?t("legacyItem"):match.friendOutcome==="Undefined"?t("undefinedItem"):match.friendOutcome?t(`outcomes.${match.friendOutcome}`):t("unavailable")}</Text>}
   <Text style={styles.text}>{t("myRating")}: {match.personalRating==null?t("unrated"):`${num(match.personalRating)}/10`}</Text>
   <Text style={styles.link}>{t("details")} ›</Text>
  </TouchableOpacity>)}
  {visibleLoading&&<View accessibilityState={{busy:true}}><ActivityIndicator color={theme.colors.primary}/><Text style={styles.muted}>{t("loading")}</Text></View>}
  {error&&<View style={styles.stack}><Text style={styles.text} accessibilityRole="alert">{t("error")}</Text><Button title={t("retry")} onPress={()=>setRefresh(n=>n+1)}/></View>}
  {!visibleLoading&&!error&&visiblePage?.total===0&&<Text style={styles.text}>{t("empty")}</Text>}
  {!visibleLoading&&!error&&visiblePage&&visiblePage.items.length<visiblePage.total&&<Button title={t("more")} onPress={()=>setOffset(visiblePage.items.length)}/>}
 </ScrollView></SafeAreaView>;
}
