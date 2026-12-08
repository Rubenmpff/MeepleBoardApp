import { useSyncExternalStore } from "react";
import * as ReactNative from "react-native";
import { StyleSheet } from "react-native";
import { fonts } from "./fonts";

export { fonts };

// MeepleBoard design tokens (direction C evolved, «Peças em Jogo»), the single source of colour for the app.
// Every older palette (constants/colors, styles/appTheme, styles/clubTheme, styles/uiStyles, auth/styles/authTheme)
// reads from here. Light and dark have the same keys; components never hold their own colours.
//
// Light primary and info are a shade darker than the prototype (#C8461A, #2F6FD6) so text on every light
// surface reaches WCAG AA (4.5:1).
//
// Meaning: tijolo (primary) = actions and «tu»; info/friend = other people and sessions; soft gold = something
// waiting for you; danger only for risky actions and errors. Losses are neutral, never red.

export type Scheme = "light" | "dark";
export type ThemePreference = "system" | "light" | "dark";

const light = {
  background: "#F3F3F0", card: "#FFFFFF", hero: "#E8E8E2", band: "#EDEDE7", tint: "#F8F8F5", track: "#E8E8E2",
  text: "#16171A", muted: "#5A5E65", placeholder: "#6B6F76", icon: "#5A5E65", chevron: "#787C82", empty: "#B5B7BC",
  line: "#DCDCD5", hair: "#E6E6E0", heroLine: "#DCDCD5", field: "#DCDCD5", fieldStrong: "#8A8D93",
  primary: "#B53E16", onPrimary: "#FFFFFF", primarySoft: "#FBE4D8", primaryText: "#9C3410",
  info: "#2A64C2", infoSoft: "#E3ECFB", friend: "#2A64C2", shared: "#9DB8E8", online: "#2E8540",
  loss: "#CFCFC8", draw: "#8E9097",
  danger: "#B0173B", dangerSoft: "#FBE4E8", dangerLine: "#F0B8C4",
  pendingSoft: "#FFEFC2", pendingLine: "#EBD58F", pendingText: "#5F4300", pendingIcon: "#8A6200",
  gold: "#DCA52B", star: "#F5BE32", starOutline: "#8A6200", ratingTick: "rgba(255,255,255,0.7)",
  switchOff: "#6B6F76", decoration: "#F2C4AE", decorationStrong: "#E39A78",
  floating: "rgba(255,255,255,0.9)", scrim: "rgba(18,18,20,0.4)", shadow: "#000000",
};

export type Palette = { readonly [K in keyof typeof light]: string };

const dark: Palette = {
  background: "#111215", card: "#1A1C20", hero: "#25282D", band: "#1F2125", tint: "#16181B", track: "#25282D",
  text: "#F2F2EE", muted: "#A2A6AD", placeholder: "#8E9298", icon: "#A2A6AD", chevron: "#7E828A", empty: "#5A5E65",
  line: "#32363C", hair: "#2A2D32", heroLine: "#32363C", field: "#3A3E44", fieldStrong: "#6B7078",
  primary: "#FF7A45", onPrimary: "#1C0C04", primarySoft: "#3A2117", primaryText: "#FFA27C",
  info: "#6FA3FF", infoSoft: "#1D2D47", friend: "#6FA3FF", shared: "#3B5A8C", online: "#4CC26A",
  loss: "#3C4047", draw: "#7E828A",
  danger: "#FF6E86", dangerSoft: "#3A1520", dangerLine: "#6B2433",
  pendingSoft: "#3A3113", pendingLine: "#5A4A1C", pendingText: "#F3D27C", pendingIcon: "#F3D27C",
  gold: "#E8B84A", star: "#F5BE32", starOutline: "#C99A1E", ratingTick: "rgba(28,12,4,0.5)",
  switchOff: "#8E9298", decoration: "#5A2E1C", decorationStrong: "#8A4528",
  floating: "rgba(26,28,32,0.9)", scrim: "rgba(0,0,0,0.6)", shadow: "#000000",
};

export const palettes: Readonly<Record<Scheme, Palette>> = { light, dark };

// Over photos and covers the same in both themes: white marks on a dark veil.
export const media = {
  on: "#FFFFFF", chip: "rgba(255,255,255,0.92)", soft: "rgba(0,0,0,0.35)", scrim: "rgba(0,0,0,0.55)", strong: "rgba(0,0,0,0.75)",
} as const;

// Person colours (decisions C3): chosen by id, six hues, the initials always readable; colour is never the only cue.
// «Tu» uses the primary colour.
export const personPalettes: Readonly<Record<Scheme, readonly { color: string; on: string }[]>> = {
  light: [
    { color: "#2F6FD6", on: "#FFFFFF" }, { color: "#24774F", on: "#FFFFFF" }, { color: "#8A4FB0", on: "#FFFFFF" },
    { color: "#B23A6E", on: "#FFFFFF" }, { color: "#0F7286", on: "#FFFFFF" }, { color: "#5F6E14", on: "#FFFFFF" },
  ],
  dark: [
    { color: "#6FA3FF", on: "#0B1A33" }, { color: "#4CC68B", on: "#062016" }, { color: "#C79BF0", on: "#24103A" },
    { color: "#F08AB8", on: "#3A0B22" }, { color: "#4FC3D6", on: "#04232A" }, { color: "#B6C76A", on: "#1E2405" },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Active scheme: the person's preference (Automático, Claro, Escuro), or the system's when Automático.

let preference: ThemePreference = "system";
let active: Scheme = ReactNative.Appearance?.getColorScheme?.() === "dark" ? "dark" : "light";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const getPreference = () => preference;

export const getThemePreference = (): ThemePreference => preference;
export const currentScheme = (): Scheme => active;

/** Applies a preference: native views (alerts, keyboard, pickers) follow it too. Saving is done by themePreference.ts. */
export function applyThemePreference(next: ThemePreference): void {
  preference = next;
  ReactNative.Appearance?.setColorScheme?.(next === "system" ? "auto" : next);
  if (next !== "system") active = next;
  emit();
}

/** The scheme in use. Every component that shows themed colours calls it, so a change re-renders the app. */
export function useThemeScheme(): Scheme {
  const system = ReactNative.useColorScheme?.();
  const chosen = useSyncExternalStore(subscribe, getPreference, getPreference);
  active = chosen === "system" ? (system === "dark" ? "dark" : "light") : chosen;
  return active;
}

export const useThemeColors = (): Palette => palettes[useThemeScheme()];
export const usePersonPalette = () => personPalettes[useThemeScheme()];

/** The colour of a person, fixed by their id (same person, same colour); «tu» is the primary colour. */
export function personColorIndex(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash % personPalettes.light.length;
}

/**
 * Colours for the people shown together on one screen (collision rule C3): each keeps the colour of its id unless
 * someone earlier in id order already has it; then it takes the next free one. Up to six people, all different.
 * With more than six the rule starts again, so each colour is repeated as few times as possible; the name and the
 * initial always go with the colour.
 */
export function assignPersonColors(ids: readonly string[]): Record<string, number> {
  const size = personPalettes.light.length;
  const taken = new Set<number>();
  const result: Record<string, number> = {};
  for (const id of [...new Set(ids)].sort()) {
    if (taken.size === size) taken.clear();
    let index = personColorIndex(id);
    while (taken.has(index)) index = (index + 1) % size;
    taken.add(index);
    result[id] = index;
  }
  return result;
}

/** [background, initial] of a person's avatar. */
export type PersonTint = readonly [string, string];

/**
 * Avatar colours for the people on one screen: «tu» (me) always has the action colour and is not one of the six;
 * the others follow assignPersonColors. Read during render, after useThemeScheme().
 */
export function personTints(ids: readonly (string | null | undefined)[], me?: string | null): (id?: string | null) => PersonTint | undefined {
  const palette = palettes[active], people = personPalettes[active];
  const assigned = assignPersonColors(ids.filter((id): id is string => !!id && id !== me));
  return id => {
    if (!id) return undefined;
    if (id === me) return [palette.primary, palette.onPrimary];
    const person = people[assigned[id] ?? personColorIndex(id)];
    return [person.color, person.on];
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Theme-aware values that read like plain objects: they resolve against the active scheme when read.

function perScheme<T extends object>(build: (palette: Palette) => T): T {
  const cache: Partial<Record<Scheme, T>> = {};
  const current = () => (cache[active] ??= build(palettes[active]));
  return new Proxy({} as T, {
    get: (_, key) => current()[key as keyof T],
    has: (_, key) => key in current(),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_, key) => {
      const value = current()[key as keyof T];
      return value === undefined ? undefined : { value, enumerable: true, configurable: true, writable: false };
    },
  });
}

/** The active palette, for values used while rendering (icon colours, inline styles). */
export const colors: Palette = perScheme(palette => palette);

/** Derived token sets (older palettes, status colours) that follow the active scheme. */
export const themed = perScheme;

/** StyleSheet.create for colours that depend on the theme: one sheet per scheme, built on first use. */
type StyleInput = Parameters<typeof StyleSheet.create>[0];

export function themedStyles<S extends StyleInput>(build: () => S): Readonly<S> {
  return perScheme(() => StyleSheet.create(build()));
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { card: 14, control: 12, hero: 16, sheet: 22 } as const;
export const touch = 44;

// Six text styles (direction C): titles and figures in Bricolage Grotesque, the rest in Figtree. Sizes grow with
// Dynamic Type; layouts reflow instead of clipping.
export const type = themedStyles(() => ({
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, fontWeight: "800", letterSpacing: -0.8, color: colors.text, fontVariant: ["tabular-nums"] },
  title: { fontFamily: fonts.display, fontSize: 25, lineHeight: 30, fontWeight: "800", letterSpacing: -0.5, color: colors.text, fontVariant: ["tabular-nums"] },
  head: { fontFamily: fonts.display, fontSize: 18, lineHeight: 23, fontWeight: "800", letterSpacing: -0.2, color: colors.text },
  body: { fontSize: 16, lineHeight: 22, fontWeight: "500", color: colors.text },
  caption: { fontSize: 14, lineHeight: 19, fontWeight: "500", color: colors.muted },
  micro: { fontSize: 12, lineHeight: 16, fontWeight: "500", color: colors.muted },
}));
export const strong = { fontWeight: "700" as const };
export const numeric = { fontVariant: ["tabular-nums" as const] };

// Large text switches side-by-side layouts to columns.
export const isLarge = (width: number, fontScale: number) => width < 360 || fontScale > 1.25;
