export type CardOutcome = 'Win' | 'Loss' | 'Draw' | 'Undefined';
export type ShareCardData = {
  gameName: string; matchDate: string; gameMode: 'SOLO' | 'COOPERATIVE' | 'COMPETITIVE' | null;
  outcome: CardOutcome; ownScore: number | null; durationInMinutes: number | null;
  durationMethod: 'Measured' | 'Estimated' | 'Unknown' | null; ordinal: number | null;
  /** Names of the expansions used, in name order (absent from older APIs). */
  expansions?: string[];
  /**
   * From the match detail, never from the card endpoint (D6, same contract): «Legacy» = registered before explicit
   * results, so the card shows no result instead of «não definido»; sharedVictory = more than one winner.
   */
  resultSource?: 'Legacy' | 'Explicit';
  sharedVictory?: boolean;
};

/** A result the card may show: only an explicit one (an older match keeps its result to the detail page). */
export const hasCardResult = (data: ShareCardData) => data.resultSource !== 'Legacy';
export type CardOptions = { result: boolean; score: boolean; date: boolean; duration: boolean; ordinal: boolean; expansions: boolean };
export const DEFAULT_CARD_OPTIONS: CardOptions = { result: true, score: false, date: true, duration: true, ordinal: false, expansions: true };
export const CARD_WIDTH = 432, CARD_HEIGHT = 768;
export type CardDisplay = { title: string; expansions: string | null; result: string | null; score: string | null; date: string | null; duration: string | null; ordinal: string | null };
export type PhotoCrop = { zoom: number; x: number; y: number };
export type CardPhoto = { uri: string; width: number; height: number };
export const INITIAL_CROP: PhotoCrop = { zoom: 1, x: 0, y: 0 };

/** The export component receives display values only, never a match, diary, identity or catalogue image. */
export function cardDisplay(data: ShareCardData, options: CardOptions, t: (key: string, values?: any) => string, language: string): CardDisplay {
  const outcome = ['Win', 'Loss', 'Draw'].includes(data.outcome) ? data.outcome : 'Undefined';
  const prefix = data.gameMode === 'COOPERATIVE' ? 'team' : data.gameMode === 'SOLO' ? 'solo' : '';
  const knownDuration = data.durationMethod !== 'Unknown' && data.durationInMinutes != null && data.durationInMinutes > 0;
  const minutes = new Intl.NumberFormat(language).format(data.durationInMinutes ?? 0);
  return {
    title: data.gameName,
    expansions: options.expansions && data.expansions?.length ? t('shareCard.withExpansions', { names: data.expansions.join(', ') }) : null,
    result: options.result && hasCardResult(data) ? t(data.sharedVictory && outcome === 'Win' && !prefix ? 'shareCard.results.sharedWin' : `shareCard.results.${prefix}${outcome}`) : null,
    score: options.score && data.ownScore != null ? t('shareCard.points', { value: new Intl.NumberFormat(language).format(data.ownScore) }) : null,
    date: options.date ? new Intl.DateTimeFormat(language === 'pt' ? 'pt-PT' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(data.matchDate)) : null,
    duration: options.duration && knownDuration ? t(`shareCard.${data.durationMethod === 'Estimated' ? 'estimated' : data.durationMethod === 'Measured' ? 'measured' : 'notStated'}`, { minutes }) : null,
    ordinal: options.ordinal && data.ordinal != null ? t('shareCard.ordinalValue', { number: data.ordinal }) : null,
  };
}

export function photoFrame(photo: CardPhoto, crop: PhotoCrop) {
  const zoom = Math.min(3, Math.max(1, crop.zoom));
  const scale = Math.max(CARD_WIDTH / photo.width, CARD_HEIGHT / photo.height) * zoom;
  const width = photo.width * scale, height = photo.height * scale;
  return { width, height, left: (CARD_WIDTH - width) / 2 + Math.max(-1, Math.min(1, crop.x)) * (width - CARD_WIDTH) / 2,
    top: (CARD_HEIGHT - height) / 2 + Math.max(-1, Math.min(1, crop.y)) * (height - CARD_HEIGHT) / 2 };
}
