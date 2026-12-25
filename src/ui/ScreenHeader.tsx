import React from "react";
import { Glyph, IconButton, icons, type Icon } from "@/src/ui/components";
import { TouchableOpacity, View, useWindowDimensions } from "react-native";
import { Text } from "./Text";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { colors, isLarge, space, touch, type, themedStyles, useThemeScheme } from "@/src/ui/theme";

type HeaderMode = "back" | "root" | "cancel";

type Props = {
  title: string;
  subtitle?: string;
  mode?: HeaderMode;
  rightIcon?: Icon;
  onRightPress?: () => void;
  onLeftPress?: () => void;
  /** Kept for existing callers; every header now uses the same appearance. */
  appearance?: "default" | "refresh";
  leftAccessibilityLabel?: string;
  rightAccessibilityLabel?: string;
  /** Text after the ‹ arrow instead of «Voltar» (a multi-step form names the previous step). */
  leftLabel?: string;
};

// Page header shared by every screen: ‹ Voltar or Cancelar on the left, centred title, optional action.
// "root" is for top-level pages: large title on the left and the action on the right.
export default function ScreenHeader({ title, subtitle, mode = "back", rightIcon, onRightPress, onLeftPress, leftAccessibilityLabel, rightAccessibilityLabel, leftLabel }: Props) {
  useThemeScheme();
  const { t } = useTranslation("navigation");
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const large = isLarge(width, fontScale);
  // E8-05: with large text or a narrow screen «‹ Voltar» becomes the arrow alone, so the title keeps its centred line.
  const compact = large || width < 390;

  function handleLeftPress() {
    if (onLeftPress) { onLeftPress(); return; }
    if (router.canGoBack()) router.back();
    else router.replace("/dashboard");
  }

  const right = rightIcon && onRightPress
    ? <IconButton icon={rightIcon} onPress={onRightPress} accessibilityLabel={rightAccessibilityLabel ?? title} />
    : null;

  if (mode === "root") return <View style={styles.root}>
    <View style={styles.rootText}>
      <Text style={styles.rootTitle} accessibilityRole="header">{title}</Text>
      {!!subtitle && <Text style={type.caption}>{subtitle}</Text>}
    </View>
    {right}
  </View>;

  return <View style={styles.bar}>
    <View style={[styles.side, compact && [styles.sideCompact, mode === "cancel" && styles.sideCancel]]}>
      <TouchableOpacity style={styles.leftAction} onPress={handleLeftPress} accessibilityRole="button" accessibilityLabel={leftAccessibilityLabel ?? leftLabel ?? t(mode === "cancel" ? "cancel" : "back")}>
        {mode === "back" && <Glyph name={icons.back} size={24} color={colors.primary} />}
        {!(compact && mode === "back") && <Text style={[type.body, styles.leftLabel]} numberOfLines={1}>{mode === "back" && leftLabel ? leftLabel : t(mode === "cancel" ? "cancel" : "back")}</Text>}
      </TouchableOpacity>
    </View>
    <View style={styles.center}>
      <Text style={[type.head, styles.title]} numberOfLines={compact ? 1 : 2} ellipsizeMode="tail" accessibilityRole="header">{title}</Text>
      {!!subtitle && <Text style={[type.caption, styles.centerText]} numberOfLines={2}>{subtitle}</Text>}
    </View>
    <View style={[styles.side, styles.sideRight, compact && [styles.sideCompact, mode === "cancel" && styles.sideCancel]]}>{right}</View>
  </View>;
}

const styles = themedStyles(() => ({
  bar: { flexDirection: "row", alignItems: "center", minHeight: 48, marginBottom: space.sm, marginHorizontal: -space.sm },
  // Equal sides keep the title centred whatever the left label or the right action.
  side: { flex: 1, flexBasis: 0, minWidth: touch, alignItems: "flex-start" },
  sideRight: { alignItems: "flex-end" },
  // Compact: both sides one button wide (wide enough for «Cancelar» in that mode); the title takes the rest.
  sideCompact: { flex: 0, flexBasis: "auto", width: touch },
  sideCancel: { width: 96 },
  leftAction: { minHeight: touch, minWidth: touch, flexDirection: "row", alignItems: "center", paddingRight: space.sm },
  leftLabel: { color: colors.primary, flexShrink: 1 },
  center: { flex: 2, flexBasis: 0, minWidth: 0, alignItems: "center", paddingVertical: space.xs },
  title: { textAlign: "center" },
  centerText: { textAlign: "center" },
  root: { flexDirection: "row", alignItems: "flex-end", gap: space.md, minHeight: 48, marginBottom: space.sm },
  rootText: { flex: 1, minWidth: 0, gap: 2 },
  rootTitle: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: colors.text, letterSpacing: -0.3 },
}));
