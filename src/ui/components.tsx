import { ReactNode, createContext, useContext, useState, type ComponentProps } from "react";
import { ActivityIndicator, StyleProp, StyleSheet, Switch, TouchableOpacity, View, ViewStyle, useWindowDimensions } from "react-native";
import { Text, TextInput } from "./Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, fonts, isLarge, personTints, radius, space, strong, touch, type, themedStyles, useThemeScheme, type PersonTint } from "./theme";
import AvatarPhoto from "./AvatarPhoto";
import { icons, type Icon } from "./icons";

export type { Icon };
export { icons };

export function Glyph({ name, size = 20, color = colors.chevron }: { name: Icon; size?: number; color?: string }) {
 useThemeScheme();
 return <MaterialCommunityIcons name={name} size={size} color={color} accessible={false} importantForAccessibility="no" />;
}
export const Chevron = () => { useThemeScheme(); return <Glyph name={icons.next} />; };
export const Expander = ({ open }: { open: boolean }) => { useThemeScheme(); return <Glyph name={open ? icons.collapse : icons.expand} size={22} />; };

// Lists sit on the page with hairline separators (direction C); a Card is for a block that needs to stand apart.
// Rows read this to know where they are.
const OnPage = createContext(false);
const InCard = createContext(false);

// Section title on the page margin; optional trailing note or action (a small plain button) on the same line.
export function Section({ title, note, action, children }: { title?: string; note?: string; action?: ReactNode; children: ReactNode }) {
 useThemeScheme();
 return <View style={s.section}>
  {!!title && <View style={[s.sectionHead, !!action && s.sectionHeadAction]}>
   <Text style={[type.head, s.sectionTitle]} accessibilityRole="header">{title}</Text>
   {!!note && <Text style={[type.caption, s.sectionNote]}>{note}</Text>}
   {action}
  </View>}
  {children}
 </View>;
}

/** Rows directly on the page, aligned with its margins. */
export function List({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
 useThemeScheme();
 return <OnPage.Provider value={true}><View style={style}>{children}</View></OnPage.Provider>;
}

/** A surface for content that must stand apart (a summary, a form block, a highlighted item): no border, no shadow. */
export function Card({ children, style, padded = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
 useThemeScheme();
 return <OnPage.Provider value={false}><InCard.Provider value={true}><View style={[s.card, padded && s.padded, style]}>{children}</View></InCard.Provider></OnPage.Provider>;
}

export function Hero({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
 useThemeScheme();
 return <OnPage.Provider value={false}><InCard.Provider value={true}><View style={[s.hero, style]}>{children}</View></InCard.Provider></OnPage.Provider>;
}

export type Tone = "neutral" | "primary" | "pending" | "danger" | "info";
const toneColors = (tone: Tone): [string, string] => ({
 neutral: [colors.track, colors.text], primary: [colors.primarySoft, colors.primaryText], pending: [colors.pendingSoft, colors.pendingText],
 danger: [colors.dangerSoft, colors.danger], info: [colors.infoSoft, colors.info],
} as const)[tone] as [string, string];

/** The 40 pt square before a row's text. */
export function LeadIcon({ name, tone = "neutral" }: { name: Icon; tone?: Tone }) {
 useThemeScheme();
 const [bg, fg] = toneColors(tone);
 return <View style={[s.lead, { backgroundColor: bg }]}><Glyph name={name} size={20} color={tone === "pending" ? colors.pendingIcon : fg} /></View>;
}

/** A short status label (Tenho, Por avaliar, Organizador…). Never the only cue: the text says it. */
export function Badge({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
 useThemeScheme();
 const [bg, fg] = toneColors(tone);
 return <Text style={[s.badge, { backgroundColor: bg, color: fg }]}>{label}</Text>;
}

type RowProps = {
 title: string; subtitle?: string; detail?: ReactNode; lead?: ReactNode; value?: string; end?: "chevron" | "down" | "expand" | "collapse" | "check" | "none";
 onPress?: () => void; accessibilityLabel?: string; accessibilityHint?: string; selected?: boolean; first?: boolean; inset?: number; strongTitle?: boolean; tone?: "default" | "link" | "danger";
 /** The row's own actions on the right (a button, a menu): outside the row's tap, so each stays its own target. */
 accessory?: ReactNode;
};
// List row: ≥ 56 pt, hairline separator inset to the text column (inset is measured as inside a Card).
export function Row({ title, subtitle, detail, lead, value, end: endProp, onPress, accessibilityLabel, accessibilityHint, selected, first, inset = space.lg, strongTitle, tone = "default", accessory }: RowProps) {
 useThemeScheme();
 const onPage = useContext(OnPage);
 // Only rows that do something show a chevron by default.
 const end = endProp ?? (onPress && !accessory ? "chevron" : "none");
 const separator = !first && <View style={[s.separator, { left: onPage ? Math.max(0, inset - space.lg) : inset }]} />;
 const body = <>
  {lead}
  <View style={s.rowMain}>
   <Text style={[type.body, s.rowTitle, strongTitle && strong, tone === "link" && { color: colors.primary }, tone === "danger" && { color: colors.danger }]}>{title}</Text>
   {!!subtitle && <Text style={type.caption}>{subtitle}</Text>}
   {detail}
  </View>
  {value != null && <Text style={/^[-+−–—\d\s.,:%/]*$/.test(value) ? s.rowValue : s.rowText}>{value}</Text>}
  {end === "chevron" && <Glyph name={icons.next} color={tone === "link" ? colors.primary : colors.chevron} />}
  {end === "down" && <Glyph name={icons.jump} color={colors.chevron} />}
  {(end === "expand" || end === "collapse") && <Expander open={end === "collapse"} />}
  {end === "check" && (selected ? <Glyph name={icons.done} size={22} color={colors.primary} /> : <View style={{ width: 22 }} />)}
 </>;
 const content = <>{separator}{body}</>;
 const style = [s.row, onPage && s.rowOnPage];
 if (accessory) return <View style={style}>
  {separator}
  {onPress ? <TouchableOpacity style={s.rowTap} onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityHint={accessibilityHint}>{body}</TouchableOpacity>
   : <View style={s.rowTap} accessible accessibilityLabel={accessibilityLabel}>{body}</View>}
  {accessory}
 </View>;
 if (!onPress) return <View style={style} accessible accessibilityLabel={accessibilityLabel}>{content}</View>;
 return <TouchableOpacity style={style} onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? (value != null ? `${title}: ${value}` : title)}
  accessibilityHint={accessibilityHint} accessibilityState={end === "check" ? { selected: !!selected } : end === "expand" || end === "collapse" ? { expanded: end === "collapse" } : undefined}>{content}</TouchableOpacity>;
}

// A setting turned on or off: the whole row (≥ 56 pt) is the one target; the native switch only shows the state.
export function SwitchRow({ title, subtitle, value, onChange, disabled, first }: { title: string; subtitle?: string; value: boolean; onChange: (next: boolean) => void; disabled?: boolean; first?: boolean }) {
 useThemeScheme();
 const onPage = useContext(OnPage);
 return <TouchableOpacity style={[s.row, onPage && s.rowOnPage, disabled && { opacity: 0.6 }]} disabled={disabled} onPress={() => onChange(!value)}
  accessibilityRole="switch" accessibilityLabel={title} accessibilityHint={subtitle} accessibilityState={{ checked: value, disabled: !!disabled }}>
  {!first && <View style={[s.separator, { left: onPage ? 0 : space.lg }]} />}
  <View style={s.rowMain}><Text style={type.body}>{title}</Text>{!!subtitle && <Text style={type.caption}>{subtitle}</Text>}</View>
  <View pointerEvents="none"><Switch value={value} disabled={disabled} accessible={false} importantForAccessibility="no" trackColor={{ true: colors.primary, false: colors.track }} /></View>
 </TouchableOpacity>;
}

// Expands in place; the body lines up with the row text.
export function Disclosure({ title, first, children, accessibilityLabel, flush }: { title: string; first?: boolean; children: ReactNode; accessibilityLabel?: string; flush?: boolean }) {
 useThemeScheme();
 const onPage = useContext(OnPage);
 const [open, setOpen] = useState(false);
 return <View>
  <Row title={title} first={first} end={open ? "collapse" : "expand"} onPress={() => setOpen(v => !v)} accessibilityLabel={accessibilityLabel ?? title} />
  {open && <View style={flush ? s.disclosureFlush : [s.disclosureBody, onPage && s.rowOnPage]}>{children}</View>}
 </View>;
}

// Caption aligned with row text: inset only matters inside a card; on the page it sits on the margin like the rows.
export function Note({ children, inset }: { children: ReactNode; inset?: boolean }) { useThemeScheme(); const inCard = useContext(InCard); return <Text style={[type.caption, inset && inCard && s.inset]}>{children}</Text>; }

type FieldProps = ComponentProps<typeof TextInput> & { label?: string; help?: string; error?: string; lead?: Icon; children?: ReactNode };

/**
 * A text field: label above, 52 pt box with a 3:1 border that turns to the action colour while typing, help or error
 * below. Everything else is a TextInput prop (ref included); children sit at the end of the box (e.g. show password).
 */
export function Field({ label, help, error, lead, children, style, onFocus, onBlur, accessibilityLabel, ...input }: FieldProps) {
 const scheme = useThemeScheme();
 const [focused, setFocused] = useState(false);
 return <View style={s.field}>
  {!!label && <Text style={[type.body, strong]}>{label}</Text>}
  <View style={[s.fieldBox, focused && s.fieldFocused, !!error && s.fieldError]}>
   {lead && <Glyph name={lead} size={20} color={colors.placeholder} />}
   <TextInput placeholderTextColor={colors.muted} keyboardAppearance={scheme} selectionColor={colors.primary} {...input}
    accessibilityLabel={accessibilityLabel ?? label ?? input.placeholder} style={[type.body, s.fieldInput, style]}
    onFocus={event => { setFocused(true); onFocus?.(event); }} onBlur={event => { setFocused(false); onBlur?.(event); }} />
   {children}
  </View>
  {!!error && <Text style={[type.caption, { color: colors.danger }]} accessibilityRole="alert">{error}</Text>}
  {!error && !!help && <Text style={type.caption}>{help}</Text>}
 </View>;
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (text: string) => void; placeholder: string }) {
 useThemeScheme();
 return <Field lead={icons.search} value={value} onChangeText={onChangeText} placeholder={placeholder} autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />;
}

export function Segmented<T extends string>({ items, value, onChange, role = "tab" }: { items: { key: T; label: string; count?: string }[]; value: T; onChange: (key: T) => void; role?: "tab" | "button" }) {
 useThemeScheme();
 return <View style={s.segmented} accessibilityRole={role === "tab" ? "tablist" : undefined}>
  {items.map(item => {
   const on = item.key === value;
   return <TouchableOpacity key={item.key} style={s.segmentTouch} accessibilityRole={role} accessibilityLabel={item.label} accessibilityState={{ selected: on }} onPress={() => onChange(item.key)}>
    <View style={[s.segment, on && s.segmentOn]}>
     <Text style={[s.segmentText, on && s.segmentTextOn]}>{item.label}</Text>
     {item.count != null && <Text style={[type.micro, s.center]}>{item.count}</Text>}
    </View>
   </TouchableOpacity>;
  })}
 </View>;
}

type ChipProps = { label: string; selected?: boolean; icon?: Icon; onPress: () => void; onLongPress?: () => void; removable?: boolean; accessibilityHint?: string } &
 Pick<ComponentProps<typeof TouchableOpacity>, "accessibilityRole" | "accessibilityState" | "accessibilityLabel">;

/** 40 pt pill inside a 44 pt touch area; selected inverts the colours and shows a tick. onRemove shows ×. */
export function Chip({ label, selected, icon, onPress, onLongPress, removable, accessibilityRole = "button", accessibilityState, accessibilityLabel, accessibilityHint }: ChipProps) {
 useThemeScheme();
 const fg = selected ? colors.background : colors.text;
 return <TouchableOpacity style={s.chipTouch} onPress={onPress} onLongPress={onLongPress} accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={accessibilityHint}
  accessibilityState={accessibilityState ?? (removable ? undefined : { selected: !!selected })}>
  <View style={[s.chip, selected && s.chipOn]}>
   {(icon || (selected && !removable)) && <Glyph name={icon ?? icons.done} size={16} color={fg} />}
   <Text style={[s.chipText, { color: fg }]}>{label}</Text>
   {removable && <Glyph name={icons.close} size={16} color={fg} />}
  </View>
 </TouchableOpacity>;
}

// Filter chips with optional counts; wrap onto a second line instead of scrolling sideways.
export function FilterChips<T extends string>({ items, value, onChange }: { items: { key: T; label: string; count?: number }[]; value: T; onChange: (key: T) => void }) {
 useThemeScheme();
 return <View style={s.chips}>
  {items.map(item => <Chip key={item.key} label={item.count != null ? `${item.label} ${item.count}` : item.label} selected={item.key === value} onPress={() => onChange(item.key)}
   accessibilityRole="tab" accessibilityLabel={item.count != null ? `${item.label}, ${item.count}` : item.label} />)}
 </View>;
}

export type TrioItem = { icon: Icon; color: string; value: string; label: string; accessibilityLabel: string; onPress: () => void };
// Three results with equal columns; with large text they become rows.
export function ResultsTrio({ items }: { items: TrioItem[] }) {
 useThemeScheme();
 const { width, fontScale } = useWindowDimensions();
 const large = isLarge(width, fontScale);
 return <View style={[s.trio, large && s.trioLarge]}>
  {items.map((item, index) => <TouchableOpacity key={item.label} style={[s.trioItem, !large && index > 0 && s.trioDivider, large && s.trioItemLarge, !large && index === 0 && { paddingLeft: 0 }]}
   accessibilityRole="button" accessibilityLabel={item.accessibilityLabel} onPress={item.onPress}>
   <View style={s.trioTop}><Glyph name={item.icon} size={18} color={item.color} /><Text style={type.title}>{item.value}</Text></View>
   <Text style={type.caption}>{item.label}</Text>
  </TouchableOpacity>)}
 </View>;
}

// Proportions only; values and access live in the labelled controls next to it.
export function ProportionBar({ parts, height = 8 }: { parts: { value: number; color: string }[]; height?: number }) {
 useThemeScheme();
 const visible = parts.filter(p => p.value > 0);
 if (!visible.length) return <View style={[s.bar, { height, backgroundColor: colors.track }]} accessible={false} />;
 return <View style={[s.bar, { height }]} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
  {visible.map((p, i) => <View key={i} style={{ flex: p.value, backgroundColor: p.color }} />)}
 </View>;
}

// Relative size within a list (e.g. most played); the number beside it carries the value.
export function RankBar({ value, max }: { value: number; max: number }) {
 useThemeScheme();
 return <View style={s.rank} accessible={false}><View style={[s.rankFill, { width: `${Math.round(100 * value / Math.max(1, max))}%` }]} /></View>;
}

// Neutral: matches outside the known results («Não definido» or older records with an incomplete result), with access to the list.
// Nothing here waits for anyone, so it is not gold.
export function CoverageNotice({ label, onPress, accessibilityLabel, style }: { label: string; onPress: () => void; accessibilityLabel?: string; style?: StyleProp<ViewStyle> }) {
 useThemeScheme();
 return <TouchableOpacity style={[s.coverage, style]} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} onPress={onPress}>
  <Glyph name={icons.info} color={colors.icon} />
  <Text style={[type.body, s.flex]}>{label}</Text>
  <Glyph name={icons.next} />
 </TouchableOpacity>;
}

type ButtonProps = {
 title: string; onPress: () => void; variant?: "primary" | "secondary" | "plain" | "danger"; size?: "md" | "sm";
 icon?: Icon | ReactNode; iconEnd?: Icon; description?: string; loading?: boolean; disabled?: boolean;
 accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
};

/**
 * The one button: primary (the action of the screen, at most one), secondary (other actions), plain (a quiet action
 * or link) and danger (risky, never filled). md is 52 pt; sm keeps a 44 pt touch area.
 */
export function Button({ title, onPress, variant = "secondary", size = "md", icon, iconEnd, description, loading, disabled, accessibilityLabel, style }: ButtonProps) {
 useThemeScheme();
 const fg = variant === "primary" ? colors.onPrimary : variant === "danger" ? colors.danger : variant === "plain" ? colors.primary : colors.text;
 const off = !!disabled || !!loading;
 return <TouchableOpacity style={[s.button, size === "sm" && s.buttonSmall, variant === "primary" && s.buttonPrimary, variant === "secondary" && s.buttonSecondary,
  !!description && s.buttonDescribed, disabled && s.disabled, style]} disabled={off} onPress={onPress}
  accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityHint={description} accessibilityState={{ disabled: off, busy: !!loading }}>
  {/* While busy the label keeps its place (the button does not change size) and the indicator sits over it. */}
  <View style={[s.buttonContent, !!description && s.buttonContentDescribed, loading && s.hidden]}>
   {typeof icon === "string" ? <Glyph name={icon as Icon} size={20} color={fg} /> : icon}
   <View style={description ? s.flex : s.buttonLabel}>
    <Text style={[size === "sm" ? s.buttonTextSmall : s.buttonText, variant === "primary" && s.buttonTextPrimary, { color: fg }, !description && s.center]}>{title}</Text>
    {!!description && <Text style={[type.caption, { color: fg }]}>{description}</Text>}
   </View>
   {iconEnd && <Glyph name={iconEnd} size={18} color={fg} />}
  </View>
  {loading && <ActivityIndicator style={StyleSheet.absoluteFill} color={fg} />}
 </TouchableOpacity>;
}

/** 44 pt icon button: tonal square by default, plain in bars; count shows a small number on it. */
export function IconButton({ icon, onPress, accessibilityLabel, plain, color = colors.text, count }: { icon: Icon; onPress: () => void; accessibilityLabel: string; plain?: boolean; color?: string; count?: number }) {
 useThemeScheme();
 return <TouchableOpacity style={[s.iconButton, plain && s.iconButtonPlain]} onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
  <Glyph name={icon} size={22} color={color} />
  {!!count && <Text style={s.count}>{count}</Text>}
 </TouchableOpacity>;
}

/** Nothing here yet: what it is, why, and the one useful next step. No illustration. */
export function EmptyState({ title, message, action, icon }: { title: string; message?: string; action?: ReactNode; icon?: Icon }) {
 useThemeScheme();
 return <View style={s.empty}>
  {icon && <LeadIcon name={icon} />}
  <Text style={[type.head, s.center]} accessibilityRole="header">{title}</Text>
  {!!message && <Text style={[type.body, s.center, { color: colors.muted }]}>{message}</Text>}
  {action && <View style={s.emptyAction}>{action}</View>}
 </View>;
}

/**
 * A person as a piece at the table (direction C): avatar and name, chosen or not. selected shows a tick; winner a crown
 * and a gold ring. Not chosen is dimmed, never hidden. The whole piece is the touch target (≥ 80 × 88 pt).
 */
export function PersonToken({ name, tint, uri, selected, winner, disabled, onPress, accessibilityLabel, role = "checkbox" }: { name: string; tint?: PersonTint; uri?: string | null;
  selected: boolean; winner?: boolean; disabled?: boolean; onPress?: () => void; accessibilityLabel?: string; role?: "checkbox" | "radio" }) {
 useThemeScheme();
 return <TouchableOpacity style={s.token} onPress={onPress} disabled={disabled || !onPress} accessibilityRole={role} accessibilityLabel={accessibilityLabel ?? name}
  accessibilityState={role === "radio" ? { selected: !!winner, disabled: !!disabled } : { checked: selected, disabled: !!disabled }}>
  <View style={[s.tokenAvatar, winner && s.tokenWinner, !selected && s.tokenOff]}>
   <Avatar name={name} uri={uri} tint={tint} size={52} />
   {winner ? <View style={s.tokenCrown}><Glyph name={icons.winner} size={16} color={colors.starOutline} /></View>
    : selected && role === "checkbox" && <View style={s.tokenCheck}><Glyph name={icons.done} size={14} color={colors.onPrimary} /></View>}
  </View>
  <Text style={[type.micro, s.center, selected ? { color: colors.text } : null]} numberOfLines={2}>{name}</Text>
 </TouchableOpacity>;
}

// The person's photo when there is one (and it loads); otherwise their initial. tint = [background, initial colour];
// without it, the colour of userId (C3), or neutral when the person is unknown. Screens with several people pass tints from personTints.
export function Avatar({ name, size = 40, uri, tint: given, userId }: { name: string; size?: number; uri?: string | null; tint?: PersonTint; userId?: string | null }) {
 useThemeScheme();
 const tint = given ?? personTints([userId])(userId);
 return <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2 }, tint && { backgroundColor: tint[0] }]} accessible={false}>
  {uri ? <AvatarPhoto name={name} uri={uri} size={size} color={tint?.[1]} />
   : <Text style={[s.initial, { color: tint?.[1] ?? colors.muted, fontSize: Math.round(size * 0.4), lineHeight: Math.round(size * 0.5) }]}>{name.slice(0, 1).toLocaleUpperCase() || "?"}</Text>}
 </View>;
}

export const s = themedStyles(() => ({
 flex: { flex: 1, minWidth: 0 },
 center: { textAlign: "center" },
 disabled: { opacity: 0.4 },
 section: { gap: space.sm },
 // E8-15: when the title and its note do not fit on one line, the note goes below instead of squeezing the title.
 sectionHead: { flexDirection: "row", alignItems: "flex-end", columnGap: space.md, rowGap: 2, flexWrap: "wrap" },
 sectionTitle: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
 sectionHeadAction: { alignItems: "center" },
 sectionNote: { flexShrink: 1, textAlign: "right" },
 card: { backgroundColor: colors.card, borderRadius: radius.card, borderCurve: "continuous", overflow: "hidden" },
 padded: { padding: space.lg },
 hero: { backgroundColor: colors.hero, borderRadius: radius.hero, borderCurve: "continuous", padding: space.lg, gap: space.md },
 lead: { width: 40, height: 40, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center", flexShrink: 0 },
 badge: { alignSelf: "flex-start", fontSize: 12, lineHeight: 16, fontWeight: "800", paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
 row: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.lg },
 rowOnPage: { paddingHorizontal: 0 },
 rowMain: { flex: 1, minWidth: 0, gap: 2 },
 rowTap: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.md, alignSelf: "stretch" },
 rowTitle: { fontWeight: "600" },
 rowText: { ...type.body, color: colors.muted, textAlign: "right", flexShrink: 1, maxWidth: "55%" },
 rowValue: { fontFamily: fonts.display, fontSize: 18, lineHeight: 22, fontWeight: "800", color: colors.text, fontVariant: ["tabular-nums"], textAlign: "right", flexShrink: 0 },
 separator: { position: "absolute", top: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
 disclosureBody: { paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm },
 disclosureFlush: { paddingBottom: space.xs },
 inset: { paddingHorizontal: space.lg },
 field: { gap: 6 },
 fieldBox: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.sm, paddingLeft: 14, borderWidth: 1, borderColor: colors.fieldStrong, borderRadius: radius.control, borderCurve: "continuous", backgroundColor: colors.card },
 fieldFocused: { borderColor: colors.primary },
 fieldError: { borderColor: colors.danger },
 fieldInput: { flex: 1, minWidth: 0, minHeight: 50, paddingVertical: 12, paddingRight: 14, color: colors.text },
 segmented: { flexDirection: "row", paddingHorizontal: 3, gap: 2, borderRadius: 13, borderCurve: "continuous", backgroundColor: colors.track },
 segmentTouch: { flex: 1, minWidth: 0, minHeight: touch, paddingVertical: 3, justifyContent: "center" },
 segment: { flexGrow: 1, minHeight: 38, paddingVertical: space.xs, paddingHorizontal: 6, borderRadius: 10, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
 segmentOn: { backgroundColor: colors.card, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
 segmentText: { fontSize: 14, lineHeight: 19, fontWeight: "700", color: colors.muted, textAlign: "center" },
 segmentTextOn: { color: colors.text },
 trio: { flexDirection: "row" },
 trioLarge: { flexDirection: "column", gap: space.xs },
 trioItem: { flex: 1, minWidth: 0, minHeight: touch, gap: 2, paddingHorizontal: space.md, justifyContent: "center" },
 trioItemLarge: { flex: 0, paddingHorizontal: 0 },
 trioDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.line },
 trioTop: { flexDirection: "row", alignItems: "center", gap: 6 },
 bar: { flexDirection: "row", gap: 2, borderRadius: 4, overflow: "hidden" },
 rank: { height: 4, borderRadius: 2, backgroundColor: colors.hair, overflow: "hidden", marginTop: 4 },
 rankFill: { height: "100%", borderRadius: 2, backgroundColor: colors.shared },
 coverage: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: touch, paddingVertical: 10, paddingHorizontal: space.md, borderRadius: radius.control, backgroundColor: colors.track },
 button: { minHeight: 52, borderRadius: 14, borderCurve: "continuous", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingVertical: 10, paddingHorizontal: 20 },
 buttonSmall: { minHeight: touch, paddingVertical: 8, paddingHorizontal: space.lg, borderRadius: radius.control },
 buttonPrimary: { backgroundColor: colors.primary },
 buttonSecondary: { backgroundColor: colors.track },
 buttonContent: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, flexShrink: 1 },
 buttonDescribed: { justifyContent: "flex-start" },
 buttonContentDescribed: { flex: 1, justifyContent: "flex-start", gap: space.md },
 hidden: { opacity: 0 },
 buttonLabel: { flexShrink: 1 },
 buttonText: { fontSize: 16, lineHeight: 21, fontWeight: "700" },
 buttonTextSmall: { fontSize: 15, lineHeight: 20, fontWeight: "700" },
 buttonTextPrimary: { fontWeight: "800" },
 iconButton: { width: touch, height: touch, borderRadius: 14, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: colors.track },
 iconButtonPlain: { backgroundColor: "transparent" },
 count: { position: "absolute", top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, overflow: "hidden", backgroundColor: colors.primary, color: colors.onPrimary, fontSize: 12, lineHeight: 20, fontWeight: "800", textAlign: "center" },
 empty: { alignItems: "center", gap: space.sm, paddingVertical: space.xl, paddingHorizontal: space.lg },
 emptyAction: { marginTop: space.sm, alignSelf: "stretch", alignItems: "center" },
 chips: { flexDirection: "row", flexWrap: "wrap", columnGap: space.sm },
 chipTouch: { minHeight: touch, justifyContent: "center" },
 chip: { minHeight: 40, minWidth: touch, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 12, borderRadius: 20, backgroundColor: colors.track },
 chipOn: { backgroundColor: colors.text },
 chipText: { fontSize: 14, lineHeight: 19, fontWeight: "700" },
 avatar: { backgroundColor: colors.track, alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" },
 initial: { fontFamily: fonts.display, fontWeight: "800", textAlign: "center" },
 token: { width: 80, minHeight: 88, alignItems: "center", gap: 4, paddingVertical: 4 },
 tokenAvatar: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "transparent" },
 tokenWinner: { borderColor: colors.starOutline },
 tokenOff: { opacity: 0.4 },
 tokenCheck: { position: "absolute", right: -2, top: -2, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.background },
 tokenCrown: { position: "absolute", top: -12, alignSelf: "center", backgroundColor: colors.background, borderRadius: 10, paddingHorizontal: 2 },
}));
