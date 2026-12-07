/**
 * WHICH BUILT-IN SKIN THE AUDIENCE SITE WEARS: the venue's choice (Settings ›
 * Skin), or its own. Apart from the drawings (`./index.ts`), so the slots
 * never read the build's flags.
 */
import { DEMO } from "../../surface.ts";
import { isSkinId, type SkinId } from "./looks.ts";

/** The address as the page opened: the demo's `?skin=` must outlive anything that rewrites it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * The built-in skin a preview or throwaway server names in the served config (`look`), for this page load
 * only: held here and nowhere else (no setting, no storage), so the next load wears the venue's choice again.
 */
let served: SkinId | null = null;

/** Take the served config's `look`: one of the site's own ids, or nothing (an unknown id, a non-string or "" is ignored). */
export function takeServedLook(value: unknown): void {
  served = isSkinId(value) ? value : null;
}

/** The served config's look for this page load, or null: it stands in for the venue's saved choice. */
export const servedLook = (): SkinId | null => served;

/**
 * The skin the site wears: the venue's choice, or its own. The demo also takes `?skin=<id>`, read as the page opens,
 * so the website and the visual run can show each (a hosted page reads only `?skin=off`, the kit's, which takes a
 * skin package off).
 */
export function skinOf(chosen: unknown, search: string = OPENED_WITH): SkinId {
  if (DEMO) {
    const asked = new URLSearchParams(search).get("skin");
    if (isSkinId(asked)) return asked;
  }
  return isSkinId(chosen) ? chosen : "venue";
}
