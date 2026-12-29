/** The words that are chess's own. Everything else in i18n/ is shared by every game. */
export const GAME_ID = "chess";
/** First part of every localStorage key, so games never read each other's records. */
export const STORAGE_PREFIX = "covua";
/** The same for the player's standing choices, which chess has always kept under another name. */
export const SETTINGS_PREFIX = "kg";
/** Completes the teacher's English lines: "Welcome to the ...!" */
export const SCHOOL_NAME_EN = "chess school";
export const SCHOOL_TITLE_EN = "Chess School";

/** Lines that replace the shared dictionary's. Chess wrote the dictionary, so it has none. */
export const GAME_TEXT: Record<"vi" | "en", Record<string, string>> = { vi: {}, en: {} };
