/**
 * Background music, one piece per mode. Off by default; the choice (on/off, volume) is kept on this device only.
 * Changing mode cross-fades to the new mode's piece. Files are public-domain / CC0 recordings (see docs/Credits.md)
 * and are only downloaded once music is switched on.
 */
import type { Mode } from "@/shared/limits";

export const TRACKS: Record<Mode, { src: string; title: string }> = {
  casebook: { src: "/music/casebook.mp3", title: "Schumann · Träumerei" },
  salon: { src: "/music/salon.mp3", title: "Chopin · Waltz Op. 69 No. 1" },
  evidence: { src: "/music/evidence.mp3", title: "Rachmaninoff · Prelude in C-sharp minor" },
  rose: { src: "/music/rose.mp3", title: "Debussy · Clair de lune" },
};

const KEY = "lq:music";
export interface MusicState { on: boolean; volume: number }
type Listener = (s: MusicState) => void;

const FADE_MS = 1600;
let state: MusicState = { on: false, volume: 0.45 };
let loaded = false;
const listeners = new Set<Listener>();
const players = new Map<Mode, HTMLAudioElement>();
let current: Mode | null = null;
let waitingForGesture = false;

/*
 * Never restart from the beginning: each piece remembers where it was (per mode, for this browser tab), so moving
 * to another page, reloading, signing in, or coming back to a mode carries on from the same moment. Within the app
 * pages change without a reload and the music simply keeps playing; this covers full page loads too.
 */
const POS_KEY = "lq:music-pos";
type Pos = Record<string, { t: number; at: number; playing: boolean }>;
function readPos(): Pos {
  try { return (JSON.parse(window.sessionStorage.getItem(POS_KEY) ?? "{}") as Pos) || {}; } catch { return {}; }
}
function savePos(): void {
  if (typeof window === "undefined" || !players.size) return;
  const pos = readPos();
  players.forEach((a, m) => { if (a.readyState > 0) pos[m] = { t: a.currentTime, at: Date.now(), playing: !a.paused && state.on && current === m }; });
  try { window.sessionStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch { /* storage full or blocked */ }
}
/** Where a piece should pick up: its saved time, plus the time that passed if it was playing when the page left. */
function resumeAt(m: Mode, duration: number): number | null {
  const p = readPos()[m];
  if (!p || !Number.isFinite(duration) || duration <= 0) return null;
  const t = p.playing ? p.t + (Date.now() - p.at) / 1000 : p.t;
  return t % duration;
}
let saver = 0;
function keepSaving(): void {
  if (saver || typeof window === "undefined") return;
  saver = window.setInterval(savePos, 500);
  window.addEventListener("pagehide", savePos);
  document.addEventListener("visibilitychange", savePos);
}

function load(): void {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<MusicState> | null;
    if (raw && typeof raw.on === "boolean") state.on = raw.on;
    if (raw && typeof raw.volume === "number" && raw.volume >= 0 && raw.volume <= 1) state.volume = raw.volume;
  } catch { /* unreadable storage: keep the defaults */ }
}
function save(): void {
  try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode etc. */ }
  listeners.forEach((l) => l({ ...state }));
}
const modeNow = (): Mode => (document.documentElement.dataset["mode"] as Mode) || "casebook";

function player(m: Mode): HTMLAudioElement {
  let a = players.get(m);
  if (!a) {
    a = new Audio();
    a.src = TRACKS[m].src;
    a.loop = true;
    a.preload = "auto";
    a.volume = 0;
    const seek = () => { const t = resumeAt(m, a!.duration); if (t !== null) a!.currentTime = t; };
    if (a.readyState > 0) seek(); else a.addEventListener("loadedmetadata", seek, { once: true });
    players.set(m, a);
    keepSaving();
  }
  return a;
}

/** Ramps an element's volume; resolves when done. */
function ramp(a: HTMLAudioElement, to: number, ms = FADE_MS): Promise<void> {
  return new Promise((done) => {
    const from = a.volume;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const eased = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      a.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
      if (k < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
}

async function start(m: Mode): Promise<void> {
  const a = player(m);
  try {
    const p = readPos()[m];
    const resuming = !!p && p.playing && Date.now() - p.at < 20_000; // carrying on from the previous page
    await a.play();
    waitingForGesture = false;
    void ramp(a, state.volume, resuming ? 350 : FADE_MS);
  } catch {
    // Autoplay was refused (no gesture yet on this page): start on the next click or key press.
    if (waitingForGesture) return;
    waitingForGesture = true;
    const resume = () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      waitingForGesture = false;
      if (state.on) void start(current ?? modeNow());
    };
    window.addEventListener("pointerdown", resume, { once: true });
    window.addEventListener("keydown", resume, { once: true });
  }
}
async function stop(m: Mode): Promise<void> {
  const a = players.get(m);
  if (!a) return;
  await ramp(a, 0);
  if (current !== m || !state.on) a.pause();
}

export const music = {
  get(): MusicState { load(); return { ...state }; },
  subscribe(l: Listener): () => void { listeners.add(l); return () => { listeners.delete(l); }; },
  /** Called once on page load and on every mode change. */
  follow(m: Mode): void {
    load();
    const prev = current;
    current = m;
    if (!state.on || prev === m) return;
    if (prev) void stop(prev);
    void start(m);
  },
  setOn(on: boolean): void {
    load();
    state = { ...state, on };
    save();
    const m = current ?? modeNow();
    current = m;
    if (on) void start(m);
    else players.forEach((_a, k) => void stop(k));
  },
  toggle(): void { music.setOn(!music.get().on); },
  setVolume(volume: number): void {
    load();
    state = { ...state, volume: Math.max(0, Math.min(1, volume)) };
    save();
    const a = current ? players.get(current) : undefined;
    if (a && state.on) a.volume = state.volume;
  },
};
