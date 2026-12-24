import { locale } from '@/src/ui/format';
import {useEffect,useState} from 'react';
import { Keyboard, Platform, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Text } from '@/src/ui/Text';
import {useTranslation} from 'react-i18next';
import DateTimePicker from '@react-native-community/datetimepicker';
import GameCover from '@/src/ui/GameCover';
import {GameSummary,Mode,Origin,Period,Query} from '../types/Statistics';
import {customQuery,inclusiveEnd,localISO,periodQuery,shiftAnchor} from '../utils/period';
import {formatPeriodLabel} from '../utils/presentation';
import Sheet from '@/src/ui/Sheet';
import { Glyph, Row, Segmented, List } from '@/src/ui/components';
import { ActiveFilter, ActiveFilters, ListToolbar } from '@/src/ui/Filters';
import {colors,currentScheme,space,strong,touch,type, themedStyles, useThemeScheme } from '@/src/ui/theme';
const MODES:Mode[]=['COMPETITIVE','SOLO','COOPERATIVE','UNKNOWN'];
const ORIGINS:Origin[]=['session','campaign','free'];
const currentYear=(query:Query)=>new Intl.DateTimeFormat('en',{year:'numeric',timeZone:query.timeZone}).format(new Date());
export const isCurrentYear=(period:Period,query:Query)=>period==='year'&&query.start.slice(0,4)===currentYear(query);
export const activeFilterCount=(query:Query)=>(query.gameId?1:0)+(query.mode?1:0)+(query.origin?1:0);
export function useFilterLabels(query:Query,games:GameSummary[]){
 const {t}=useTranslation('statistics');
 return {game:query.gameId?games.find(g=>g.gameId===query.gameId)?.name??t('selectedGame'):t('allGames'),mode:query.mode?t(`modes.${query.mode}`):t('allModes'),origin:query.origin?t(`origins.${query.origin}`):t('allOrigins')};
}

// Scope: the period with its own arrows (tap the label for every period choice), then the kit's Filtros and the active
// filters as removable chips. Stepping keeps the kind of period; the next arrow stops at the period that holds today.
export default function ExploreFilters({query,onChange,games,initialPeriod='year',onPeriodChange,visible,onVisibilityChange}:{query:Query;onChange:(q:Query)=>void;games:GameSummary[];initialPeriod?:Period;onPeriodChange?:(p:Period)=>void;visible?:boolean;onVisibilityChange?:(open:boolean)=>void}){
 useThemeScheme();
 const {t,i18n}=useTranslation('statistics');
 const [localPeriod,setLocalPeriod]=useState(initialPeriod);
 const [localOpen,setLocalOpen]=useState(false);
 const period=onPeriodChange?initialPeriod:localPeriod;
 const open=visible??localOpen;
 const setOpen=(next:boolean)=>{setLocalOpen(next);onVisibilityChange?.(next);};
 const periodLabel=formatPeriodLabel(period,query,i18n.language)+(isCurrentYear(period,query)?` · ${t('toDate').toLocaleLowerCase(i18n.language)}`:'');
 const fullPeriodLabel=formatPeriodLabel(period,query,i18n.language,true);
 const stepped=(direction:number)=>period==='custom'?null:{...query,...periodQuery(period,shiftAnchor(query.start,period,direction),query.timeZone)};
 const next=stepped(1);const atToday=!next||next.start>localISO(new Date());
 return <View style={s.scope}>
  <PeriodBar label={periodLabel} caption={t(`period.${period}`)} accessibilityLabel={`${fullPeriodLabel} · ${t(`period.${period}`)}`} expanded={open} onPressLabel={()=>setOpen(true)}
   previous={period==='custom'?undefined:{label:t('previousPeriod'),onPress:()=>{const q=stepped(-1);if(q)onChange(q);}}}
   next={period==='custom'?undefined:{label:t('nextPeriod'),disabled:atToday,onPress:()=>{const q=stepped(1);if(q)onChange(q);}}}/>
  <FilterLine query={query} games={games} onChange={onChange} onOpen={()=>setOpen(true)}/>
  <FiltersSheet visible={open} query={query} period={period} games={games} onClose={()=>{setOpen(false);Keyboard.dismiss();}}
   onApply={(next,nextPeriod)=>{onChange(next);setLocalPeriod(nextPeriod);onPeriodChange?.(nextPeriod);setOpen(false);Keyboard.dismiss();}}/>
 </View>;
}

type Step={label:string;onPress:()=>void;disabled?:boolean};
// The period between its arrows, the same in every area; the label opens the period choices when there are any.
export function PeriodBar({label,caption,accessibilityLabel,previous,next,onPressLabel,expanded}:{label:string;caption:string;accessibilityLabel:string;previous?:Step;next?:Step;onPressLabel?:()=>void;expanded?:boolean}){
 useThemeScheme();
 const {t}=useTranslation('statistics');
 const arrow=(step:Step,icon:'chevron-left'|'chevron-right')=><TouchableOpacity style={[s.circle,step.disabled&&s.disabled]} disabled={step.disabled} accessibilityRole="button"
  accessibilityLabel={step.label} accessibilityState={{disabled:!!step.disabled}} onPress={step.onPress}><Glyph name={icon} size={24} color={step.disabled?colors.muted:colors.primary}/></TouchableOpacity>;
 const body=<><View style={s.periodLine}><Text style={[type.head,s.shrink]} numberOfLines={2}>{label}</Text>{onPressLabel&&<Glyph name="chevron-down" size={18} color={colors.primary}/>}</View>
  <Text style={type.caption}>{caption}</Text></>;
 return <View style={s.periodBar}>
  {previous&&arrow(previous,'chevron-left')}
  {onPressLabel?<TouchableOpacity style={s.periodMain} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={t('filters')} accessibilityState={{expanded:!!expanded}} onPress={onPressLabel}>{body}</TouchableOpacity>
   :<View style={s.periodMain} accessible accessibilityLabel={accessibilityLabel}>{body}</View>}
  {next&&arrow(next,'chevron-right')}
 </View>;
}

// The kit's Filtros with what is applied as removable chips (game, mode, origin); with none, what the figures cover.
export function FilterLine({query,games,onChange,onOpen}:{query:Query;games:GameSummary[];onChange:(q:Query)=>void;onOpen:()=>void}){
 useThemeScheme();
 const {t}=useTranslation('statistics');
 const labels=useFilterLabels(query,games);const active=activeFilterCount(query);
 const chips:ActiveFilter[]=[
  ...(query.gameId?[{key:'game',label:`${t('game')}: ${labels.game}`,onRemove:()=>onChange({...query,gameId:undefined})}]:[]),
  ...(query.mode?[{key:'mode',label:`${t('modeShort')}: ${labels.mode}`,onRemove:()=>onChange({...query,mode:undefined})}]:[]),
  ...(query.origin?[{key:'origin',label:labels.origin,onRemove:()=>onChange({...query,origin:undefined})}]:[]),
 ];
 return <>
  <ListToolbar filterCount={active} onFilters={onOpen} count={active?undefined:`${labels.game} · ${labels.mode}`}/>
  <ActiveFilters items={chips} onClearAll={()=>onChange({...query,gameId:undefined,mode:undefined,origin:undefined})}/>
 </>;
}

type Page='main'|'game'|'mode'|'origin';
// Choices stay in a draft until Apply; Cancel or the scrim keep the current query.
export function FiltersSheet({visible,query,period,games,onClose,onApply,periodEditable=true}:{visible:boolean;query:Query;period:Period;games:GameSummary[];onClose:()=>void;onApply:(q:Query,p:Period)=>void;periodEditable?:boolean}){
 useThemeScheme();
 const {t,i18n}=useTranslation('statistics');const {width,fontScale}=useWindowDimensions();
 const [draft,setDraft]=useState(query),[draftPeriod,setDraftPeriod]=useState(period),[page,setPage]=useState<Page>('main');
 const [customStart,setCustomStart]=useState(query.start),[customEnd,setCustomEnd]=useState(inclusiveEnd(query.endExclusive));
 const [invalid,setInvalid]=useState(false),[datePicker,setDatePicker]=useState<'start'|'end'|null>(null);
 useEffect(()=>{if(visible){setDraft(query);setDraftPeriod(period);setCustomStart(query.start);setCustomEnd(inclusiveEnd(query.endExclusive));setInvalid(false);setDatePicker(null);setPage('main');}},[visible]);
 const labels=useFilterLabels(draft,games);
 const dateLabel=(iso:string)=>new Intl.DateTimeFormat(locale(i18n.language),{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${iso}T12:00:00Z`));
 const changePeriod=(next:Period)=>{
  setDraftPeriod(next);setInvalid(false);setDatePicker(null);
  if(next==='custom'){setCustomStart(draft.start);setCustomEnd(inclusiveEnd(draft.endExclusive));}
  else setDraft(q=>({...q,...periodQuery(next,draft.start,q.timeZone)}));
 };
 const shift=(direction:number)=>{if(draftPeriod==='custom')return;const next=shiftAnchor(draft.start,draftPeriod,direction);setDraft(q=>({...q,...periodQuery(draftPeriod,next,q.timeZone)}));};
 const apply=()=>{
  const bounds=periodEditable&&draftPeriod==='custom'?customQuery(customStart,customEnd,draft.timeZone):draft;
  setInvalid(!bounds);if(!bounds)return;
  onApply({...draft,...bounds},periodEditable?draftPeriod:period);setDatePicker(null);
 };
 const choose=(change:Partial<Query>)=>{setDraft(q=>({...q,...change}));setPage('main');};
 const sub=page!=='main';
 return <Sheet visible={visible} title={page==='game'?t('game'):page==='mode'?t('mode'):page==='origin'?t('origin'):t('filters')} onClose={onClose} closeLabel={t('closeFilters')}
  left={sub?{label:t('filters'),back:true,accessibilityLabel:t('backToFilters'),onPress:()=>setPage('main')}:{label:t('cancel'),accessibilityLabel:t('closeFilters'),onPress:onClose}}
  right={sub?undefined:{label:t('applyShort'),accessibilityLabel:t('applyFilters'),bold:true,onPress:apply}}>
  {page==='main'&&<>
   {periodEditable&&<View style={s.group}>
    <Text style={[type.body,strong]}>{t('periodFilter')}</Text>
    <Segmented role="button" items={(['week','month','year','custom'] as Period[]).map(p=>({key:p,label:t(`period.${p}`)}))} value={draftPeriod} onChange={changePeriod}/>
    {draftPeriod!=='custom'&&<View style={s.stepper}>
     <TouchableOpacity style={s.circle} accessibilityRole="button" accessibilityLabel={t('previousPeriod')} onPress={()=>shift(-1)}><Glyph name="chevron-left" size={24} color={colors.primary}/></TouchableOpacity>
     <Text style={[type.head,s.stepperLabel]}>{formatPeriodLabel(draftPeriod,draft,i18n.language)}</Text>
     <TouchableOpacity style={s.circle} accessibilityRole="button" accessibilityLabel={t('nextPeriod')} onPress={()=>shift(1)}><Glyph name="chevron-right" size={24} color={colors.primary}/></TouchableOpacity>
    </View>}
    {draftPeriod==='custom'&&<List>
     {(['start','end'] as const).map((field,index)=><View key={field}>
      <Row first={index===0} lead={<Glyph name="calendar-outline" size={22} color={colors.primary}/>} inset={50}
       title={t(field==='start'?'calendarStart':'calendarEnd')} detail={<Text style={[type.body,strong]}>{dateLabel(field==='start'?customStart:customEnd)}</Text>}
       end={datePicker===field?'collapse':'expand'} accessibilityLabel={t(field==='start'?'calendarStart':'calendarEnd')} onPress={()=>setDatePicker(v=>v===field?null:field)}/>
      {datePicker===field&&<View style={s.picker}><DateTimePicker value={new Date(`${field==='start'?customStart:customEnd}T12:00:00`)} mode="date" display={Platform.OS==='ios'?(width>=360&&fontScale<=1.5?'inline':'spinner'):'default'} locale={i18n.language.startsWith('pt')?'pt-PT':i18n.language} themeVariant={currentScheme()} accentColor={colors.primary}
       onChange={(event,chosen)=>{if(event.type==='set'&&chosen){(field==='start'?setCustomStart:setCustomEnd)(localISO(chosen));setInvalid(false);}if(Platform.OS!=='ios')setDatePicker(null);}}/></View>}
     </View>)}
    </List>}
    {invalid&&<Text style={[type.body,{color:colors.loss}]} accessibilityRole="alert">{t('invalidDates')}</Text>}
   </View>}
   <List>
    <Row first title={t('game')} value={labels.game} accessibilityLabel={`${t('game')}: ${labels.game}`} onPress={()=>setPage('game')}/>
    <Row title={t('modeShort')} value={labels.mode} accessibilityLabel={`${t('mode')}: ${labels.mode}`} onPress={()=>setPage('mode')}/>
    <Row title={t('origin')} value={labels.origin} accessibilityLabel={`${t('origin')}: ${labels.origin}`} onPress={()=>setPage('origin')}/>
   </List>
   <View style={s.notes}><Text style={type.caption}>{t('sharedFilters')}</Text><Text style={type.caption}>{t('timeZone',{zone:query.timeZone})}</Text></View>
  </>}
  {page==='game'&&<>
   <List>
    <Row first title={t('allGames')} end="check" selected={!draft.gameId} onPress={()=>choose({gameId:undefined})}/>
    {games.map(game=><Row key={game.gameId} inset={72} lead={<GameCover uri={game.imageUrl} style={s.cover} iconSize={22}/>} title={game.name} end="check" selected={draft.gameId===game.gameId}
     accessibilityLabel={t('selectGame',{name:game.name})} onPress={()=>choose({gameId:game.gameId})}/>)}
   </List>
   <Text style={[type.caption,s.pad]}>{t('draftNote')}</Text>
  </>}
  {page==='mode'&&<>
   <List>{([undefined,...MODES] as (Mode|undefined)[]).map((mode,index)=><Row key={mode??'all'} first={index===0} title={mode?t(`modes.${mode}`):t('allModes')} end="check" selected={draft.mode===mode} onPress={()=>choose({mode})}/>)}</List>
   <Text style={[type.caption,s.pad]}>{t('draftNote')}</Text>
  </>}
  {page==='origin'&&<>
   <List>{([undefined,...ORIGINS] as (Origin|undefined)[]).map((origin,index)=><Row key={origin??'all'} first={index===0} title={origin?t(`origins.${origin}`):t('allOrigins')} end="check" selected={draft.origin===origin} onPress={()=>choose({origin})}/>)}</List>
   <Text style={[type.caption,s.pad]}>{t('originNote')}</Text>
   <Text style={[type.caption,s.pad]}>{t('draftNote')}</Text>
  </>}
 </Sheet>;
}

const s=themedStyles(() => ({
 scope:{gap:space.xs},
 periodBar:{flexDirection:'row',alignItems:'center',gap:space.sm},
 periodMain:{flex:1,minWidth:0,minHeight:touch,alignItems:'center',justifyContent:'center',gap:2,paddingVertical:space.xs},
 periodLine:{flexDirection:'row',alignItems:'center',gap:4,maxWidth:'100%'},
 shrink:{flexShrink:1,textAlign:'center'},
 disabled:{opacity:0.5},
 group:{gap:space.sm},
 stepper:{flexDirection:'row',alignItems:'center',gap:space.sm},
 stepperLabel:{flex:1,textAlign:'center'},
 circle:{width:touch,height:touch,borderRadius:touch/2,backgroundColor:colors.hero,alignItems:'center',justifyContent:'center'},
 picker:{paddingHorizontal:space.sm,paddingBottom:space.sm},
 cover:{width:44,height:44,borderRadius:10},
 notes:{gap:2,paddingHorizontal:space.lg},
 pad:{paddingHorizontal:space.lg},
}));
