// As mesmas regras do servidor (ASP.NET Identity, IdentityConfig.cs): pelo menos 8 caracteres, uma maiúscula,
// uma minúscula e um algarismo (só A-Z, a-z e 0-9, como o Identity) e um caráter que não seja nenhum desses.
// A palavra-passe é validada e enviada tal como foi escrita: nunca se retiram espaços.
export function isStrongPassword(password: string): boolean {
  return (
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}
