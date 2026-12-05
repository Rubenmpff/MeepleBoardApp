import { themed } from "@/src/ui/theme";

// Authentication palette: the same tokens as the app (src/ui/theme), with the names the sign-in screens use.
export const AUTH_COLORS = themed(c => ({
  background: c.background, hero: c.hero, mint: c.primarySoft,
  text: c.text, muted: c.muted, primary: c.primary, onPrimary: c.onPrimary,
  switchOff: c.switchOff, field: c.card, border: c.fieldStrong, error: c.danger, errorSoft: c.dangerSoft,
  inactive: c.track, decoration: c.decoration, decorationStrong: c.decorationStrong,
}));
