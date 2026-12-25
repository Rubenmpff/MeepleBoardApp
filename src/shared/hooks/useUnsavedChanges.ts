import { useRef, useState } from "react";
import { Alert } from "react-native";
import { useNavigation, useRouter } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useTranslation } from "react-i18next";
import { ROUTES } from "@/src/constants/routes";

// Leaving a form with changes asks once; «Descartar e sair» always leaves.
// - dirty: there is something to lose; busy: a save is in flight (leaving waits for it).
// - back: in a multi-step form, the iPhone back gesture, Android's back button and router.back() go to the previous
//   step instead of leaving; `cancel` (the explicit «Cancelar») still leaves, asking when there are changes.
// No state can stay stuck: every attempt asks again (a second event from the same gesture within a moment is ignored).
const SAME_ATTEMPT_MS = 700;

export function useUnsavedChanges(dirty: boolean, busy = false, fallback: string = ROUTES.HOME, back?: (() => void) | null) {
  const router = useRouter();
  const navigation = useNavigation();
  const { t } = useTranslation("navigation");
  const [saved, setSaved] = useState(false);
  const approved = useRef(false);
  const exiting = useRef(false);
  const askedAt = useRef(0);
  const preventing = !saved && (dirty || busy || !!back);

  function confirm(discard: () => void) {
    const now = Date.now();
    if (now - askedAt.current < SAME_ATTEMPT_MS) return;
    askedAt.current = now;
    if (busy) {
      Alert.alert(t("leave.busyTitle"), t("leave.busyMessage"));
      return;
    }
    Alert.alert(t("leave.title"), t("leave.message"), [
      { text: t("leave.stay"), style: "cancel" },
      { text: t("leave.discard"), style: "destructive", onPress: discard },
    ]);
  }
  function leaveWith(go: () => void) { approved.current = true; setSaved(true); go(); }

  usePreventRemove(preventing, ({ data }) => {
    if (approved.current) { navigation.dispatch(data.action); return; }
    const leaving = exiting.current;
    exiting.current = false;
    const backAction = data.action.type === "GO_BACK" || data.action.type === "POP";
    if (back && backAction && !leaving) { back(); return; }
    if (!dirty && !busy) { leaveWith(() => navigation.dispatch(data.action)); return; }
    confirm(() => leaveWith(() => navigation.dispatch(data.action)));
  });

  function cancel() {
    if (router.canGoBack()) { exiting.current = preventing; router.back(); }
    else if (!saved && (dirty || busy)) confirm(() => leaveWith(() => router.replace(fallback as never)));
    else router.replace(fallback as never);
  }
  return {
    cancel,
    discard: (action: () => void) => dirty || busy ? confirm(action) : action(),
    allowExit: () => { approved.current = true; setSaved(true); },
    markUnsaved: () => { approved.current = false; setSaved(false); },
  };
}
