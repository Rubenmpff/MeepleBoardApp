// Token de push deste dispositivo, guardado depois de o enviar ao backend.
// Sem dependências nativas, para o terminar sessão o poder enviar sem carregar o expo-notifications.
let registeredPushToken: string | null = null;

export const pushTokenState = {
  set: (token: string | null) => {
    registeredPushToken = token;
  },
  get: (): string | null => registeredPushToken,
};
