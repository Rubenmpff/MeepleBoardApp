import api from "@/src/services/api";
import { GameSession } from "../types/GameSession";
import { MatchDto, MatchFormData } from "../../matches/types/MatchForm";
import { mapMatchFormToRequest } from "../../matches/utils/mapMatchFormToRequest";

const BASE_URL = "/session";

export type CreateSessionPayload = {
  name: string;
  location?: string;
  scheduledStartDate?: string;
  responseDeadline?: string; // ✅ NOVO — data limite de resposta
  playerIds?: string[];
  /** Jogo previsto (opcional). */
  plannedGameId?: string | null;
};

/**
 * SESS-COMPAT01: the API lists whoever left or was removed apart (`formerPlayers`), so an app that predates those
 * statuses never meets them. This app keeps them in `players`, where its screens say «Saiu» or «Removido».
 */
export function withFormerPlayers(session: GameSession): GameSession {
  if (!session) return session;
  const former = (session.formerPlayers ?? []).filter(f => !(session.players ?? []).some(p => p.userId === f.userId));
  return { ...session, players: [...(session.players ?? []), ...former] };
}

function assertId(id: string, label: string) {
  if (!id || typeof id !== "string") {
    throw new Error(`${label} inválido.`);
  }
}

const sessionService = {
  /** Lista as minhas sessões (organizer + convidado), sem canceladas */
  async getMine(): Promise<GameSession[]> {
    const res = await api.get<GameSession[]>(`${BASE_URL}/mine`);
    return (res.data ?? []).map(withFormerPlayers);
  },

  /** Debug/admin: lista todas as sessões */
  async getAll(): Promise<GameSession[]> {
    const res = await api.get<GameSession[]>(BASE_URL);
    return (res.data ?? []).map(withFormerPlayers);
  },

  /** Detalhe de uma sessão */
  async getById(id: string): Promise<GameSession> {
    assertId(id, "sessionId");
    const res = await api.get<GameSession>(`${BASE_URL}/${id}`);
    return withFormerPlayers(res.data);
  },

  /** Cria sessão + convites iniciais (Pending) */
  async create(payload: CreateSessionPayload): Promise<GameSession> {
    if (!payload?.name || payload.name.trim().length < 3) {
      throw new Error("O nome da sessão deve ter pelo menos 3 caracteres.");
    }

    const body: CreateSessionPayload = {
      name: payload.name.trim(),
      location: payload.location?.trim() || undefined,
      scheduledStartDate: payload.scheduledStartDate,
      responseDeadline: payload.responseDeadline,
      playerIds: payload.playerIds ?? [],
      plannedGameId: payload.plannedGameId || undefined,
    };

    const res = await api.post<GameSession>(BASE_URL, body);
    return withFormerPlayers(res.data);
  },

  /** Fecha sessão com sucesso (só organizer) */
  async close(id: string): Promise<void> {
    assertId(id, "sessionId");
    await api.post(`${BASE_URL}/${id}/close`, null);
  },

  /** Organizer escolhe outra hora de fim (até 48 h após o início real). */
  async setCloseTime(id: string, closesAt: Date): Promise<GameSession> {
    assertId(id, "sessionId");
    const res = await api.put<GameSession>(`${BASE_URL}/${id}/close-time`, { closesAt: closesAt.toISOString() });
    return withFormerPlayers(res.data);
  },

  /** Organizer define, altera ou retira (null) o jogo previsto; partidas, prazo e horas não mudam. */
  async setPlannedGame(id: string, gameId: string | null): Promise<GameSession> {
    assertId(id, "sessionId");
    const res = await api.put<GameSession>(`${BASE_URL}/${id}/planned-game`, { gameId });
    return withFormerPlayers(res.data);
  },

  /** ✅ NOVO — Cancela sessão (só organizer, só Upcoming) */
  async cancel(id: string): Promise<void> {
    assertId(id, "sessionId");
    await api.post(`${BASE_URL}/${id}/cancel`, null);
  },

  /** Convida jogador (entra Pending) */
  async addPlayer(sessionId: string, userId: string): Promise<void> {
    assertId(sessionId, "sessionId");
    assertId(userId, "userId");
    await api.post(`${BASE_URL}/${sessionId}/players`, { userId });
  },

  /** Responder convite (aceitar/recusar) */
  async respondInvite(sessionId: string, accept: boolean): Promise<void> {
    assertId(sessionId, "sessionId");
    await api.post(`${BASE_URL}/${sessionId}/invites/respond`, { accept });
  },

  /**
   * @deprecated Usar matchService.registerMatch() com gameSessionId no payload.
   */
  async addMatch(sessionId: string, match: MatchFormData): Promise<MatchDto> {
    assertId(sessionId, "sessionId");
    const payload = mapMatchFormToRequest({ ...match, sessionId });
    const res = await api.post<MatchDto>("/matches", payload);
    return res.data;
  },

  /** Whoever organises removes an invitation or a participant while the session is open. Matches already registered stay. */
  async removePlayer(sessionId: string, userId: string): Promise<void> {
    assertId(sessionId, "sessionId");
    assertId(userId, "userId");
    await api.delete(`${BASE_URL}/${sessionId}/players/${userId}`);
  },

  /** A participant leaves an open session; the last guest leaving a running session ends it. */
  async leave(sessionId: string): Promise<void> {
    assertId(sessionId, "sessionId");
    await api.post(`${BASE_URL}/${sessionId}/leave`, null);
  },
};

export default sessionService;
export { sessionService };