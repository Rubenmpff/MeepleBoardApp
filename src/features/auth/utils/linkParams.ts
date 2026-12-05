// Parâmetros das ligações dos emails (confirmar email, nova palavra-passe).
// A API codifica cada valor uma vez (Uri.EscapeDataString: «+» vira %2B, espaço %20), por isso cada valor é
// descodificado exatamente uma vez e «+» nunca passa a espaço (um email como ana+jogos@… fica intacto).
export function parseLinkParams(url: string): Record<string, string> {
  const query = url.split("#")[0].split("?")[1] ?? "";
  const params: Record<string, string> = {};

  for (const part of query.split("&")) {
    if (!part) continue;
    const separator = part.indexOf("=");
    const key = separator < 0 ? part : part.slice(0, separator);
    const value = separator < 0 ? "" : part.slice(separator + 1);
    try {
      params[decodeURIComponent(key)] = decodeURIComponent(value);
    } catch {
      // Valor mal codificado: fica de fora e o ecrã mostra a ligação como inválida.
    }
  }

  return params;
}
