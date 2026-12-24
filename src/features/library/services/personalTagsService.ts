import api from "@/src/services/api";
import { PersonalTag } from "../types/PersonalTag";

// 7.4: only the signed-in person's own tags; the API never returns them to anyone else.
export default {
  async list(): Promise<PersonalTag[]> { const r = await api.get("/users/me/tags"); return Array.isArray(r.data) ? r.data : []; },
  async create(name: string): Promise<PersonalTag> { return (await api.post("/users/me/tags", { name })).data; },
  async rename(id: string, name: string): Promise<PersonalTag> { return (await api.patch(`/users/me/tags/${id}`, { name })).data; },
  async remove(id: string): Promise<void> { await api.delete(`/users/me/tags/${id}`); },
  async setGameTags(gameId: string, tagIds: string[]): Promise<string[]> { return (await api.put(`/users/me/games/${gameId}/tags`, { tagIds })).data?.tagIds ?? tagIds; },
};
