// src/features/users/services/userService.ts

import api from "@/src/services/api";
import { LibraryPrivacy, User } from "../types/User";

export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get("/users/me");
  return response.data;
};

export const updateLibraryPrivacy = async (privacy: LibraryPrivacy): Promise<void> => {
  await api.patch("/users/me/library-privacy", { libraryPrivacy: privacy });
};

/** Turns this account's contribution to community duration statistics on or off. */
/** PERF01: change the user name (same rules as registration; 409 username_taken). */
export const updateProfile = async (userName: string): Promise<void> => {
  await api.patch("/users/me/profile", { userName: userName.trim() });
};

/** PERF01: change the password; every session ends, so the app signs in again with the new one. */
export const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
  await api.post("/users/me/password", { currentPassword, newPassword });
};

export type NotificationPreferences = { invitations: boolean; friendRequests: boolean; matchActivity: boolean };
/** NOT01: changes only the kinds given. */
export const updateNotificationPreferences = async (change: Partial<NotificationPreferences>): Promise<void> => {
  await api.patch("/users/me/notifications", change);
};

export const updateDurationSharing = async (enabled: boolean): Promise<void> => {
  await api.patch("/users/me/duration-sharing", { enabled });
};
export type DeletionMember = { id: string; userName: string };
// Members are in succession order; defaultManagerId takes over when the person chooses nobody. isAuthor: the person
// created it (its name becomes a neutral title).
export type DeletionCampaign = { id: string; name: string; gameName: string | null; hasNotes: boolean; isAuthor: boolean; defaultManagerId: string; members: DeletionMember[] };
export type DeletionSummary = { scheduledSessions: number; runningSessions: number; campaignsWithMembers: DeletionCampaign[]; campaignsOnlyYours: number };

/** What deleting the account would affect: sessions organized and campaigns created with other active members. */
export const getDeletionSummary = async (): Promise<DeletionSummary> => (await api.get("/users/me/deletion-summary")).data;

/** Deletes the signed-in account; each campaign may get a new manager among its active members. */
export const deleteOwnAccount = async (password: string, campaignTransfers: { campaignId: string; newManagerId: string }[]): Promise<void> => {
  await api.delete("/users/me", { data: { password, campaignTransfers } });
};
