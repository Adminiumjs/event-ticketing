/**
 * THE BUILT-IN SKINS: the venue's own ("Venue"), and the three a venue may
 * wear instead (Settings › Skin): Poster and Editorial, the family every shop
 * app wears, and Afterhours, Event Ticketing's own.
 *
 * A built-in skin is ours, compiled into the page: its tokens and faces in a
 * stylesheet of its own, scoped to `:root[data-skin="<id>"]` and loaded only
 * while it is worn, and its own drawing of every slot (`family.tsx`: one
 * markup, as the comp draws it, each sheet giving it its shape). Every skin
 * draws the same screens with the same behaviour.
 *
 * Which drawing a slot gets, in order: an install's own skin package (the
 * kit, `../skin/kit.tsx`), and while one is worn no built-in skin is (its
 * tokens and sheet come off: the package is the look); else the chosen
 * built-in skin's; else the venue's own.
 *
 * What no skin moves: the contract button ("Order and pay": its face, its
 * corners and its words are the venue's lock; its colour is the worn skin's
 * accent, the owner's rule), the figures and totals on a rules screen, the
 * lines above the button, the legal band, pages and steps (a skin's tokens
 * colour them, and a skin's sheet may give the band its rule), and the
 * order, names and keyboard path of every control. The rules screens (a
 * show's page and the festival's, checkout, an order, signing in, My tickets,
 * the legal pages) are reached by the skin's tokens only. What's on's own
 * blocks (the filters, the room and view switches, the festival band) and
 * the phone's tab bar are the venue's, which a built-in skin may restyle
 * (the same controls, drawn with its classes).
 */
import { useEffect, useLayoutEffect, type ComponentType } from "react";
import type { HoldLook } from "@adminiumjs/skin-kit";

import type { SlotId, SlotProps } from "../skin/props.ts";
import { FAMILY } from "./family.tsx";
import { isSkinId, LOOKS, SKIN_IDS, type SkinId } from "./looks.ts";

export { isSkinId, SKIN_IDS, type SkinId };
export { useWorn, WornSkin } from "./worn.ts";

export interface BuiltInSkin {
  /** Its own drawing of a slot. The venue's own draws none here: its drawings are the slots' own (`../skin/venue.tsx`). */
  drawings: { [K in SlotId]?: ComponentType<SlotProps[K]> };
  /** Its stylesheet (tokens, faces, rules), loaded while it is worn. The venue's is the page's own sheet. */
  sheet?: () => Promise<unknown>;
  /** Its colours as the owner's accent is held to them (`looks.ts`; its `tokens.test.ts` holds them to its `tokens.css`). */
  look: HoldLook;
}

const SKINS: Record<SkinId, BuiltInSkin> = {
  venue: { drawings: {}, look: LOOKS.venue },
  poster: { drawings: FAMILY, sheet: () => import("./poster/poster.css"), look: LOOKS.poster },
  editorial: { drawings: FAMILY, sheet: () => import("./editorial/editorial.css"), look: LOOKS.editorial },
  afterhours: { drawings: FAMILY, sheet: () => import("./afterhours/afterhours.css"), look: LOOKS.afterhours },
};

export function skinFor(id: SkinId): BuiltInSkin {
  return SKINS[id];
}

/** Name the skin on the page (its tokens and rules hang on it) and load its sheet. Resolves once the sheet is in. */
export async function wearSkin(id: SkinId): Promise<void> {
  if (typeof document === "undefined") return;
  if (id === "venue") delete document.documentElement.dataset["skin"];
  else document.documentElement.dataset["skin"] = id;
  await SKINS[id].sheet?.();
}

const useBeforePaint = typeof document === "undefined" ? useEffect : useLayoutEffect;

/**
 * Wear a skin while the audience site is drawn, and take it off when it goes (the demo draws the box office and the
 * door on the same page, which no skin reaches).
 */
export function useWornSkin(id: SkinId): void {
  useBeforePaint(() => {
    if (id === "venue") {
      delete document.documentElement.dataset["skin"];
      return undefined;
    }
    void wearSkin(id);
    return () => {
      if (document.documentElement.dataset["skin"] === id) delete document.documentElement.dataset["skin"];
    };
  }, [id]);
}
