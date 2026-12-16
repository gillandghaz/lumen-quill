/**
 * Scenery: the layered world behind (and in front of) every page, one per mode.
 *
 *   L0 ground (photo) · L1 far props · L2 near props · threads · APP · L4 light & dust · pins · frame · cursor · veil
 *
 * Framework-free on purpose: the app mounts it from a React component, and the design mockups load the very same file.
 * Nothing here reads or sends user data. Every effect is turned off for people who ask for reduced motion, and the
 * cursor companions only appear with a fine pointer (mouse / pen).
 */
import type { Mode } from "@/shared/limits";

const MARKUP = `
<svg class="sc-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <filter id="lq-rough" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter>
</defs></svg>
<div class="sc-layer sc-l0" data-depth="4"><div class="sc-ground"></div></div>
<div class="sc-layer sc-l1" data-depth="12">
  <img class="sc-prop sc-watch" src="/scenery/watch.webp" alt="">
  <img class="sc-prop sc-lamp sc-lamp-a" src="/scenery/lamp.webp" alt="">
  <img class="sc-prop sc-lamp sc-lamp-b" src="/scenery/lamp.webp" alt="">
  <img class="sc-prop sc-rose-far sc-rose-a" src="/scenery/rose.webp" alt="">
  <img class="sc-prop sc-rose-far sc-rose-b" src="/scenery/rose.webp" alt="">
</div>
<div class="sc-layer sc-l2" data-depth="24">
  <img class="sc-prop sc-quill" src="/scenery/quill.webp" alt="">
  <img class="sc-prop sc-ribbon" src="/scenery/ribbon.webp" alt="">
  <img class="sc-prop sc-rose-near" src="/scenery/rose.webp" alt="">
</div>
<svg class="sc-threads" aria-hidden="true"></svg>
<div class="sc-layer sc-l4" data-depth="36"><div class="sc-glow"></div></div>
<svg class="sc-pins" aria-hidden="true"></svg>
<div class="sc-front"><div class="sc-prop sc-wing sc-wing-l"></div><div class="sc-prop sc-wing sc-wing-r"></div><div class="sc-prop sc-valance"></div></div>
<div class="sc-frame"></div>
<img class="sc-corner-seal" src="/scenery/seal.webp" alt="">
<div class="sc-cursor"></div>
<div class="sc-veil"></div>`;

/** Elements that react to the cursor (hover effects, cursor companion, petals, threads). */
export const INTERACTIVE = "a, button, .btn, .tab, .note-card, .timeline-item, .note-row, .stat, .seg, .side-link, .menu-item, .mode-card, .input, .select, .board-card, .file-card, .gallery-frame, .stage-card";
/** Cards that the red thread connects in Evidence. */
const PINNED = ".panel, .note-card, .timeline-item, .stat";

const prefersReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = () => window.matchMedia("(pointer: fine)").matches;
const mode = (): Mode => (document.documentElement.dataset["mode"] as Mode) || "casebook";

/** Mounts the scenery into `host` and returns a cleanup function. */
export function mountScenery(host: HTMLElement): () => void {
  host.innerHTML = MARKUP;
  host.classList.add("scenery");
  const layers = [...host.querySelectorAll<HTMLElement>("[data-depth]")];
  const cursor = host.querySelector<HTMLElement>(".sc-cursor")!;
  const threads = host.querySelector<SVGSVGElement>(".sc-threads")!;
  const pins = host.querySelector<SVGSVGElement>(".sc-pins")!;
  const l4 = host.querySelector<HTMLElement>(".sc-l4")!;
  const off: (() => void)[] = [];
  const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
    window.addEventListener(t, f, o);
    off.push(() => window.removeEventListener(t, f, o));
  };

  // ---- dust / drifting petals in the front layer ------------------------------------------------
  for (let i = 0; i < 22; i++) {
    const d = document.createElement("span");
    d.className = "sc-mote";
    const s = (Math.random() * 3 + 1).toFixed(1);
    d.style.cssText = `width:${s}px;height:${s}px;left:${(Math.random() * 100).toFixed(1)}%;top:${(25 + Math.random() * 75).toFixed(1)}%;` +
      `--d:${(12 + Math.random() * 16).toFixed(1)}s;--dx:${(Math.random() * 140 - 70).toFixed(0)}px;--o:${(0.15 + Math.random() * 0.45).toFixed(2)};animation-delay:${(-Math.random() * 25).toFixed(1)}s`;
    l4.appendChild(d);
  }

  // ---- parallax --------------------------------------------------------------------------------
  let mx = 0, my = 0, px = -500, py = -500, frame = 0;
  const paint = () => {
    frame = 0;
    if (prefersReduced()) return;
    const sy = window.scrollY;
    for (const l of layers) {
      const d = Number(l.dataset["depth"]);
      l.style.transform = `translate3d(${(-mx * d).toFixed(1)}px, ${(-my * d - sy * d / 140).toFixed(1)}px, 0)`;
    }
    cursor.style.transform = `translate3d(${px}px, ${py}px, 0)`;
  };
  const request = () => { if (!frame) frame = requestAnimationFrame(paint); };

  on("pointermove", (e) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    px = e.clientX; py = e.clientY;
    mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5;
    host.classList.add("has-cursor");
    request();
  }, { passive: true });
  on("scroll", request, { passive: true });
  on("resize", () => { request(); threadsSoon(); });
  document.documentElement.addEventListener("mouseleave", () => host.classList.remove("has-cursor"));

  // ---- Rose: petals fall from what you point at -------------------------------------------------
  const petalled = new WeakMap<Element, number>();
  const petals = (el: Element) => {
    const now = performance.now();
    if ((petalled.get(el) ?? 0) > now - 900) return;
    petalled.set(el, now);
    const r = el.getBoundingClientRect();
    const n = Math.min(7, 3 + Math.round(r.width / 160));
    for (let i = 0; i < n; i++) {
      const p = document.createElement("span");
      p.className = "sc-petal";
      p.style.left = `${r.left + Math.random() * r.width}px`;
      p.style.top = `${r.top + Math.random() * 16 - 8}px`;
      p.style.setProperty("--x", `${(Math.random() * 90 - 45).toFixed(0)}px`);
      p.style.setProperty("--r", `${(Math.random() * 420 - 210).toFixed(0)}deg`);
      p.style.setProperty("--d", `${(1.6 + Math.random() * 1.1).toFixed(2)}s`);
      p.style.setProperty("--s", (0.7 + Math.random() * 0.6).toFixed(2));
      p.style.animationDelay = `${i * 70}ms`;
      host.appendChild(p);
      window.setTimeout(() => p.remove(), 3400);
    }
  };

  // ---- hover: cursor companion grows, petals, hot threads ---------------------------------------
  const over = (e: PointerEvent) => {
    const el = (e.target as Element | null)?.closest?.(INTERACTIVE);
    if (!el || el.contains(e.relatedTarget as Node | null)) return;
    cursor.classList.add("on");
    if (mode() === "rose" && !prefersReduced() && finePointer()) petals(el);
    if (mode() === "evidence") { hot = el.closest(PINNED) ?? null; threadsSoon(0); }
  };
  const out = (e: PointerEvent) => {
    const el = (e.target as Element | null)?.closest?.(INTERACTIVE);
    if (!el || el.contains(e.relatedTarget as Node | null)) return;
    cursor.classList.remove("on");
    if (hot) { hot = null; threadsSoon(0); }
  };
  document.addEventListener("pointerover", over);
  document.addEventListener("pointerout", out);
  off.push(() => { document.removeEventListener("pointerover", over); document.removeEventListener("pointerout", out); });

  // ---- Evidence: red thread between the cards ------------------------------------------------------
  // Drawn in PAGE coordinates on layers that scroll with the document, so pins and threads stay on their cards
  // while scrolling (nothing is recomputed on scroll). Redrawn only when the page changes, on resize and on hover.
  let hot: Element | null = null;
  let threadTimer = 0;
  const threadsSoon = (ms = 90) => { window.clearTimeout(threadTimer); threadTimer = window.setTimeout(() => requestAnimationFrame(drawThreads), ms); };
  for (const svg of [threads, pins]) { svg.style.position = "absolute"; svg.style.left = "0"; svg.style.top = "0"; svg.style.inset = "auto"; }
  function drawThreads() {
    // Collapse the layers first: measured with their old size they would keep the page as long as the last one.
    for (const svg of [threads, pins]) { svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.style.width = "0"; svg.style.height = "0"; }
    if (mode() !== "evidence") { if (threads.childElementCount) threads.replaceChildren(); if (pins.childElementCount) pins.replaceChildren(); return; }
    const doc = document.documentElement;
    const w = doc.scrollWidth, h = doc.scrollHeight;
    for (const svg of [threads, pins]) { svg.setAttribute("width", String(w)); svg.setAttribute("height", String(h)); svg.style.width = `${w}px`; svg.style.height = `${h}px`; }
    const sx = window.scrollX, sy = window.scrollY;
    const cards = [...document.querySelectorAll<HTMLElement>(`#main ${PINNED.split(", ").join(", #main ")}`)]
      .filter((el) => !el.closest(".modeview, .modal, .menu") && el.offsetParent !== null)
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 60)
      // the outer panel of a list is skipped when its own cards are pinned
      .filter(({ el }, _i, all) => !all.some((o) => o.el !== el && el.contains(o.el)))
      .slice(0, 40);
    const at = cards.map(({ el, r }) => ({ el, x: r.left + sx + r.width / 2, y: r.top + sy + 9 }));
    const lines: string[] = [];
    const heads: string[] = [];
    for (let i = 0; i < at.length; i++) {
      const a = at[i]!;
      const b2 = at[i + 1];
      const c = at[i + 2];
      const isHot = (p: typeof a) => hot !== null && p.el === hot;
      if (b2) lines.push(sag(a, b2, isHot(a) || isHot(b2)));
      if (c && i % 2 === 0) lines.push(sag(a, c, isHot(a) || isHot(c), true));
      heads.push(`<circle class="sc-pin${isHot(a) ? " hot" : ""}" cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="6.5"/>`);
    }
    threads.classList.toggle("dim", hot !== null);
    threads.innerHTML = lines.join("");
    pins.innerHTML = heads.join("");
  }
  // A thread hangs a little under its own weight.
  const sag = (a: { x: number; y: number }, b2: { x: number; y: number }, isHot: boolean, faint = false) => {
    const mx2 = (a.x + b2.x) / 2, my2 = (a.y + b2.y) / 2 + Math.min(40, Math.hypot(b2.x - a.x, b2.y - a.y) * 0.08);
    return `<path class="sc-thread${isHot ? " hot" : ""}${faint ? " faint" : ""}" d="M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${mx2.toFixed(1)} ${my2.toFixed(1)} ${b2.x.toFixed(1)} ${b2.y.toFixed(1)}"/>`;
  };
  // After a page change the threads wait until the fonts are in and every entrance animation has finished, then
  // appear in place (fade in). They are never drawn mid-animation, so a pin never jumps after it shows.
  let settleToken = 0;
  let settleTimer = 0;
  const settle = async () => {
    const token = ++settleToken;
    if (mode() !== "evidence") { drawThreads(); return; }
    threads.classList.add("settling"); pins.classList.add("settling");
    await document.fonts?.ready;
    for (let round = 0; round < 3; round++) {
      const moving = document.getAnimations().filter((a) => {
        const t = (a.effect as KeyframeEffect | null)?.target;
        return t instanceof Element && !host.contains(t) && a.playState !== "finished" && a.effect?.getTiming().iterations !== Infinity;
      });
      if (!moving.length) break;
      await Promise.allSettled(moving.map((a) => a.finished));
    }
    if (token !== settleToken) return;
    requestAnimationFrame(() => {
      if (token !== settleToken) return;
      drawThreads();
      threads.classList.remove("settling"); pins.classList.remove("settling");
    });
  };
  const settleSoon = () => { window.clearTimeout(settleTimer); settleTimer = window.setTimeout(() => void settle(), 60); };
  // Page changes (new tab, list loaded) redraw the threads; the scenery's own changes do not.
  const mo = new MutationObserver((records) => {
    if (records.every((r) => host.contains(r.target))) return;
    settleSoon();
  });
  mo.observe(document.body, { childList: true, subtree: true });
  const ro = new ResizeObserver(() => threadsSoon());
  ro.observe(document.body);
  off.push(() => { mo.disconnect(); ro.disconnect(); window.clearTimeout(threadTimer); window.clearTimeout(settleTimer); settleToken++; });
  const modeWatch = new MutationObserver(() => { request(); settleSoon(); });
  modeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
  off.push(() => modeWatch.disconnect());
  void settle();

  request();
  return () => {
    off.forEach((f) => f());
    if (frame) cancelAnimationFrame(frame);
    host.innerHTML = "";
  };
}

/* ================================================================================================
   Mode transitions: each mode arrives in its own way. `swap` changes data-mode at the hidden moment.
   ================================================================================================ */
const EASE = "cubic-bezier(.65,0,.35,1)";

function veil(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".scenery .sc-veil");
}

async function paperSheet(v: HTMLElement, swap: () => void) {
  v.innerHTML = `<div class="v-sheet"></div>`;
  const s = v.firstElementChild as HTMLElement;
  await s.animate([
    { transform: "translate3d(108vw, 6vh, 0) rotate(7deg)", boxShadow: "-30px 30px 60px rgba(0,0,0,.0)" },
    { transform: "translate3d(0, 0, 0) rotate(0deg)", boxShadow: "-30px 30px 60px rgba(0,0,0,.45)" },
  ], { duration: 620, easing: EASE, fill: "forwards" }).finished;
  swap();
  await s.animate([
    { transform: "translate3d(0, 0, 0) rotate(0deg)" },
    { transform: "translate3d(-112vw, -4vh, 0) rotate(-6deg)" },
  ], { duration: 680, easing: EASE, fill: "forwards" }).finished;
}

async function lampsDown(v: HTMLElement, swap: () => void) {
  v.innerHTML = `<div class="v-dark"></div><div class="v-warm"></div>`;
  const [dark, warm] = [...v.children] as HTMLElement[];
  await dark!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: "ease-in", fill: "forwards" }).finished;
  swap();
  warm!.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.25 }, { opacity: 0 }], { duration: 1100, easing: "ease-out", fill: "forwards" });
  await dark!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, delay: 120, easing: "ease-out", fill: "forwards" }).finished;
}

async function cameraFlash(v: HTMLElement, swap: () => void) {
  v.innerHTML = `<div class="v-flash"></div>`;
  const f = v.firstElementChild as HTMLElement;
  await f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out", fill: "forwards" }).finished;
  swap();
  await f.animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(8px)" }], { duration: 760, easing: "ease-in", fill: "forwards" }).finished;
}

/**
 * Velvet curtains. Each side is a row of folds (strips of the same velvet photo). Closing, the folds travel in
 * with a slight stagger; opening, they are gathered to the side: each fold narrows towards the outer edge while the
 * hem swings a little, so the cloth bunches like real drapery instead of sliding as one flat panel.
 */
async function curtains(v: HTMLElement, swap: () => void) {
  const FOLDS = 7;
  const side = (s: "l" | "r") =>
    `<div class="v-curtain ${s}">${Array.from({ length: FOLDS }, (_, i) => `<span class="v-fold" style="--i:${i};--n:${FOLDS}"></span>`).join("")}</div>`;
  v.innerHTML = side("l") + side("r") + `<div class="v-valance"></div>`;
  const [l, r, val] = [...v.children] as HTMLElement[];
  const folds = (el: HTMLElement) => [...el.children] as HTMLElement[];
  const close = (el: HTMLElement, dir: 1 | -1) => [
    el.animate([{ transform: `translateX(${dir * -102}%)` }, { transform: "translateX(0)" }], { duration: 900, easing: "cubic-bezier(.55,.05,.25,1)", fill: "forwards" }).finished,
    ...folds(el).map((f, i) =>
      f.animate(
        [{ transform: "scaleX(.35) skewY(0deg)" }, { transform: `scaleX(1) skewY(${dir * 0.6}deg)`, offset: 0.8 }, { transform: "scaleX(1) skewY(0deg)" }],
        { duration: 900, delay: (dir === 1 ? FOLDS - 1 - i : i) * 18, easing: "cubic-bezier(.45,.05,.3,1)", fill: "forwards" },
      ).finished),
  ];
  val!.animate([{ transform: "translateY(-100%)" }, { transform: "translateY(0)" }], { duration: 700, easing: EASE, fill: "forwards" });
  await Promise.all([...close(l!, 1), ...close(r!, -1)]);
  swap();
  await new Promise((ok) => setTimeout(ok, 260));
  const open = (el: HTMLElement, dir: 1 | -1) => [
    el.animate([{ transform: "translateX(0)" }, { transform: `translateX(${dir * -78}%)` }], { duration: 1250, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" }).finished,
    ...folds(el).map((f, i) => {
      const k = dir === 1 ? i : FOLDS - 1 - i; // folds near the middle travel furthest
      return f.animate(
        [{ transform: "scaleX(1) skewY(0deg)" }, { transform: `scaleX(.55) skewY(${dir * -1.4}deg)`, offset: 0.55 }, { transform: "scaleX(.22) skewY(0deg)" }],
        { duration: 1250, delay: k * 30, easing: "cubic-bezier(.5,0,.25,1)", fill: "forwards" },
      ).finished;
    }),
  ];
  const fade = v.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 1500, easing: "linear", fill: "forwards" }).finished;
  val!.animate([{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }], { duration: 900, delay: 500, easing: EASE, fill: "forwards" });
  await Promise.all([...open(l!, 1), ...open(r!, -1), fade]);
}

const TRANSITIONS: Record<Mode, (v: HTMLElement, swap: () => void) => Promise<void>> = {
  casebook: paperSheet,
  salon: lampsDown,
  evidence: cameraFlash,
  rose: curtains,
};

let running: Promise<void> | null = null;
/** Plays the arriving mode's transition and calls `swap` while the screen is covered. */
export async function playModeTransition(to: Mode, swap: () => void): Promise<void> {
  const v = veil();
  if (!v || prefersReduced() || running) { swap(); return; }
  v.classList.add("is-on");
  running = TRANSITIONS[to](v, swap).catch(() => swap());
  try { await running; } finally {
    running = null;
    v.classList.remove("is-on");
    v.style.opacity = "";
    v.getAnimations().forEach((a) => a.cancel());
    v.innerHTML = "";
  }
}
