import { useState } from "react";
import { Game } from "../../catalog/types/Game";
import { MatchDraft } from "../utils/matchDraft";
import QuickRegister from "./QuickRegister";
import RegisterMatchForm from "./RegisterMatchForm";

type Props = { sessionId?: string; currentUser?: { id: string; userName: string }; initialGame?: Game | null; initialPlayers?: { id: string; userName: string }[]; onRegistered?: () => void };

// Registering a match starts quick; «Pontos, duração e avaliação» (or another mode) continues in the full registration
// with the same draft, on the same screen.
export default function MatchRegistration(props: Props) {
  const [draft, setDraft] = useState<MatchDraft | null>(null);
  if (draft) return <RegisterMatchForm {...props} initialDraft={draft} />;
  return <QuickRegister {...props} onExpand={setDraft} />;
}
