import type { MaterialCommunityIcons } from "@expo/vector-icons";

export type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * One icon per function (direction C): MaterialCommunityIcons line icons, 24 pt grid, outline by default; the filled
 * form only marks an «on» state (active tab, given rating, wished, chosen). The same function always uses the same
 * icon and different functions never share one. A game is a box, never a die; a die means a match.
 * Sizes: 16 inline with text, 20 in rows and buttons, 22–24 in bars. Colour comes from the theme tokens.
 */
export const icons = {
  // Places
  home: "home-variant-outline", homeOn: "home-variant",
  games: "package-variant-closed",
  play: "calendar-star",
  profile: "account-circle-outline", profileOn: "account-circle",
  // Things
  game: "package-variant-closed",
  expansion: "layers-outline",
  library: "bookshelf",
  wishlist: "heart-outline", wishlistOn: "heart",
  match: "dice-multiple-outline",
  matchFinished: "flag-checkered",
  session: "calendar-star",
  campaign: "hexagon-outline",
  journal: "notebook-outline",
  note: "comment-text-outline",
  players: "account-multiple-outline",
  person: "account-outline",
  friendRequests: "account-plus-outline",
  duration: "timer-outline",
  time: "clock-outline",
  date: "calendar-outline",
  deadline: "timer-sand",
  location: "map-marker-outline",
  // Results and modes
  wins: "trophy-outline",
  winner: "crown",
  losses: "close-thick",
  draws: "scale-balance",
  solo: "account-outline",
  competitive: "sword-cross",
  cooperative: "handshake-outline",
  rating: "star-outline", ratingOn: "star",
  rankings: "podium",
  statistics: "chart-bar",
  // Actions
  add: "plus",
  search: "magnify",
  filters: "tune-variant",
  sort: "sort-variant",
  share: "share-variant-outline",
  edit: "pencil-outline",
  delete: "delete-outline",
  more: "dots-horizontal",
  close: "close",
  clear: "close-circle",
  back: "chevron-left",
  next: "chevron-right",
  jump: "arrow-down",
  expand: "chevron-down", collapse: "chevron-up",
  external: "open-in-new",
  retry: "refresh",
  report: "flag-outline",
  block: "account-cancel-outline",
  settings: "cog-outline",
  addPhoto: "camera-plus-outline",
  // States
  info: "information-outline",
  warning: "alert-circle-outline",
  done: "check",
  private: "lock-outline",
  public: "earth",
  notPublic: "earth-off",
  offline: "cloud-off-outline",
  privacy: "shield-check-outline",
  show: "eye-outline", hide: "eye-off-outline",
  grid: "view-grid-outline", list: "view-list-outline",
  notifications: "bell-outline",
} as const satisfies Record<string, Icon>;

/** Icons replaced by the ones above; tests keep them out of the app (decorations excepted). */
export const retiredIcons: readonly Icon[] = [
  "dice-5", "dice-5-outline", "controller-classic-outline", "gamepad-variant-outline", "cards-outline", "chess-pawn",
  "trophy", "information", "trash-can-outline", "dots-vertical", "arrow-left", "account-group", "account-group-outline",
  "account-multiple", "calendar-today", "calendar-month-outline", "calendar-clock", "chart-box-outline", "view-list", "handshake",
];
