import { Game } from "../../catalog/types/Game";
import RegisterMatchForm from "./RegisterMatchForm";

type Props = { sessionId?: string; currentUser?: { id: string; userName: string }; initialGame?: Game | null; initialPlayers?: { id: string; userName: string }[]; onRegistered?: () => void };

// One registration in three steps (Partida › Resultado › Detalhes), the same from «Novo», a game page, a friend or a session.
export default function MatchRegistration(props: Props) {
  return <RegisterMatchForm {...props} />;
}
