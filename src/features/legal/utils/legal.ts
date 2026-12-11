import type { LegalDocument } from "../services/legalService";

/** C12/D8: the ids of the current versions that must be accepted (privacy is informative). */
export const requiredIds = (documents: LegalDocument[]) => documents.filter(d => d.requiresAcceptance).map(d => d.id);
