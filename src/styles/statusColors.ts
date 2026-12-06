import type { Tone } from "@/src/ui/components";

// Status keeps its meaning in the Badge tone; the text always names it.
export const SESSION_STATUS_TONES: Record<string, Tone> = { Upcoming: "info", Active: "primary", Closed: "neutral", Cancelled: "danger" };
export const CAMPAIGN_STATUS_TONES: Record<string, Tone> = { Active: "primary", Completed: "primary", Abandoned: "neutral" };
