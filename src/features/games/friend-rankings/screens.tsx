import React,{useCallback,useEffect,useRef,useState} from 'react';
import { AppState, ScrollView, ScrollViewInstance, View, useWindowDimensions } from 'react-native';
import { Text, TextInput } from '@/src/ui/Text';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {usePreventRemove} from 'expo-router/react-navigation';
import {useTranslation} from 'react-i18next';
import ScreenHeader from '@/src/ui/ScreenHeader';
import ScreenState from '@/src/ui/ScreenState';
import ScreenScroll from '@/src/ui/Screen';
import PrimaryButton from '@/src/ui/PrimaryButton';
import Sheet from '@/src/ui/Sheet';
import {Card,Disclosure,FilterChips,Glyph,Row,Section,Segmented} from '@/src/ui/components';
import {colors,isLarge,space,type, useThemeScheme } from '@/src/ui/theme';
import service from './service';
import {canConfirmResult,selectedCounts,Choice,Metric,Outcome,Period,Ranking,RankingRow,Review,Visibility,RankingScope} from './model';

const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const route=(view:string,id:string,name?:string,period?:string)=>({pathname:`/games/friend-rankings/${view}`,params:{id,name,period}} as never);
function useWords(){return useTranslation('friendRankings')}
function Caption({children}:React.PropsWithChildren){ useThemeScheme();return <Text style={type.caption}>{children}</Text>}
function Body({children}:React.PropsWithChildren){ useThemeScheme();return <Text style={type.body}>{children}</Text>}
function Frame({title,children,help}:React.PropsWithChildren<{title:string;help?:()=>void}>){ useThemeScheme();return <SafeAreaView style={{flex:1,backgroundColor:colors.background}} edges={['top','left','right']}><View style={{paddingHorizontal:space.lg}}><ScreenHeader title={title} rightIcon={help?'information-outline':undefined} onRightPress={help}/></View>{children}</SafeAreaView>}
function Gate({children}:React.PropsWithChildren){ useThemeScheme();const {t}=useWords();const [available,setAvailable]=useState<boolean|null>(null);useEffect(()=>{let active=true;service.available().then(v=>{if(active)setAvailable(v)});return()=>{active=false}},[]);return available?<>{children}</>:<Frame title={t('title')}><ScreenState loading={available===null} message={t(available===null?'loading':'unavailable')}/></Frame>}
function Fail({retry}: {retry:()=>void}){ useThemeScheme();const {t}=useWords();return <ScreenState error message={t('error')} onRetry={retry} retryLabel={t('retry')}/>}
function Help({visible,onClose}:{visible:boolean;onClose:()=>void}){ useThemeScheme();const {t}=useWords();return <Sheet visible={visible} title={t('help')} onClose={onClose} closeLabel={t('close')}><Body>{t('helpText')}</Body><Caption>{t('noRating')}</Caption><Caption>{t('range')}</Caption></Sheet>}
function ReviewSummary({review}:{review:Review}){ useThemeScheme();const {t,i18n}=useWords();return <Card padded><Text style={type.head}>{review.gameName}</Text><Body>{new Intl.DateTimeFormat(i18n.language,{dateStyle:'short',timeStyle:'short',timeZone:zone()}).format(new Date(review.matchDate))}</Body><Caption>{zone()} · {t(review.gameMode||'unknownMode')}</Caption><Body>{review.players.map(p=>p.name).join(', ')}</Body><Body>{t('yourResult',{result:t(review.ownOutcome)})}</Body></Card>}

function Rankings(){
 useThemeScheme();
 const {id,name}=useLocalSearchParams<{id:string;name:string}>();const {t,i18n}=useWords();const router=useRouter();const {width,fontScale}=useWindowDimensions();const large=isLarge(width,fontScale);
 const [metric,setMetric]=useState<Metric>('matches'),[period,setPeriod]=useState<Period>('year'),[data,setData]=useState<Ranking|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(false),[offset,setOffset]=useState(0),[help,setHelp]=useState(false);const sequence=useRef(0);
 const [scope,setScope]=useState<RankingScope>('friends'),[pageChanged,setPageChanged]=useState(false);const pages=useRef<(string|undefined)[]>([undefined]);
 const load=useCallback(async(skip=0)=>{const request=++sequence.current;setLoading(true);setError(false);setPageChanged(false);setData(null);try{const next=await service.ranking(id,metric,period,zone(),skip,scope,scope==='world'?pages.current[skip]:undefined);if(request===sequence.current){setData(next);setOffset(skip)}}catch(e:any){if(request===sequence.current){setError(true);setPageChanged(e?.response?.status===409);pages.current=[undefined];setOffset(0)}}finally{if(request===sequence.current)setLoading(false)}},[id,metric,period,scope]);
 useFocusEffect(useCallback(()=>{pages.current=[undefined];void load();return()=>{sequence.current++;setData(null)}},[load]));
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{sequence.current++;setData(null);if(state==='active'){pages.current=[undefined];void load()}});return()=>sub.remove()},[load]);
 const draw=(r:RankingRow,first=false)=><View key={r.userId} style={r.isMe?{backgroundColor:colors.primarySoft,borderRadius:12}:{}}><Row first={first} title={r.isMe?t('me'):r.name} strongTitle={r.isMe} end="none" lead={<Text style={[type.head,{width:30,color:r.isMe?colors.primary:colors.friend,textAlign:'center'}]}>{r.position??'—'}</Text>} value={large?undefined:String(metric==='wins'?r.wins:r.matches)}
 subtitle={large?(metric==='wins'?t('winCount',{count:r.wins}):t('matchCount',{count:r.matches})):metric==='wins'?`${t('matchCount',{count:r.matches})} · ${t('resultCount',{count:r.results})}`:undefined}
 detail={<>{large&&metric==='wins'&&<Caption>{t('matchCount',{count:r.matches})} · {t('resultCount',{count:r.results})}</Caption>}{r.position===null&&<Caption>{t('noPosition')}</Caption>}</>}/></View>;
 const off=data?.visibility==='Off';
 return <Frame title={t('title')} help={()=>setHelp(true)}>{loading?<ScreenState loading message={t('loading')}/>:error||!data?<><Fail retry={()=>void load(0)}/>{pageChanged&&<Caption>{t('listChanged')}</Caption>}</>:<ScreenScroll>
  <Text style={type.title}>{name}</Text>
  {off?<><View style={{backgroundColor:colors.hero,borderRadius:16,padding:16,gap:12}}><Glyph name="podium" size={32} color={colors.friend}/><Text style={type.title}>{t('offTitle')}</Text><Body>{t('offText')}</Body></View><Caption>{t('trust')}</Caption><PrimaryButton title={t('chooseVisibility')} onPress={()=>router.push(route('visibility',id,name))}/></>:<>
   <Caption>{t('trust')}</Caption><Segmented items={(['friends','world'] as RankingScope[]).map(key=>({key,label:t(key==='friends'?'Friends':'world')}))} value={scope} onChange={setScope}/><View style={{gap:space.sm}}><Segmented items={(['matches','wins'] as Metric[]).map(key=>({key,label:t(key)}))} value={metric} onChange={setMetric}/><FilterChips items={(['30days','year','all'] as Period[]).map(key=>({key,label:t(key)}))} value={period} onChange={setPeriod}/></View>
   {!(scope==='world'&&data.visibility!=='Public')&&!data.items.some(r=>r.isMe)&&data.myRow&&<Section title={t('own')}><Card>{draw(data.myRow,true)}</Card></Section>}
   {data.empty?<View style={{gap:space.md,paddingVertical:space.lg}}><Glyph name="account-group-outline" size={32} color={colors.empty}/><Text style={type.title}>{t(scope==='world'?'worldEmpty':'empty')}</Text><Body>{t(scope==='world'?'worldEmptyText':'emptyText')}</Body></View>:<Section title={scope==='world'?t('worldPosition'):t('people',{count:data.total??0})} note={t(metric==='wins'?'competitive':'allModes')}><Card>{data.items.map((r,i)=>draw(r,i===0))}</Card></Section>}
   {scope==='world'&&data.visibility!=='Public'&&data.myRow&&<Section title={t('privateOwn')}><Card>{draw(data.myRow,true)}</Card></Section>}
   {offset>0&&<PrimaryButton title={t('backList')} variant="secondary" onPress={()=>void load(Math.max(0,offset-(scope==='world'?1:30)))}/>}
   {(scope==='world'?!!data.nextCursor:offset+data.items.length<(data.total??0))&&<PrimaryButton title={t('more')} variant="secondary" onPress={()=>{if(scope==='world'){pages.current[offset+1]=data.nextCursor??undefined;void load(offset+1)}else void load(offset+30)}}/>}
   <Caption>{data.start?t('interval',{start:new Date(data.start).toLocaleDateString(i18n.language,{timeZone:scope==='world'?'UTC':zone()}),end:new Date(data.endExclusive).toLocaleDateString(i18n.language,{timeZone:scope==='world'?'UTC':zone()})}):t('allTime',{end:new Date(data.endExclusive).toLocaleDateString(i18n.language,{timeZone:scope==='world'?'UTC':zone()})})}</Caption>
  </>}
  <Card><Row first title={t('visibility')} value={t(data.visibility)} onPress={()=>router.push(route('visibility',id,name))}/><Row title={t('history')} onPress={()=>router.push(route('history',id,name,period))}/></Card>
 </ScreenScroll>}<Help visible={help} onClose={()=>setHelp(false)}/></Frame>;
}
export function FriendRankingsScreen(){ useThemeScheme();return <Gate><Rankings/></Gate>}

function VisibilityScreen(){ useThemeScheme();const {t}=useWords();const router=useRouter();const [draft,setDraft]=useState<Visibility>('Off'),[loading,setLoading]=useState(true),[error,setError]=useState(false),[busy,setBusy]=useState(false);const [loadFailed,setLoadFailed]=useState(false),[saved,setSaved]=useState(false);const saving=useRef(false);usePreventRemove(busy,()=>{});
 async function load(){setLoading(true);setError(false);setLoadFailed(false);try{setDraft(await service.preference())}catch{setLoadFailed(true)}finally{setLoading(false)}}useEffect(()=>{void load()},[]);
 useEffect(()=>{if(saved&&!busy)router.back()},[saved,busy]);
 async function save(){if(saving.current)return;saving.current=true;setBusy(true);setError(false);try{await service.savePreference(draft);setSaved(true)}catch{setError(true)}finally{saving.current=false;setBusy(false)}}
 return <Frame title={t('visibility')}>{loading?<ScreenState loading message={t('loading')}/>:loadFailed?<Fail retry={()=>void load()}/>:<ScreenScroll><Card>{(['Off','Private','Friends','Public'] as Visibility[]).map((v,i)=><Row key={v} first={i===0} title={t(v)} end="check" selected={draft===v} onPress={busy?undefined:()=>setDraft(v)}/>)}</Card><Card padded>{draft==='Public'&&<Text style={type.head}>{t('publicTitle')}</Text>}<Body>{t(`scope${draft}`)}</Body></Card><Caption>{t(draft==='Public'?'publicDetails':'noRating')}</Caption>{error&&<Caption>{t('saveError')}</Caption>}<PrimaryButton title={t(draft==='Public'?'savePublic':'save')} loading={busy} onPress={()=>void save()}/></ScreenScroll>}</Frame>;
}
export function FriendRankingsVisibilityScreen(){ useThemeScheme();return <Gate><VisibilityScreen/></Gate>}

function HistoryScreen(){
 useThemeScheme();
 const {id,name,period:input}=useLocalSearchParams<{id:string;name:string;period:string}>();const {t}=useWords();const router=useRouter();const [period,setPeriod]=useState<Period>(['30days','year','all'].includes(input)?input as Period:'all');
 const [page,setPage]=useState<Review[]>([]),[total,setTotal]=useState(0),[offset,setOffset]=useState(0),[selected,setSelected]=useState<Record<string,Choice>>({}),[reviewing,setReviewing]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[includeConfirmed,setIncludeConfirmed]=useState(false),[error,setError]=useState('');const sequence=useRef(0),saving=useRef(false),historyScroll=useRef<ScrollViewInstance|null>(null);usePreventRemove(busy,()=>{});
 const load=useCallback(async(skip=0)=>{const request=++sequence.current;setLoading(true);try{const data=await service.history(id,period,zone(),skip,includeConfirmed);if(request===sequence.current){setPage(data.items);setTotal(data.total);setOffset(skip)}}catch{if(request===sequence.current)setError(t('error'))}finally{if(request===sequence.current)setLoading(false)}},[id,period,includeConfirmed,t]);
 useEffect(()=>{setSelected({});setReviewing(false);void load();return()=>{sequence.current++}},[load]);
 useEffect(()=>{if(reviewing)historyScroll.current?.scrollTo({y:0,animated:false})},[reviewing]);
 const choices=Object.values(selected),counts=selectedCounts(choices);
 const countsLabel=[t('participationCount',{count:counts.participations}),t('declaredResultCount',{count:counts.results}),t('competitiveWinCount',{count:counts.wins})].join(' · ');
 function choose(r:Review){setError('');setSelected(old=>{const next={...old};if(next[r.matchId])delete next[r.matchId];else{if(Object.keys(next).length>=50){setError(t('maxBatch'));return old}next[r.matchId]={review:r,participation:true,result:canConfirmResult(r,true)}}return next})}
 function selectPage(){if(new Set([...Object.keys(selected),...page.map(r=>r.matchId)]).size>50){setError(t('maxBatch'));return}setSelected(old=>{const next={...old};for(const r of page)if(!next[r.matchId])next[r.matchId]={review:r,participation:true,result:canConfirmResult(r,true)};return next})}
 async function save(){if(saving.current||!choices.length)return;saving.current=true;setBusy(true);setError('');try{await service.confirm(choices);setSelected({});setReviewing(false);await load();setError(t('confirmed'))}catch(e:any){setError(t(e?.response?.status===409?'changed':'saveError'));if(e?.response?.status===409){const changed:string[]=e.response.data?.affected||Object.keys(selected);setSelected(old=>Object.fromEntries(Object.entries(old).filter(([key])=>!changed.includes(key))));setReviewing(false);await load(offset)}}finally{saving.current=false;setBusy(false)}}
 function showChoice(c:Choice){return <View key={c.review.matchId} style={{gap:space.sm}}><ReviewSummary review={c.review}/><Card><Row first title={t('play')} selected={c.participation} end="check" onPress={!busy?()=>setSelected(old=>({...old,[c.review.matchId]:{...c,participation:!c.participation,result:c.participation&&!c.review.participationConfirmed?false:c.result}})):undefined}/>
  <Row title={t('result')} subtitle={c.review.contested?t('contested'):c.review.ownOutcome==='Undefined'?t('unknownHelp'):undefined} selected={c.result} end="check" onPress={!busy&&canConfirmResult(c.review,c.participation)?()=>setSelected(old=>({...old,[c.review.matchId]:{...c,result:!c.result}})):undefined}/><Row title={t('removeSelection')} onPress={busy?undefined:()=>setSelected(old=>{const next={...old};delete next[c.review.matchId];return next})}/></Card></View>}
 return <Frame title={t('history')}><ScreenScroll ref={historyScroll}><Text style={type.title}>{name}</Text>{error&&<Caption>{error}</Caption>}
  {reviewing?<><Caption>{countsLabel}</Caption>{choices.map(showChoice)}<Caption>{t('privacy')}</Caption><Caption>{t('batchNotice')}</Caption><PrimaryButton title={t('confirmBatch',{count:choices.length})} disabled={!choices.length||choices.some(c=>!c.participation&&!c.result)} loading={busy} onPress={()=>void save()}/><PrimaryButton title={t('backList')} variant="secondary" disabled={busy} onPress={()=>setReviewing(false)}/></>:<>
   <FilterChips items={(['30days','year','all'] as Period[]).map(key=>({key,label:t(key)}))} value={period} onChange={setPeriod}/><Card><Row first title={t('showConfirmed')} end="check" selected={includeConfirmed} onPress={()=>setIncludeConfirmed(v=>!v)}/></Card>
   {loading?<ScreenState loading message={t('loading')}/>:<>{page.length===0?<Body>{t('nonePending')}</Body>:<><PrimaryButton title={t('selectPage',{count:page.length})} variant="secondary" onPress={selectPage}/>{page.map(r=><View key={r.matchId} style={{gap:space.sm}}><ReviewSummary review={r}/><Card><Row first title={t(selected[r.matchId]?'selected':'play')} subtitle={r.ownOutcome!=='Undefined'&&!r.contested?`${t('result')} · ${t(r.ownOutcome)}`:t(r.contested?'contested':'unknownHelp')} end="check" selected={!!selected[r.matchId]} onPress={()=>choose(r)}/><Row title={t('confirmTitle')} onPress={()=>router.push(route('match',r.matchId))}/></Card></View>)}</>}
    {offset>0&&<PrimaryButton title={t('backList')} variant="secondary" onPress={()=>void load(Math.max(0,offset-20))}/>}{offset+page.length<total&&<PrimaryButton title={t('more')} variant="secondary" onPress={()=>void load(offset+20)}/>}</>}
   <Caption>{countsLabel}</Caption><PrimaryButton title={t('reviewSelected',{count:choices.length})} disabled={!choices.length||loading} onPress={()=>setReviewing(true)}/><Caption>{t('batchNotice')}</Caption>
  </>}
 </ScreenScroll></Frame>;
}
export function FriendRankingsHistoryScreen(){ useThemeScheme();return <Gate><HistoryScreen/></Gate>}

function MatchScreen(){
 useThemeScheme();
 const {id}=useLocalSearchParams<{id:string}>();const {t}=useWords();const [data,setData]=useState<Review|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[play,setPlay]=useState(false),[result,setResult]=useState(false),[busy,setBusy]=useState(false),[contestSheet,setContestSheet]=useState(false),[reason,setReason]=useState('Result'),[detail,setDetail]=useState(''),[correction,setCorrection]=useState(false),[newResult,setNewResult]=useState<Outcome>('Undefined'),[winners,setWinners]=useState<string[]>([]),[shared,setShared]=useState(false),[newMode,setNewMode]=useState('');const saving=useRef(false),sequence=useRef(0);usePreventRemove(busy,()=>{});
 const load=useCallback(async()=>{const request=++sequence.current;setLoading(true);try{const next=await service.review(id);if(request===sequence.current){setData(next);setPlay(false);setResult(false)}}catch{if(request===sequence.current)setError(t('error'))}finally{if(request===sequence.current)setLoading(false)}},[id,t]);
 useFocusEffect(useCallback(()=>{void load();return()=>{sequence.current++}},[load]));
 async function write(operation:()=>Promise<unknown>,after?:()=>void){if(saving.current)return;saving.current=true;setBusy(true);setError('');try{await operation();after?.();await load();setError(t('confirmed'))}catch(e:any){setError(e?.response?.data?.message||t('saveError'));if(e?.response?.status===409){setContestSheet(false);setCorrection(false);await load()}}finally{saving.current=false;setBusy(false)}}
 function openCorrection(){if(!data)return;setNewMode(data.gameMode||'');setNewResult(data.result);setWinners(data.players.filter(p=>p.outcome==='Win'||p.outcome==='Draw').map(p=>p.userId));setShared(data.sharedVictoryAllowed);setCorrection(true)}
 const resultAllowed=!!data&&canConfirmResult(data,play);
 return <Frame title={t('confirmTitle')}>{loading?<ScreenState loading message={t('loading')}/>:!data?<Fail retry={()=>void load()}/>:<ScreenScroll>
  <ReviewSummary review={data}/>{error&&<Caption>{error}</Caption>}
  {data.contested&&<View style={{gap:space.sm,backgroundColor:colors.pendingSoft,borderRadius:14,padding:16}}><Text style={type.head}>{t('contested')}</Text><Body>{t('contestNotice')}</Body></View>}
  <Card><Row first title={t('play')} subtitle={data.participationConfirmed?t('alreadyPlay'):undefined} end="check" selected={play||data.participationConfirmed} onPress={!busy&&!data.participationConfirmed?()=>{setPlay(v=>!v);if(!data.participationConfirmed)setResult(false)}:undefined}/>
   <Row title={t('result')} subtitle={data.resultConfirmed?t('alreadyResult'):data.contested?t('contested'):data.ownOutcome==='Undefined'?t('unknownHelp'):!resultAllowed?t('playFirst'):undefined} end="check" selected={result||data.resultConfirmed} onPress={!busy&&!data.resultConfirmed&&resultAllowed?()=>setResult(v=>!v):undefined}/></Card>
  <Caption>{t('privacy')}</Caption><PrimaryButton title={t('confirm')} disabled={(!play&&!result)||busy} loading={busy} onPress={()=>void write(()=>service.confirm([{review:data,participation:play,result}]))}/>
  <Caption>{t('noRating')}</Caption>
  <Card>{data.participationConfirmed&&<Row first title={t('removePlay')} onPress={busy?undefined:()=>void write(()=>service.remove(id,true))}/>}{data.resultConfirmed&&<Row title={t('removeResult')} onPress={busy?undefined:()=>void write(()=>service.remove(id,false))}/>}
   {!data.contests.some(c=>c.isMine)&&<Row title={t('contest')} onPress={busy?undefined:()=>{setDetail('');setReason('Result');setContestSheet(true)}}/>}
   {data.canCorrect&&<Row title={t('correct')} onPress={busy?undefined:openCorrection}/>}</Card>
  {data.contests.map(c=><Card key={c.id} padded><Text style={type.head}>{t('contested')}</Text><Body>{t(`reason${c.reason}`)}</Body>{!!c.detail&&<Body>{c.detail}</Body>}{c.isMine?<><PrimaryButton title={t('resolve')} variant="secondary" disabled={!c.canResolve||busy} onPress={()=>void write(()=>service.close(data,c.id,'Resolve'))}/><PrimaryButton title={t('withdraw')} variant="secondary" disabled={busy} onPress={()=>void write(()=>service.close(data,c.id,'Withdraw'))}/><Caption>{t('stillOpen')}</Caption></>:<Caption>{t('otherContest')}</Caption>}</Card>)}
 </ScreenScroll>}
 <Sheet visible={contestSheet} title={t('contest')} onClose={()=>{if(!busy)setContestSheet(false)}} closeLabel={t('cancel')}>
  {data&&<ReviewSummary review={data}/>}<Caption>{t('contestWarning')}</Caption><Card>{['Result','Mode','Players'].map((r,i)=><Row key={r} first={i===0} title={t(`reason${r}`)} end="check" selected={reason===r} onPress={busy?undefined:()=>setReason(r)}/>)}</Card>
  <TextInput accessibilityLabel={t('detail')} placeholder={t('detail')} multiline maxLength={300} value={detail} editable={!busy} onChangeText={setDetail} style={[type.body,{borderWidth:1,borderColor:colors.field,borderRadius:12,padding:12,minHeight:80}]}/>{error&&<Caption>{error}</Caption>}<PrimaryButton title={t('sendContest')} loading={busy} disabled={!data} onPress={()=>data&&void write(()=>service.contest(data,reason,detail),()=>setContestSheet(false))}/>
 </Sheet>
 <Sheet visible={correction} title={t('correct')} onClose={()=>{if(!busy)setCorrection(false)}} closeLabel={t('cancel')}>
  {data&&<><ReviewSummary review={data}/><Caption>{t('correctionNotice')}</Caption><Text style={type.head}>{t('mode')}</Text><Card>{(data.players.length===1?['SOLO']:['COMPETITIVE','COOPERATIVE']).map((mode,i)=><Row key={mode} first={i===0} title={t(mode)} end="check" selected={newMode===mode} onPress={busy?undefined:()=>{setNewMode(mode);setNewResult('Undefined');setWinners([]);setShared(false)}}/>)}</Card><Body>{t('before',{result:t(data.result)})}</Body><Body>{t('after',{result:t(newResult)})}</Body><Card>{(newMode==='COMPETITIVE'?['Win','Draw','Undefined']:['Win','Loss','Draw','Undefined']).map((r,i)=><Row key={r} first={i===0} title={t(r)} end="check" selected={newResult===r} onPress={busy?undefined:()=>{setNewResult(r as Outcome);setWinners([]);setShared(false)}}/>)}</Card>
   {newMode==='COMPETITIVE'&&newResult!=='Undefined'&&<><Text style={type.head}>{t('winners')}</Text><Card>{data.players.map((p,i)=><Row key={p.userId} first={i===0} title={p.name} end="check" selected={winners.includes(p.userId)} onPress={busy?undefined:()=>setWinners(old=>old.includes(p.userId)?old.filter(x=>x!==p.userId):[...old,p.userId])}/>)}</Card>{newResult==='Win'&&<Card><Row first title={t('shared')} end="check" selected={shared} onPress={busy?undefined:()=>setShared(v=>!v)}/></Card>}</>}
   {error&&<Caption>{error}</Caption>}<PrimaryButton title={t('saveCorrection')} disabled={!newMode} loading={busy} onPress={()=>void write(()=>service.correct(data,newResult,newMode==='COMPETITIVE'&&newResult!=='Undefined'?winners:[],newResult==='Win'&&newMode==='COMPETITIVE'&&shared,newMode),()=>setCorrection(false))}/></>}
 </Sheet></Frame>;
}
export function FriendRankingsMatchScreen(){ useThemeScheme();return <Gate><MatchScreen/></Gate>}
