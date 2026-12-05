import { colors, themedStyles } from "@/src/ui/theme";
import { APP_THEME as theme } from "./appTheme";

export const UI_STYLES = themedStyles(() => ({
  card: { backgroundColor: colors.card, borderRadius: theme.radius.card, borderWidth: 1, borderColor: colors.line },
  title: { ...theme.text.title, color: colors.text },
  section: { ...theme.text.section, color: colors.text },
  body: { ...theme.text.body, color: colors.text },
  caption: { ...theme.text.caption, color: colors.text },
  muted: { ...theme.text.caption, color: colors.muted },
  empty: { ...theme.text.body, color: colors.muted, textAlign: "center" },
  button: { minHeight: 48, borderRadius: theme.radius.small, paddingHorizontal: theme.space.lg, paddingVertical: theme.space.md, alignItems: "center", justifyContent: "center" },
  control: { minHeight: 44, borderRadius: theme.radius.small, justifyContent: "center" },
  iconButton: { width: 44, height: 44, borderRadius: theme.radius.small, alignItems: "center", justifyContent: "center" },
  field: { ...theme.text.body, minHeight: 48, borderWidth: 1, borderColor: colors.field, borderRadius: theme.radius.small, backgroundColor: colors.card, color: colors.text, paddingHorizontal: theme.space.md, paddingVertical: theme.space.md },
}));
