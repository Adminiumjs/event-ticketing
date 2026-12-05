/**
 * A SLOT POINT: where the audience side hands a part of its chrome or its
 * What's on page to the look.
 *
 * The page gives a slot its props (`props.ts`) and the slot's own words in the
 * buyer's language (`t`, the venue's own messages), and the look draws it: a
 * skin package the venue wears, through the skin kit's slot (`makeSlot`), with
 * the venue's own look as the fallback; the built-in skin the venue wears
 * (`../skins/`), which draws every slot; the venue's own look (`venue.tsx`)
 * otherwise. The wrapper is `display: contents` (`.wv-slot`, `audience.css`),
 * so it draws no box and the page lays out as it always did; it marks where a
 * slot's DOM begins and ends (`data-slot`).
 */
import { makeSlot } from "@adminiumjs/skin-kit/react";
import type { ComponentType } from "react";

import { tr } from "../../i18n/tr.ts";
import { skinFor } from "../skins/index.ts";
import { useWorn } from "../skins/worn.ts";
import type { SlotId, SlotProps } from "./props.ts";
import { VENUE } from "./venue.tsx";

type T = typeof tr;

/** Each slot's own words, from the venue's messages (`tr`, so the words collector finds each sentence). */
export const WORDS: { [K in SlotId]: (t: T) => SlotProps[K]["t"] } = {
  announcement: () => ({ label: tr("Announcement") }),
  header: () => ({}),
  footer: () => ({}),
  "home.hero": () => ({}),
  "home.week": () => ({ title: tr("This week") }),
  "home.soon": () => ({ title: tr("On sale soon"), aside: tr("We'll only email you once."), remind: tr("Remind me") }),
  "home.coming": () => ({ title: tr("Coming up") }),
  "home.announced": () => ({ title: tr("Just announced") }),
  "show.card": () => ({ remind: tr("Remind me") }),
};

const useT = (): T => tr;
/** The worn built-in skin's drawing of a slot, where it draws one; the venue's otherwise. */
const useDrawing = <K extends SlotId>(id: K): ComponentType<SlotProps[K]> => {
  const worn = useWorn();
  return (skinFor(worn).drawings[id] ?? VENUE[id]) as unknown as ComponentType<SlotProps[K]>;
};

/** `<Slot id="home.hero" props={…} />`: the look's drawing of the slot. */
export const Slot = makeSlot<SlotProps, T>({ className: "wv-slot", words: WORDS, useT, useDrawing });

export type SlotInput<K extends SlotId> = Omit<SlotProps[K], "t">;
