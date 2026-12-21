/**
 * The one view each mode has to itself (a Home tab that only appears in that mode):
 *   Casebook → Case files   a drawer of folders in 3D; pick one and it is drawn out and opened
 *   Salon    → Gallery      notes hung as framed pictures; the camera walks up to the one you choose
 *   Evidence → Case board   notes pinned to a board and tied with red thread; the camera zooms into a card in 3D
 *   Rose     → Stage        notes on a turning ring; the chosen one takes the spotlight
 *
 * Framework-free (shared with the design mockups). Cards are real links, so keyboard, middle-click and
 * "open in new tab" keep working; a plain click plays the animation first, then calls `open`.
 */
import type { Mode } from "@/shared/limits";

export interface ViewNote {
  id: string;
  title: string;
  firstDay: string | null;
  lastDay: string | null;
  entryCount: number;
  words: number;
  preview: string;
}

export const VIEW_LABEL: Record<Mode, string> = { casebook: "Case files", salon: "Gallery", evidence: "Case board", rose: "Stage" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (d: string | null) => {
  if (!d) return "unwritten";
  const [y, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[(m ?? 1) - 1]} ${y}`;
};
/** Small deterministic hash, so a note keeps its place and tilt between visits. */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967295; };
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const plainClick = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

type Render = (host: HTMLElement, notes: ViewNote[], open: (id: string) => void) => () => void;

/**
 * The chosen card leaves its frame: a copy of it is lifted onto a layer above the whole page (so no box clips it),
 * swings towards the viewer in 3D, settles in the middle of the screen, then rushes forward and dissolves into the
 * note page. The layer stays up while the note loads and fades away once the next page is in place.
 */
async function flyOut(el: HTMLElement, open: () => void, tilt: { x: number; y: number } = { x: 10, y: -14 }): Promise<void> {
  const r = el.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "mv-fly-layer";
  const clone = el.cloneNode(true) as HTMLElement;
  clone.removeAttribute("href");
  clone.removeAttribute("style");
  clone.classList.add("mv-flying");
  clone.classList.remove("is-chosen");
  // inset first: it is a shorthand and would otherwise wipe out left/top
  clone.style.inset = "auto";
  Object.assign(clone.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0", transform: "none", rotate: "none", translate: "none", transformOrigin: "50% 50%" });
  for (const v of ["--h", "--tilt", "--i", "--tab"]) { const val = el.style.getPropertyValue(v); if (val) clone.style.setProperty(v, val); }
  layer.appendChild(clone);
  document.body.appendChild(layer);
  el.style.visibility = "hidden";
  const vw = window.innerWidth, vh = window.innerHeight;
  // always comes closer (never shrinks), and stays within the screen
  const s = Math.max(1.12, Math.min((vw * 0.56) / r.width, (vh * 0.74) / r.height, (vw * 0.92) / r.width));
  const dx = vw / 2 - (r.left + r.width / 2), dy = vh / 2 - (r.top + r.height / 2);
  const ease = "cubic-bezier(.5,0,.15,1)";
  layer.animate([{ backgroundColor: "rgba(4,4,8,0)" }, { backgroundColor: "rgba(4,4,8,.62)" }], { duration: 900, easing: "ease-out", fill: "forwards" });
  await clone.animate([
    { transform: "translate3d(0,0,0) rotateX(0deg) rotateY(0deg) scale(1)", filter: "drop-shadow(0 6px 10px rgba(0,0,0,.35))" },
    { transform: `translate3d(${dx * 0.45}px, ${dy * 0.45 - 30}px, 120px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(${1 + (s - 1) * 0.4})`, filter: "drop-shadow(0 40px 50px rgba(0,0,0,.55))", offset: 0.45 },
    { transform: `translate3d(${dx}px, ${dy}px, 0) rotateX(0deg) rotateY(0deg) scale(${s})`, filter: "drop-shadow(0 50px 70px rgba(0,0,0,.6))" },
  ], { duration: 1000, easing: ease, fill: "forwards" }).finished;
  await new Promise((ok) => setTimeout(ok, 140));
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#121626";
  await Promise.all([
    clone.animate([
      { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s})`, opacity: 1 },
      { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s * 2.6})`, opacity: 0 },
    ], { duration: 520, easing: "cubic-bezier(.7,0,.9,.5)", fill: "forwards" }).finished,
    layer.animate([{ backgroundColor: "rgba(4,4,8,.62)" }, { backgroundColor: bg }], { duration: 520, easing: "ease-in", fill: "forwards" }).finished,
  ]);
  open();
  // the next page renders under the layer; then the layer clears
  window.setTimeout(() => {
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: "ease-out", fill: "forwards" }).finished.then(() => layer.remove(), () => layer.remove());
  }, 380);
}

/* ---------------------------------------------------------------------------------------------- */
/* Evidence · Case board                                                                           */
/* ---------------------------------------------------------------------------------------------- */
const caseBoard: Render = (host, notes, open) => {
  // as many columns as fit (each card ~230px wide plus room), never more than the notes need
  const width = host.getBoundingClientRect().width || 960;
  const cols = Math.max(1, Math.min(5, Math.floor((width - 120) / 260), Math.ceil(Math.sqrt(notes.length * 1.4))));
  const rows = Math.ceil(notes.length / cols);
  host.innerHTML = `
    <div class="mv-board-wrap">
      <div class="mv-board" style="--rows:${rows};--cols:${cols}">
        <svg class="mv-board-threads" aria-hidden="true"></svg>
        ${notes.map((n, i) => {
          const r = hash(n.id);
          const col = i % cols, row = Math.floor(i / cols);
          // centres spread over the board minus a margin on each side, so a growing card never meets the edge
          const frac = (col + 0.5) / cols + (r - 0.5) * (0.22 / cols);
          const y = row * (cols === 1 ? 330 : 300) + 40 + (hash(n.id + "y") - 0.5) * 60;
          const tilt = ((r - 0.5) * 7).toFixed(1);
          const kind = r < 0.33 ? "photo" : r < 0.66 ? "lined" : "slip";
          return `<a class="board-card is-${kind}" href="/notes/${encodeURIComponent(n.id)}" data-id="${esc(n.id)}" data-i="${i}"
              style="left:calc(60px + (100% - 120px) * ${frac.toFixed(4)});top:${y.toFixed(0)}px;--tilt:${tilt}deg">
              <span class="bc-pin" aria-hidden="true"></span>
              <span class="bc-date">${esc(short(n.lastDay))}</span>
              <strong class="bc-title">${esc(n.title)}</strong>
              ${n.preview ? `<span class="bc-text">${esc(n.preview)}</span>` : ""}
              <span class="bc-meta">${n.entryCount} ${n.entryCount === 1 ? "day" : "days"} · ${n.words} words</span>
            </a>`;
        }).join("")}
      </div>
    </div>
    <p class="mv-note">Threads join notes written one after another, and notes that share a word in their titles.</p>`;
  const board = host.querySelector<HTMLElement>(".mv-board")!;
  const svg = host.querySelector<SVGSVGElement>(".mv-board-threads")!;
  const cards = [...host.querySelectorAll<HTMLElement>(".board-card")];
  board.style.height = `${rows * (cols === 1 ? 330 : 300) + 120}px`;

  // links: chronological chain + shared title words
  const words = notes.map((n) => new Set(n.title.toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter((w) => w.length >= 4)));
  const order = notes.map((n, i) => ({ i, d: n.lastDay ?? "" })).sort((a, b) => a.d.localeCompare(b.d)).map((o) => o.i);
  const links: [number, number, "time" | "word"][] = [];
  for (let k = 1; k < order.length; k++) links.push([order[k - 1]!, order[k]!, "time"]);
  for (let a = 0; a < notes.length; a++) for (let b = a + 1; b < notes.length; b++)
    if ([...words[a]!].some((w) => words[b]!.has(w)) && !links.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) links.push([a, b, "word"]);

  const draw = () => {
    const br = board.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${br.width} ${br.height}`);
    const pin = cards.map((c) => { const r = c.querySelector(".bc-pin")!.getBoundingClientRect(); return { x: r.left + r.width / 2 - br.left, y: r.top + r.height / 2 - br.top }; });
    svg.innerHTML = links.map(([a, b, kind]) => {
      const p = pin[a]!, q = pin[b]!;
      const sag = Math.min(60, Math.hypot(q.x - p.x, q.y - p.y) * 0.1);
      return `<path class="mv-thread is-${kind}" data-a="${a}" data-b="${b}" d="M${p.x.toFixed(1)} ${p.y.toFixed(1)} Q${((p.x + q.x) / 2).toFixed(1)} ${((p.y + q.y) / 2 + sag).toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}"/>`;
    }).join("");
  };
  const ro = new ResizeObserver(draw);
  ro.observe(board);
  requestAnimationFrame(draw);

  const light = (i: number | null) => {
    svg.classList.toggle("is-focus", i !== null);
    svg.querySelectorAll<SVGPathElement>(".mv-thread").forEach((p) => p.classList.toggle("hot", i !== null && (p.dataset["a"] === String(i) || p.dataset["b"] === String(i))));
  };
  cards.forEach((c) => {
    c.addEventListener("pointerenter", () => light(Number(c.dataset["i"])));
    c.addEventListener("pointerleave", () => light(null));
    c.addEventListener("focus", () => light(Number(c.dataset["i"])));
    c.addEventListener("blur", () => light(null));
    c.addEventListener("click", async (e) => {
      if (!plainClick(e)) return;
      e.preventDefault();
      if (host.classList.contains("is-zooming")) return;
      if (reduced()) return open(c.dataset["id"]!);
      // The card is pulled off the board and flies out towards you (out of the board's frame).
      host.classList.add("is-zooming");
      c.classList.add("is-chosen");
      await flyOut(c, () => open(c.dataset["id"]!), { x: 14, y: Number.parseFloat(c.style.getPropertyValue("--tilt")) > 0 ? -16 : 16 });
    });
  });
  return () => ro.disconnect();
};

/* ---------------------------------------------------------------------------------------------- */
/* Casebook · Case files                                                                           */
/* ---------------------------------------------------------------------------------------------- */
const caseFiles: Render = (host, notes, open) => {
  host.innerHTML = `
    <div class="mv-drawer">
      <div class="mv-drawer-inner">
        ${notes.map((n, i) => `<a class="file-card" href="/notes/${encodeURIComponent(n.id)}" data-id="${esc(n.id)}" style="--i:${i};--tab:${(hash(n.id) * 62 + 4).toFixed(1)}%">
            <span class="fc-tab">${esc(n.title)}</span>
            <span class="fc-body">
              <span class="fc-no">No. ${String(notes.length - i).padStart(3, "0")}</span>
              <strong class="fc-title">${esc(n.title)}</strong>
              <span class="fc-dates">${esc(short(n.firstDay))} — ${esc(short(n.lastDay))}</span>
              ${n.preview ? `<span class="fc-text">${esc(n.preview)}</span>` : ""}
              <span class="fc-meta">${n.entryCount} ${n.entryCount === 1 ? "day" : "days"} · ${n.words} words</span>
              <span class="fc-stamp">On file</span>
            </span>
          </a>`).join("")}
      </div>
    </div>
    <p class="mv-note">Point at a folder to lift it from the drawer; choose one to take it out and open it.</p>`;
  const cards = [...host.querySelectorAll<HTMLElement>(".file-card")];
  cards.forEach((c) => c.addEventListener("click", async (e) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    if (host.classList.contains("is-zooming")) return;
    if (reduced()) return open(c.dataset["id"]!);
    host.classList.add("is-zooming");
    c.classList.add("is-chosen");
    // The folder is drawn out of the drawer and brought up to you.
    await flyOut(c.querySelector<HTMLElement>(".fc-body")!, () => open(c.dataset["id"]!), { x: -18, y: 0 });
  }));
  return () => undefined;
};

/* ---------------------------------------------------------------------------------------------- */
/* Salon · Gallery                                                                                 */
/* ---------------------------------------------------------------------------------------------- */
const gallery: Render = (host, notes, open) => {
  host.innerHTML = `
    <div class="mv-gallery">
      <div class="mv-wall">
        ${notes.map((n, i) => `<a class="gallery-frame${i % 3 === 1 ? " is-tall" : ""}" href="/notes/${encodeURIComponent(n.id)}" data-id="${esc(n.id)}" style="--h:${(hash(n.id) * 360).toFixed(0)}">
            <span class="gf-light" aria-hidden="true"></span>
            <span class="gf-canvas">
              <span class="gf-date">${esc(short(n.lastDay))}</span>
              <strong class="gf-title">${esc(n.title)}</strong>
              ${n.preview ? `<span class="gf-text">${esc(n.preview)}</span>` : ""}
            </span>
            <span class="gf-plate">${n.entryCount} ${n.entryCount === 1 ? "day" : "days"} · ${n.words} words</span>
          </a>`).join("")}
      </div>
    </div>
    <p class="mv-note">The lamp follows your hand. Choose a picture to step up to it.</p>`;
  const wall = host.querySelector<HTMLElement>(".mv-wall")!;
  const lamp = (e: PointerEvent) => {
    const r = wall.getBoundingClientRect();
    wall.style.setProperty("--lx", `${e.clientX - r.left}px`);
    wall.style.setProperty("--ly", `${e.clientY - r.top}px`);
  };
  wall.addEventListener("pointermove", lamp);
  host.querySelectorAll<HTMLElement>(".gallery-frame").forEach((c) => c.addEventListener("click", async (e) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    if (host.classList.contains("is-zooming")) return;
    if (reduced()) return open(c.dataset["id"]!);
    host.classList.add("is-zooming");
    c.classList.add("is-chosen");
    // The picture is taken off the wall and carried towards you.
    await flyOut(c, () => open(c.dataset["id"]!), { x: 6, y: c.getBoundingClientRect().left + c.offsetWidth / 2 < window.innerWidth / 2 ? 18 : -18 });
  }));
  return () => wall.removeEventListener("pointermove", lamp);
};

/* ---------------------------------------------------------------------------------------------- */
/* Rose · Stage                                                                                    */
/* ---------------------------------------------------------------------------------------------- */
const stage: Render = (host, notes, open) => {
  const n = Math.max(notes.length, 1);
  const step = 360 / Math.max(n, 6);
  const radius = Math.round(Math.max(340, (260 * Math.max(n, 6)) / (2 * Math.PI)));
  host.innerHTML = `
    <div class="mv-stage">
      <div class="mv-spot" aria-hidden="true"></div>
      <div class="mv-ring" style="--r:${radius}px">
        ${notes.map((nt, i) => `<a class="stage-card" href="/notes/${encodeURIComponent(nt.id)}" data-id="${esc(nt.id)}" data-i="${i}" style="--a:${(i * step).toFixed(2)}deg">
            <span class="sc-date">${esc(short(nt.lastDay))}</span>
            <strong class="sc-title">${esc(nt.title)}</strong>
            ${nt.preview ? `<span class="sc-text">${esc(nt.preview)}</span>` : ""}
            <span class="sc-meta">${nt.entryCount} ${nt.entryCount === 1 ? "day" : "days"} · ${nt.words} words</span>
          </a>`).join("")}
      </div>
      <div class="mv-stage-floor" aria-hidden="true"></div>
    </div>
    <div class="mv-stage-controls">
      <button type="button" class="btn btn-ghost mv-prev" aria-label="Previous note">‹</button>
      <span class="mv-now" aria-live="polite"></span>
      <button type="button" class="btn btn-ghost mv-next" aria-label="Next note">›</button>
    </div>
    <p class="mv-note">Turn the stage with the arrows, the wheel or by dragging. The note in front takes the light.</p>`;
  const ring = host.querySelector<HTMLElement>(".mv-ring")!;
  const cards = [...host.querySelectorAll<HTMLElement>(".stage-card")];
  const now = host.querySelector<HTMLElement>(".mv-now")!;
  let angle = 0;
  const front = () => ((Math.round(-angle / step) % n) + n) % n;
  const set = (a: number, smooth = true) => {
    angle = a;
    ring.style.transition = smooth ? "transform .9s cubic-bezier(.3,.9,.3,1)" : "none";
    ring.style.transform = `translateZ(calc(var(--r) * -1)) rotateY(${angle}deg)`;
    const f = front();
    cards.forEach((c, i) => c.classList.toggle("is-front", i === f));
    now.textContent = notes[f] ? notes[f]!.title : "";
  };
  set(0, false);
  const snap = () => set(Math.round(angle / step) * step);
  host.querySelector(".mv-prev")!.addEventListener("click", () => set(Math.round(angle / step) * step + step));
  host.querySelector(".mv-next")!.addEventListener("click", () => set(Math.round(angle / step) * step - step));
  let wheelT = 0;
  const wheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaY) < Math.abs(e.deltaX) && Math.abs(e.deltaX) < 2) return;
    e.preventDefault();
    set(angle - (e.deltaY + e.deltaX) * 0.12, false);
    window.clearTimeout(wheelT);
    wheelT = window.setTimeout(snap, 140);
  };
  const stageEl = host.querySelector<HTMLElement>(".mv-stage")!;
  stageEl.addEventListener("wheel", wheel, { passive: false });
  let drag: { x: number; a: number; moved: boolean } | null = null;
  stageEl.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, a: angle, moved: false }; });
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) drag.moved = true;
    if (drag.moved) set(drag.a + dx * 0.25, false);
  };
  window.addEventListener("pointermove", move);
  const up = () => { if (drag?.moved) snap(); window.setTimeout(() => { drag = null; }, 0); };
  window.addEventListener("pointerup", up);
  cards.forEach((c, i) => c.addEventListener("click", async (e) => {
    if (drag?.moved) { e.preventDefault(); return; }
    if (!plainClick(e)) return;
    e.preventDefault();
    if (host.classList.contains("is-zooming")) return;
    if (front() !== i) { set(-i * step + Math.round(angle / 360) * 360); return; } // bring it to the front first
    if (reduced()) return open(c.dataset["id"]!);
    host.classList.add("is-zooming");
    c.classList.add("is-chosen");
    // The note steps off the turning stage, into the light and towards you.
    await flyOut(c, () => open(c.dataset["id"]!), { x: 8, y: 0 });
  }));
  return () => { window.removeEventListener("pointerup", up); window.removeEventListener("pointermove", move); window.clearTimeout(wheelT); };
};

const VIEWS: Record<Mode, Render> = { casebook: caseFiles, salon: gallery, evidence: caseBoard, rose: stage };

/** Renders the current mode's view into `host`; returns a cleanup function. */
export function renderModeView(host: HTMLElement, mode: Mode, notes: ViewNote[], open: (id: string) => void): () => void {
  host.className = `modeview mv-${mode}`;
  if (!notes.length) {
    host.innerHTML = `<div class="panel empty"><p class="display">Nothing to show yet</p><p>Write a note and it will appear here.</p></div>`;
    return () => undefined;
  }
  return VIEWS[mode](host, notes, open);
}
