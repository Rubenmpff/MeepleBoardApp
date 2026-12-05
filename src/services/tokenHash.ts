// SHA-256 em base64, igual ao hash com que a API guarda os refresh tokens.
// Serve só para pedir a revogação depois de terminar sessão sem Internet: o hash não renova sessões.
import * as Crypto from "expo-crypto";

export function refreshTokenHash(refreshToken: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    refreshToken,
    { encoding: Crypto.CryptoEncoding.BASE64 }
  );
}
