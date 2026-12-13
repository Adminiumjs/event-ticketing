/**
 * What the audience site tells Adminium for the owner's Visitors tab (Adminium 0.3.98): the screen the buyer is shown,
 * by the name the manifest's customer `routes` give it, and a look at one event, by reading its row.
 *
 * The screen is the one DRAWN (`vals/audience.ts`'s `scr`): behind the gate, a show nobody has, or a legal page that
 * is none are what the buyer sees, whatever was asked for. Once a change, never a render: each is an effect keyed on
 * plain values (the screen's name and which one, the event's id), never on a function. Nothing is sent while the
 * venue loads, for the gate, or for the page nobody found. Adminium decides whether any of it is counted, and asks the
 * buyer first where the owner said so; the site keeps no consent of its own.
 */
import { useEffect } from "react";

import type { AudiencePort } from "../data/ports.ts";

type V = Record<string, unknown>;

/** Each screen drawn (its key in `scr`), by its name in the manifest's customer `routes`; null: not counted. */
export const SCREEN_NAMES: Readonly<Record<string, string | null>> = {
  home: "home",
  // A festival is a show's page too.
  event: "event",
  festival: "event",
  checkout: "checkout",
  going: "order",
  signin: "signIn",
  tickets: "myTickets",
  friend: "ticket",
  offer: "offer",
  confirm: "confirm",
  legal: "legal",
  cancel: "cancel",
  page: "page",
  reviews: "reviews",
  review: "review",
  gate: null,
  "404": null,
};

/** The show whose page is asked for: by its id, or by the slug its address carries. */
export interface ShowAsked {
  id: string | null;
}

/** The screen drawn now and which one it is (`event\n12`); null while the venue loads, for the gate and the page nobody found. */
export function shownScreen(v: V, show: ShowAsked, page: string | null): string | null {
  const scr = v["scr"] as Record<string, boolean> | undefined;
  if (scr === undefined || v["loading"] === true) return null;
  const drawn = Object.keys(scr).find((k) => scr[k] === true);
  if (drawn === undefined) return null;
  const name = SCREEN_NAMES[drawn] ?? null;
  if (name === null) return null;
  if (name === "event") return `${name}\n${show.id ?? ""}`;
  if (name === "legal" || name === "page") return `${name}\n${page ?? ""}`;
  return name;
}

/** The event whose page is drawn now, by its id; null on any other screen. */
export function lookedEvent(v: V, show: ShowAsked): string | null {
  const scr = v["scr"] as Record<string, boolean> | undefined;
  if (scr === undefined || v["loading"] === true) return null;
  return (scr["event"] === true || scr["festival"] === true) && show.id !== null ? show.id : null;
}

/** Tell Adminium each screen the buyer is shown, and each event they look at: once a change. */
export function useCountedVisits(port: Pick<AudiencePort, "seen" | "looked"> | undefined, v: V, show: ShowAsked, page: string | null): void {
  const shown = shownScreen(v, show, page);
  const looked = lookedEvent(v, show);
  useEffect(() => {
    if (shown !== null) port?.seen?.(shown.split("\n")[0]!);
  }, [port, shown]);
  useEffect(() => {
    if (looked !== null) port?.looked?.(looked);
  }, [port, looked]);
}
