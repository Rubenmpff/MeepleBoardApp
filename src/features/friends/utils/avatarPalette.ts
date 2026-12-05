import { colors, personTints } from "@/src/ui/theme";

// Colour of a person shown alone, chosen by their id (C3): the same person keeps the same colour on every screen.
export type AvatarColor = { bg: string; fg: string };

export function avatarColors(userId?: string | null): AvatarColor {
  const [bg, fg] = personTints([userId])(userId) ?? [colors.track, colors.muted];
  return { bg, fg };
}
