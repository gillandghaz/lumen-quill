"use client";

import { useEffect, useRef } from "react";
import { mountScenery } from "@/client/theme/scenery";
import { music } from "@/client/theme/music";
import { toMode } from "@/shared/limits";

/** The layered backdrop of every page (see client/theme/scenery.ts). Purely decorative. */
export function Scenery() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const stop = mountScenery(ref.current);
    music.follow(toMode(document.documentElement.dataset["mode"]));
    return stop;
  }, []);
  return <div ref={ref} className="scenery" aria-hidden="true" suppressHydrationWarning />;
}
