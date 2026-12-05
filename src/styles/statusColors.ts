import { themed } from "@/src/ui/theme";

// Status keeps its semantic colour; actions continue to use the primary colour.
export const SESSION_STATUS_COLORS = themed(c => ({
  Upcoming: c.info,
  Active: c.primary,
  Closed: c.muted,
  Cancelled: c.danger,
}));

export const CAMPAIGN_STATUS_COLORS = themed(c => ({
  Active: c.primary,
  Completed: c.primary,
  Abandoned: c.muted,
}));
