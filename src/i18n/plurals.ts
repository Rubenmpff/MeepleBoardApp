/**
 * E8-04: the app's Portuguese is European Portuguese. Plain "pt" resolves to the Brazilian plural rule (0 → "one",
 * «0 amigo»); in pt-PT only exactly 1 is singular («0 amigos», «1 amigo», «1,5 horas»). The rule is given explicitly so
 * it does not depend on the JavaScript engine's Intl.PluralRules. Ordinals and other languages keep i18next's rules.
 */
type Rule = { select: (count: number) => string; resolvedOptions: () => { pluralCategories: string[] } };
type Resolver = { getRule: (code: string, options?: { ordinal?: boolean }) => Rule | undefined; ptPT?: boolean };

export const PT_PT_CARDINAL: Rule = {
  select: count => (count === 1 ? "one" : "other"),
  resolvedOptions: () => ({ pluralCategories: ["one", "other"] }),
};

export function applyPortuguesePlurals(i18n: { services?: { pluralResolver?: unknown } }): void {
  const resolver = i18n.services?.pluralResolver as Resolver | undefined;
  if (!resolver || resolver.ptPT) return;
  const getRule = resolver.getRule.bind(resolver);
  resolver.getRule = (code, options = {}) => (!options.ordinal && /^pt(?:[-_]|$)/i.test(code) ? PT_PT_CARDINAL : getRule(code, options));
  resolver.ptPT = true;
}
