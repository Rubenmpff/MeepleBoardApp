import { useRef } from 'react';
import { ScrollView, ScrollViewInstance, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Text } from '@/src/ui/Text';
import {useRouter} from 'expo-router';
import {useTranslation} from 'react-i18next';
import {Period,Query} from '../types/Statistics';
import {colors,isLarge,strong,touch,type, themedStyles, useThemeScheme } from '@/src/ui/theme';
export type Area='summary'|'company'|'explore'|'year';
// Area navigation: underline in the action colour. With large text the four areas scroll sideways in one line
// (E8-15), the chosen one brought into view; never a 2×2 grid.
export default function AreaNavigation({area,query,period}:{area:Area;query:Query;period:Period}){
 useThemeScheme();
 const router=useRouter();const {t}=useTranslation('statistics');const {width,fontScale}=useWindowDimensions();const large=isLarge(width,fontScale);const scroller=useRef<ScrollViewInstance>(null);
 const tabs=(['summary','company','explore','year'] as Area[]).map(item=>{const on=item===area;return <TouchableOpacity key={item} style={[s.tab,large&&s.tabLarge]} onLayout={on&&large?e=>scroller.current?.scrollTo({x:Math.max(0,e.nativeEvent.layout.x-24),animated:false}):undefined} accessibilityRole="tab" accessibilityLabel={t(`areas.${item}`)} accessibilityState={{selected:on}} onPress={()=>{
  if(on)return;
  router.navigate({pathname:item==='summary'?'/statistics':`/statistics/${item}`,params:{...query,period}} as never);
 }}><View style={s.labelBox}><Text style={[type.body,{color:on?colors.primary:colors.muted},on?strong:s.medium]} numberOfLines={1}>{t(`areas.${item}`)}</Text>{on&&<View style={s.underline}/>}</View></TouchableOpacity>;});
 if(large)return <View style={s.bar}><ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scrollRow} accessibilityRole="tablist">{tabs}</ScrollView></View>;
 return <View style={s.bar}><View style={s.row} accessibilityRole="tablist">{tabs}</View></View>;
}
const s=themedStyles(() => ({
 bar:{backgroundColor:colors.background,borderBottomWidth:1,borderBottomColor:colors.line},
 row:{flexDirection:'row',paddingHorizontal:8,width:'100%',maxWidth:680,alignSelf:'center'},
 tab:{flex:1,minWidth:0,minHeight:touch,alignItems:'center',justifyContent:'center'},
 scrollRow:{paddingHorizontal:8},
 tabLarge:{flex:0,paddingHorizontal:8},
 labelBox:{minHeight:touch,justifyContent:'center',paddingHorizontal:4},
 medium:{fontWeight:'500'},
 underline:{position:'absolute',bottom:-1,height:3,borderTopLeftRadius:3,borderTopRightRadius:3,backgroundColor:colors.primary,left:0,right:0},
}));
