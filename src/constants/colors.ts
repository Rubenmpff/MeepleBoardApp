import { themed } from "@/src/ui/theme";

// Legacy names kept for existing screens; values follow the active theme (src/ui/theme).
export const COLORS = themed(c => ({
  primary: c.primary,
  secondary: c.pendingText,

  background: c.background,
  surface: c.track,
  card: c.card,

  onSurface: c.primary,
  onBackground: c.text,
  textMuted: c.muted,

  error: c.danger,
  success: c.primary,

  active: c.primary,
  inactive: c.chevron,

  star: c.gold,
  campaign: c.friend,
  journal: c.pendingIcon,

  border: c.line,
}));
