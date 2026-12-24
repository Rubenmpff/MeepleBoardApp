// Everything the app keeps in memory for the signed-in account, dropped when the account signs out
// (sign-out, password change, legal gate, account deletion), so the next account starts clean.
import { store } from "@/src/store/store";
import { logout } from "@/src/features/auth/store/authSlice";
import { forgetAccountMemory } from "@/src/shared/hooks/useAccountMemory";
import { forgetFriendsCache } from "@/src/features/friends/hooks/useFriends";

export function forgetSessionMemory() {
  forgetAccountMemory();
  forgetFriendsCache();
  store.dispatch(logout());
}
