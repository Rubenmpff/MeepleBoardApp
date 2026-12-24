export type CampaignStatus =
  | "Active"
  | "Completed"
  | "Abandoned";

export type CampaignMemberStatus =
  | "Pending"
  | "Accepted"
  | "Declined"
  | "Removed"
  | "Left";

export interface CampaignMember {
  userId: string;
  userName: string;
  isCreator: boolean;
  status: CampaignMemberStatus;
  invitedAt: string;
  respondedAt?: string | null;
}

export interface JournalEntry {
  id: string;
  userId: string;
  userName: string;
  personalRating?: number | null;
  notes?: string | null;
  tags?: string | null;
  photoUrls: string[];
  unavailablePhotoCount?: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CampaignMatch {
  canReadJournal?: boolean;
  /** The viewer may correct the title (manages the campaign or registered the match). */
  canEdit?: boolean;
  /** The viewer may take the encounter out of the campaign (manages it, or played the match). */
  canRemove?: boolean;
  id: string;
  matchId: string;
  gameName?: string | null;
  matchDate: string;
  sessionNumber?: number | null;
  sessionTitle?: string | null;
  isSoloGame: boolean;
  durationInMinutes?: number | null;
  location?: string | null;
  journalEntries: JournalEntry[];
  /** The viewer already rated this match (zero counts), also before it joined the campaign. */
  viewerRated?: boolean;
}

export interface Campaign {
  id: string;
  name: string;
  gameId: string;
  gameName?: string | null;
  gameImageUrl?: string | null;
  creatorId: string;
  creatorUserName?: string | null;
  status: CampaignStatus;
  notes?: string | null;
  memberCount: number;
  matchCount: number;
  averagePersonalRating?: number | null;
  createdAt: string;
  completedAt?: string | null;
  members: CampaignMember[];
  matches: CampaignMatch[];
}

export interface CreateCampaignPayload {
  name: string;
  gameId: string;
  notes?: string;
}

export interface UpsertJournalEntryPayload {
  personalRating?: number | null;
  notes?: string | null;
  tags?: string | null;
}

export interface AddMatchToCampaignPayload {
  matchId: string;
  sessionNumber?: number | null;
  sessionTitle?: string | null;
}

export function getCampaignStatusKey(
  status: CampaignStatus
): string {
  switch (status) {
    case "Active":
      return "status.active";

    case "Completed":
      return "status.completed";

    case "Abandoned":
      return "status.abandoned";
  }
}

export function getCampaignMemberStatusKey(
  status: CampaignMemberStatus
): string {
  switch (status) {
    case "Pending":
      return "memberStatus.pending";

    case "Accepted":
      return "memberStatus.accepted";

    case "Declined":
      return "memberStatus.declined";

    case "Removed":
      return "memberStatus.removed";

    case "Left":
      return "memberStatus.left";
  }
}
