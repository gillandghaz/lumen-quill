"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// The last page that was on screen (set after each page appears). Coming from a note back to any other page plays the
// "return" entrance of the current mode instead of the usual rise.
let lastPath: string | null = null;

/** Re-mounted on every navigation inside the app: gives each page its entrance (see .page-enter / .page-return). */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const back = lastPath !== null && lastPath.startsWith("/notes/") && !path.startsWith("/notes/");
  useEffect(() => { lastPath = path; }, [path]);
  return <div className={back ? "page-return" : "page-enter"}>{children}</div>;
}
