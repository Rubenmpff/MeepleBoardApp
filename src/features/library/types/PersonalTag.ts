/** 7.4: a private label of the person's own collection, with the games that have it. Never the diary tags of a match. */
export interface PersonalTag {
  id: string;
  name: string;
  gameIds: string[];
}
export const PERSONAL_TAG_LIMITS = { perPerson: 30, length: 30, perGame: 10 } as const;
