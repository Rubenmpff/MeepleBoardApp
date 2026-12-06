import { themedStyles, useThemeScheme } from "@/src/ui/theme";
import { useEffect, useState } from "react";
import { Keyboard, View, useWindowDimensions } from "react-native";
import BrandLogo from "@/src/ui/BrandLogo";
import { Text } from "@/src/ui/Text";
import { APP_THEME as theme } from "@/src/styles/clubTheme";
export default function ClubHeader({ title, subtitle, compact = false }: { title: string; subtitle?: string; compact?: boolean }) {
 useThemeScheme();
 const { width } = useWindowDimensions();
 const [keyboardOpen,setKeyboardOpen]=useState(false);
 useEffect(()=>{
  const show=Keyboard.addListener("keyboardDidShow",()=>setKeyboardOpen(true));
  const hide=Keyboard.addListener("keyboardDidHide",()=>setKeyboardOpen(false));
  return ()=>{show.remove();hide.remove();};
 },[]);
 return <View style={[styles.header, compact && styles.compactHeader]}>
  {!keyboardOpen && <View style={styles.logo}><BrandLogo height={compact ? 26 : 32} /></View>}
  <Text style={[styles.title, compact && styles.compactTitle]} accessibilityRole="header">{title}</Text>
  {!!subtitle && !keyboardOpen && <Text style={styles.subtitle}>{subtitle}</Text>}
  <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
   style={[styles.curve, {left: Math.min(width,680)/2-50, transform:[{scaleX: Math.min(width,680)*1.3/100}]}]} />
 </View>;
}
const styles=themedStyles(() => ({
 compactHeader:{paddingBottom:10,gap:2},compactTitle:{textAlign:"center"},
 header:{backgroundColor:theme.colors.hero,paddingTop:4,paddingBottom:16,paddingHorizontal:20,overflow:"hidden",gap:4},
 logo:{alignSelf:"center",paddingVertical:10},
 title:{...theme.text.title,color:theme.colors.text},subtitle:{...theme.text.body,color:theme.colors.muted},
 curve:{position:"absolute",bottom:-90,width:100,height:100,borderRadius:50,backgroundColor:theme.colors.background},
}));
