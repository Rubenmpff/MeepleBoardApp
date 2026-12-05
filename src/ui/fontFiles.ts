import type { fontFaces } from "./fonts";

// The font files, bundled with the app (no font service). Loaded once by the root layout; builds also embed them
// through the expo-font plugin in app.json, so they are there before the first frame.
export const fontFiles: Record<(typeof fontFaces)[number], number> = {
  "Figtree-Regular": require("@/assets/fonts/Figtree-Regular.ttf"),
  "Figtree-Medium": require("@/assets/fonts/Figtree-Medium.ttf"),
  "Figtree-SemiBold": require("@/assets/fonts/Figtree-SemiBold.ttf"),
  "Figtree-Bold": require("@/assets/fonts/Figtree-Bold.ttf"),
  "Figtree-ExtraBold": require("@/assets/fonts/Figtree-ExtraBold.ttf"),
  "Figtree-Italic": require("@/assets/fonts/Figtree-Italic.ttf"),
  "BricolageGrotesque-ExtraBold": require("@/assets/fonts/BricolageGrotesque-ExtraBold.ttf"),
};
