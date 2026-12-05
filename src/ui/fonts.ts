import { StyleSheet, type StyleProp, type TextStyle } from "react-native";

// Typefaces of direction C: Bricolage Grotesque for titles and figures, Figtree for everything else.
// Styles name a family (fonts.display, fonts.text, or none for text) and a weight, as usual; the app's Text and
// TextInput turn that into the loaded face, because a font loaded at run time has one face per name and
// fontWeight alone does not pick it. Files and licences: assets/fonts (SIL Open Font License 1.1).
export const fonts = { text: "Figtree", display: "Bricolage Grotesque" } as const;

// Names are the PostScript names, so the same names work when the files are built into the app.
const textFaces = { 400: "Figtree-Regular", 500: "Figtree-Medium", 600: "Figtree-SemiBold", 700: "Figtree-Bold", 800: "Figtree-ExtraBold" } as const;
const italicFace = "Figtree-Italic";
const displayFace = "BricolageGrotesque-ExtraBold";

export const fontFaces = [...Object.values(textFaces), italicFace, displayFace] as const;

// Until the files are loaded (tests, first frame) styles pass through; if loading fails, the system font is used.
let state: "pending" | "ready" | "failed" = "pending";
export const setFontsState = (next: "ready" | "failed") => { state = next; };

const numericWeight = (weight: TextStyle["fontWeight"]): number =>
  weight === "bold" ? 700 : weight == null || weight === "normal" ? 400 : Number(weight) || 400;

function faceFor(family: string | undefined, weight: TextStyle["fontWeight"], italic: boolean): string | undefined {
  if (family === fonts.display) return displayFace;
  if (family !== undefined && family !== fonts.text) return undefined;
  if (italic) return italicFace;
  const w = numericWeight(weight);
  return textFaces[w >= 800 ? 800 : w >= 700 ? 700 : w >= 600 ? 600 : w >= 500 ? 500 : 400];
}

/** What nested text inherits from the text around it. */
export type FontInheritance = Pick<TextStyle, "fontFamily" | "fontWeight" | "fontStyle">;

/** The family, weight and style a text uses: its own, else what it inherits (as React Native nests text). */
export function fontOf(style: StyleProp<TextStyle>, inherited?: FontInheritance): FontInheritance {
  if (state === "pending") return {}; // nothing to resolve yet
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  return { fontFamily: flat.fontFamily ?? inherited?.fontFamily, fontWeight: flat.fontWeight ?? inherited?.fontWeight, fontStyle: flat.fontStyle ?? inherited?.fontStyle };
}

/** The style with the loaded face for its family and weight (fontWeight is dropped so nothing is drawn bolder). */
export function typeface<S extends StyleProp<TextStyle>>(style: S, inherited?: FontInheritance): S | StyleProp<TextStyle> {
  if (state === "pending") return style;
  const font = fontOf(style, inherited);
  const role = font.fontFamily === fonts.display || font.fontFamily === fonts.text;
  if (state === "failed") return role ? [style, { fontFamily: undefined }] : style;
  const face = faceFor(font.fontFamily, font.fontWeight, font.fontStyle === "italic");
  return face ? [style, { fontFamily: face, fontWeight: undefined, fontStyle: undefined }] : style;
}
