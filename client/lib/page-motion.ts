"use client";

/**
 * Leaving a note for Home: the note steps away first (each mode its own way, see .page-leave in modes.css),
 * then Home comes back with the matching "return" entrance. Reduced motion: straight there.
 */
export function leaveTo(router: { push: (href: string) => void }, href: string): void {
  const main = document.getElementById("main");
  if (!main || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { router.push(href); return; }
  main.classList.add("page-leave");
  window.setTimeout(() => router.push(href), 380);
}
