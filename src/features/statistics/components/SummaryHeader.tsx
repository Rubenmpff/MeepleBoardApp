import { useEffect, useState } from "react";
import { Keyboard, TouchableOpacity, View, useWindowDimensions } from "react-native";
import BrandLogo from "@/src/ui/BrandLogo";
import { Text } from "@/src/ui/Text";
import { Glyph } from "@/src/ui/components";
import { colors, isLarge, type, themedStyles, useThemeScheme } from "@/src/ui/theme";

// Band behind the status bar with the MeepleBoard logo; Back never takes space from the logo.
export default function SummaryHeader({ backLabel, onBack, topInset = 0 }: { backLabel: string; onBack: () => void; topInset?: number }) {
 useThemeScheme();
 const { width, fontScale } = useWindowDimensions();
 const [keyboardOpen, setKeyboardOpen] = useState(false);
 useEffect(() => {
  const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardOpen(true));
  const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardOpen(false));
  return () => { show.remove(); hide.remove(); };
 }, []);
 const stacked = keyboardOpen || isLarge(width, fontScale);
 const curve = Math.min(width, 680);
 const back = <TouchableOpacity accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} style={[s.back, !stacked && [s.backFloating, { top: topInset + 9 }]]}>
  <Glyph name="chevron-left" size={24} color={colors.primary} />
  <Text style={[type.body, { color: colors.primary }]}>{backLabel}</Text>
 </TouchableOpacity>;
 return <View style={[s.band, { paddingTop: topInset }]}>
  {stacked && back}
  {!keyboardOpen && <>
   <View pointerEvents="none" style={[s.curve, { left: (width - 100) / 2, transform: [{ scaleX: curve * 1.3 / 100 }] }]} />
   <View style={s.logo}><BrandLogo height={30} /></View>
  </>}
  {!stacked && back}
 </View>;
}

const s = themedStyles(() => ({
 band: { backgroundColor: colors.band, alignItems: "center", overflow: "hidden" },
 curve: { position: "absolute", bottom: -94, width: 100, height: 100, borderRadius: 50, backgroundColor: colors.background },
 logo: { paddingVertical: 16 },
 back: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 2, paddingLeft: 4, paddingRight: 8, alignSelf: "flex-start", marginLeft: 8 },
 backFloating: { position: "absolute", left: 0, marginLeft: 8 },
}));
