import React, { useState } from "react";
import { TouchableOpacity, View, useWindowDimensions } from "react-native";
import { Text } from "@/src/ui/Text";
import { Glyph, icons, type Icon } from "@/src/ui/components";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import NewSheet from "@/src/features/navigation/components/NewSheet";
import { colors, isLarge, touch, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { RAIL_WIDTH, useSideRail } from "@/src/ui/layout";

// Five places: what to do now, my games, start something new, play with others, me.
const items: { name: string | null; label: string; icon: Icon; activeIcon: Icon }[] = [
  { name: "(home)", label: "home", icon: icons.home, activeIcon: icons.homeOn },
  { name: "(library)", label: "games", icon: icons.games, activeIcon: icons.games },
  { name: null, label: "new", icon: icons.add, activeIcon: icons.add },
  { name: "(play)", label: "play", icon: icons.play, activeIcon: icons.play },
  { name: "(me)", label: "me", icon: icons.profile, activeIcon: icons.profileOn },
];
// Routes without their own tab highlight the place they belong to.
const owner: Record<string, string> = { "(friends)": "(me)", "(more)": "(me)" };

// Expo Router 58: the initial tab is set here instead of on <Tabs>.
export const unstable_settings = { anchor: "(home)" };

export default function MainTabsLayout() {
  useThemeScheme();
  // Phase 5: in a wide landscape the five places move to a rail on the left, leaving the height to the content.
  const rail = useSideRail();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarPosition: rail ? "left" : "bottom" }} tabBar={props => <MainBottomBar {...props} rail={rail} />}>
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="(library)" />
      <Tabs.Screen name="(play)" />
      <Tabs.Screen name="(me)" />
      <Tabs.Screen name="(friends)" options={{ href: null }} />
      <Tabs.Screen name="(more)" options={{ href: null }} />
      <Tabs.Screen name="(register)" options={{ href: null }} />
    </Tabs>
  );
}

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];
function MainBottomBar({ state, emitter, navigateToTab, rail = false }: TabBarProps & { rail?: boolean }) {
  useThemeScheme();
  const { t } = useTranslation("navigation");
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const [sheet, setSheet] = useState(false);
  const current = state.routes[state.index]?.name;
  const active = current ? owner[current] ?? current : undefined;
  function open(name: string | null) {
    if (!name) { setSheet(true); return; }
    const route = state.routes.find(item => item.name === name);
    if (!route) return;
    const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (!event.defaultPrevented) navigateToTab(route.key);
  }
  return <View style={rail
    ? [styles.rail, { width: RAIL_WIDTH + insets.left, paddingLeft: insets.left, paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 8) }]
    : [styles.bar, { paddingBottom: Math.max(insets.bottom, 8), paddingLeft: insets.left + 4, paddingRight: insets.right + 4 }]}>
    {items.map(item => {
      const on = item.name !== null && active === item.name;
      return <TouchableOpacity key={item.label} style={rail ? styles.railItem : styles.item} onPress={() => open(item.name)} accessibilityRole={item.name ? "tab" : "button"}
        accessibilityLabel={t("tabs." + item.label)} accessibilityState={item.name ? { selected: on } : undefined}>
        <View style={[styles.iconBox, item.name === null && styles.plus]}>
          <Glyph name={on ? item.activeIcon : item.icon} size={item.name === null ? 28 : 26} color={item.name === null ? colors.onPrimary : on ? colors.primary : colors.muted} />
        </View>
        <Text style={[styles.label, on && styles.labelOn, isLarge(width, fontScale) && styles.labelLarge]} numberOfLines={1}>{t("tabs." + item.label)}</Text>
      </TouchableOpacity>;
    })}
    <NewSheet visible={sheet} onClose={() => setSheet(false)} />
  </View>;
}

const styles = themedStyles(() => ({
  bar: { flexDirection: "row", backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 6 },
  rail: { flexDirection: "column", justifyContent: "center", gap: 12, backgroundColor: colors.background, borderRightWidth: 1, borderRightColor: colors.line },
  railItem: { minHeight: touch + 12, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 4 },
  item: { flex: 1, minWidth: 0, minHeight: touch + 6, alignItems: "center", justifyContent: "flex-start", gap: 2 },
  iconBox: { height: 34, minWidth: 34, alignItems: "center", justifyContent: "center" },
  plus: { width: 52, borderRadius: 12, backgroundColor: colors.primary },
  label: { fontSize: 11, lineHeight: 13, fontWeight: "500", color: colors.muted, textAlign: "center" },
  labelOn: { color: colors.primary, fontWeight: "600" },
  labelLarge: { fontSize: 13, lineHeight: 16 },
}));
