/**
 * The audience site's side of the reviews: what its review blocks, the reviews page (`/reviews`) and a
 * review e-mail's page (`/review#<token>`) are handed (`../../view/reviews.tsx`).
 *
 * The venue's switch: `reviews_public` off, no review shows anywhere on the site, and the review page promises the
 * review stays with the venue. On, the page says what the venue's mode does with it (`reviews_publish`): read first,
 * or on the site now; and once sent, what Adminium did with it. Reviews are about shows (the review word's `about`): each show's page shows its own,
 * What's on the venue's, and the reviews page filters by show.
 */
import { ApiError } from "../../data/wire.ts";
import { promiseOf, reviewLinkFromHash, type RvOpen, type RvPromise, type RvSent, type RvSource, type RvTaken, type RvThing } from "../../reviews-module/index.ts";
import type { WaveApp } from "../wave.ts";
import type { Show, World } from "../world.ts";
import type { V } from "./base.ts";

/** What the review parts read: off (no source) where the port keeps no reviews or the venue shows none. */
export interface ReviewVals {
  on: boolean;
  source: RvSource | null;
  /** The venue's shows a review can be about, by key, for the reviews page's filter. */
  things: RvThing[];
  business: string;
  contactEmail: string | null;
  elsewhere: string | null;
  /** The show whose page is open, by its key: its block's reviews. */
  show: string | null;
  /** The show chosen on the reviews page from the start (a show page's "See all"). */
  about: string | null;
  /** A review e-mail's fragment (`#<token>&star=4`). */
  hash: string;
  /** The review page's promise: kept with the venue while it shows none; else read first, or on the site now. */
  promise: RvPromise;
  load: () => Promise<RvOpen | null>;
  /** Sends it: Adminium's answer says whether it went on the site or waits. */
  send: (review: RvSent) => Promise<RvTaken>;
  /** A module link inside the site: the reviews page (one show's, from a show's block) or What's on. */
  goAll: (about: string | null) => void;
  goHome: () => void;
}

/** One loader per door and token, so the review page asks once (its effect is keyed on it). */
const loads = new WeakMap<object, Map<string, () => Promise<RvOpen | null>>>();

export function reviewVals(app: WaveApp, w: World | null): V {
  const port = app.ports.audience;
  const s = app.state;
  const shown = w?.settings.reviewsPublic === true;
  const source = port?.reviewSource === undefined ? null : port.reviewSource();
  const token = reviewLinkFromHash(s.rvHash).token;
  const held = port === undefined ? new Map<string, () => Promise<RvOpen | null>>() : (loads.get(port) ?? new Map<string, () => Promise<RvOpen | null>>());
  if (port !== undefined) loads.set(port, held);
  let load = held.get(token ?? "");
  if (load === undefined) {
    load = async () => (token === null || port?.readReviewLink === undefined ? null : port.readReviewLink(token));
    held.set(token ?? "", load);
  }
  const rv: ReviewVals = {
    on: shown && source !== null,
    source,
    things: (w?.shows ?? []).map((show: Show) => ({ key: String(show.id), name: show.name })),
    business: w?.settings.venueName ?? "",
    contactEmail: w === null || w.settings.contactEmail === "" ? null : w.settings.contactEmail,
    elsewhere: w?.settings.reviewLink ?? null,
    show: showKey(w, s.evId, s.pendingSlug),
    about: s.rvAbout,
    hash: s.rvHash,
    promise: promiseOf(shown, w?.settings.reviewsPublish),
    load,
    send: async (review) => {
      if (token === null || port?.sendReviewLink === undefined) throw new Error("no link");
      try {
        return await port.sendReviewLink(token, review);
      } catch (error) {
        // The module reads a refusal by its code (an address in the words: `PUBLIC_WRITE_REJECTED`).
        throw error instanceof ApiError ? Object.assign(new Error(error.message), { code: error.code }) : error;
      }
    },
    goAll: (about) => app.go("reviews", { rvAbout: about }),
    goHome: () => app.go("home"),
  };
  return { rv };
}


/** The show whose page is asked for, by its key: by its id, or by the slug its address carries. */
function showKey(w: World | null, id: unknown, slug: string | null): string | null {
  if (w === null) return null;
  const show = id !== null && id !== undefined ? w.byId.get(id as Show["id"]) : slug !== null ? w.bySlug.get(slug) : undefined;
  return show === undefined ? null : String(show.id);
}
