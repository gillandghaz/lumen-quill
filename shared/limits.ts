/** Hard limits shared by client (early feedback) and server (enforcement). */
export const LIMITS = {
  titleChars: 120,
  /** One day's entry. Firestore documents max out at 1 MiB; stay far below. */
  entryBytes: 200_000,
  entriesPerNote: 1000,
  notesPerUser: 5000,
  /** One import session (checked in the browser): many files / a whole folder. */
  importMaxFiles: 1000,
  importMaxBytes: 50_000_000,
  /** One request of an import (Vercel caps a request at ~4.5 MB): notes are sent in chunks. */
  importChunkNotes: 50,
  importChunkBytes: 1_500_000,
  usernameMin: 3,
  usernameMax: 24,
  passwordMin: 12,
  passwordMax: 128,
} as const;

/** Display modes (themes): Casebook, Salon, Evidence and Rose. */
export const MODES = ["casebook", "salon", "evidence", "rose"] as const;
export type Mode = (typeof MODES)[number];
export const DEFAULT_MODE: Mode = "casebook";
export const isMode = (v: unknown): v is Mode => typeof v === "string" && (MODES as readonly string[]).includes(v);
/** Modes before v1.1 (Sonata, Palace) are still stored for some accounts and cookies: map them to their successors. */
const LEGACY_MODES: Record<string, Mode> = { palace: "casebook", sonata: "salon" };
export const toMode = (v: unknown): Mode => (isMode(v) ? v : typeof v === "string" && LEGACY_MODES[v] ? LEGACY_MODES[v] : DEFAULT_MODE);
export const MODE_COOKIE = "la_mode";

/** What "Write" does when the latest note was last written on an earlier day. */
export const NEXT_DAY = ["ask", "continue", "new"] as const;
export type NextDayBehavior = (typeof NEXT_DAY)[number];

/** Which Home tab opens first. */
/** Home tabs: Overview, Notes (every dated entry, newest first), Archive (the list of notes). */
export const HOME_TABS = ["overview", "notes", "archive"] as const;
export type HomeTab = (typeof HOME_TABS)[number];
export const isHomeTab = (v: unknown): v is HomeTab => typeof v === "string" && (HOME_TABS as readonly string[]).includes(v);

/** Admin retention choices (days) for statistics and audit data. */
export const RETENTION_DAYS = [1, 3, 7, 30] as const;
export type RetentionDays = (typeof RETENTION_DAYS)[number];

/** Archive rows are one line (title + facts), so a page holds 20. */
export const NOTES_PAGE_SIZE = 20;
export const TIMELINE_PAGE_SIZE = 20;
export const AVATAR_MAX_CHARS = 120_000;
