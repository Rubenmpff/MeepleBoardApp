import { fonts, radius, space, themed } from "@/src/ui/theme";

// Shared visual language; values come from src/ui/theme so every screen uses one palette and type scale.
export const APP_THEME = {
  colors: themed(c => ({
    background: c.background, card: c.card, text: c.text,
    muted: c.muted, primary: c.primary, primarySoft: c.primarySoft, onPrimary: c.onPrimary,
    session: c.info, sessionSoft: c.infoSoft, library: c.primary, librarySoft: c.primarySoft,
    campaign: c.friend, campaignSoft: c.hero, journal: c.pendingText, journalSoft: c.pendingSoft,
    border: c.line, hero: c.hero,
  })),
  space: { xs: space.xs, sm: space.sm, md: space.md, lg: space.lg, xl: space.xl, xxl: 32 },
  radius: { small: radius.control, card: radius.card },
  text: {
    title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, fontWeight: "800" as const },
    section: { fontFamily: fonts.display, fontSize: 17, lineHeight: 22, fontWeight: "800" as const },
    body: { fontSize: 15, lineHeight: 20 },
    caption: { fontSize: 13, lineHeight: 18 },
  },
} as const;

// Opt-in palette: semantic status colours remain distinct from primary actions.
export const UI_COLORS = themed(c => ({
  primary: c.primary, secondary: c.info, background: c.background, surface: c.card, card: c.card,
  onSurface: c.primary, onBackground: c.text, textMuted: c.muted, error: c.danger, success: c.primary,
  active: c.primary, inactive: c.chevron, star: c.star, campaign: c.friend, journal: c.pendingIcon, border: c.line,
  text: c.text, muted: c.muted, primarySoft: c.primarySoft, onPrimary: c.onPrimary,
  session: c.info, sessionSoft: c.infoSoft, library: c.primary, librarySoft: c.primarySoft,
  campaignSoft: c.hero, journalSoft: c.pendingSoft, hero: c.hero,
}));

// Bright gold fill with a contrasting outline; empty stars stay hollow.
export const RATING_COLORS = themed(c => ({ gold: c.star, outline: c.starOutline, empty: c.muted }));
