/**
 * THE AUDIENCE SIDE'S SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * The venue's chrome, its What's on page and a show's card are cut into slots
 * a look may draw: the header, the footer, the home page's hero (tonight's
 * show) and its four lists (this week, on sale soon, coming up, just
 * announced), and a show's card in each list. Each slot is given exactly the
 * props below and nothing else, so a skin sees what the page chooses to show
 * and never the venue's rows behind it. The venue's own look ("Venue",
 * `venue.tsx`) is the built-in drawing of each, from the same props. The
 * contract as data says the same once it is written; until then these
 * types are the list.
 *
 * What is never a slot, whatever the look:
 *   - the contract button ("Order and pay"), the total and the lines above it
 *     (the no-withdrawal line, a course's withdrawal information and the model
 *     form), and every figure on a rules screen;
 *   - What's on's own controls: the filters, the room and view switches, the
 *     calendar, and the festival band (the venue's own block, between this
 *     week and on sale soon);
 *   - anything on a rules screen (a show's page and the festival's, checkout,
 *     the order page, the confirm page, signing in, My tickets, a friend's
 *     ticket, a waitlist offer): only the header and the footer draw there. A
 *     show's page lists "Other nights" as the venue's own block, never a slot;
 *   - the phone's tab bar at the foot of the page (the venue's own nav on a
 *     phone, outside the header; the contract as data rules whether a `menu` host replaces it).
 *
 * Not yet a slot: the announcement (the venue has none to show today; it
 * comes with the owner's setting for it) and a text page (the venue has no
 * legal or text pages yet; they come with the legal wiring).
 *
 * Prop kinds, as the kit names them (`@adminiumjs/skin-kit`'s `Image`,
 * `Figure`, `Link`):
 *   text    plain words, the page's or the venue's
 *   figure  words drawn in the app's mono face: a date, a time, a price, a count
 *   image   `{ url, alt } | null`, only ever drawn through `src`
 *   route   a route id of the page's (`routes.ts`: `home`, `show:<id>`)
 *   icon    one of the venue's own icons (`../icons.ts`)
 *   tone    a status's colour by name (`pos`, `warn`, `danger`, `info`,
 *           `accent`, `muted`): the token the look draws it in
 * A slot's own words come as `t`, each already in the buyer's language.
 */
import type { Figure, Image, Link as KitLink } from "@adminiumjs/skin-kit";

import type { RouteId } from "./routes.ts";

export type { Figure, Image };
export type Link = KitLink<RouteId>;

/** A slot's own words, each in the buyer's language. */
type Words<K extends string> = { readonly [k in K]: string };
type NoWords = { readonly [k in never]: string };

/** A status's colour, by the token it is drawn in. */
export type Tone = "pos" | "warn" | "danger" | "info" | "accent" | "muted";

/** The venue as its chrome shows it. */
export type Brand = {
  /** The venue's name (its settings). */
  name: string;
  /** The venue's logo; null while it has none (the venue draws its waveform under the name). */
  logo: Image;
  /** The line under its name; null while it has none. */
  tagline: string | null;
};

/** A show's date, in parts: each a figure, in the buyer's language and the venue's time. */
export type DateParts = {
  /** The weekday, short ("TUE"). */
  dow: Figure;
  /** The day of the month, two digits ("28"). */
  day: Figure;
  /** The month, short ("JUL"). */
  month: Figure;
  /** The day and the time on stage, in one line ("Tue 28 Jul · 20:00"). */
  line: Figure;
  /** The date as a poster prints it ("TUE 28 JUL"). */
  short: Figure;
};

/** A show as its card shows it, in every list. */
export type ShowItem = {
  name: string;
  /** Its page: `show:<id>`. */
  to: RouteId;
  date: DateParts;
  /** The acts or words under its name ("with …"); empty when it has none. */
  support: string;
  /** Its room's name. */
  room: string;
  /** Who may come, in words ("All ages", "18+"). */
  age: string;
  /** Where its prices start ("from $18", "No charge"), a figure; empty for a cancelled show. */
  price: Figure;
  /** Its state: on sale, a few left, sold out, on sale soon, postponed, cancelled. */
  status: { tone: Tone; icon: string; label: string };
  /** How long until it goes on sale ("in 3 d 17 h"), a figure; null when it is on sale or past. */
  countdown: Figure | null;
  /** Its picture; null while it has none (the venue draws its poster art from the name). */
  picture: Image;
};

/** One ticket type of tonight's show, and how it is selling. */
export type Availability = {
  name: string;
  /** "available", "9 left", "sold out", "on sale 1 Aug" ("left" counts only when few are). */
  text: Figure;
  tone: "fg" | "warn" | "danger";
};

export type ListProps = {
  items: ShowItem[];
  /** The line beside the title: this week's dates, the zone the times are in; empty when the list says none. */
  aside: string;
};

export type SlotProps = {
  header: { brand: Brand; t: NoWords };
  footer: {
    brand: { name: string; tagline: string | null };
    /** The venue's street address. */
    address: string;
    /** Its rooms, in one line ("Main room · Studio"). */
    rooms: string;
    /** Where to write to the venue: its e-mail, as a figure and a `mailto:` address. */
    contact: { email: Figure; href: string };
    /** The venue's own pages in the footer: getting there, accessibility, policies (each opens the venue sheet). */
    links: Link[];
    /** The venue's line: its © and name. */
    line: string;
    /** The legal pages' links, read-only: a skin may repeat them, never replace them (none until the legal wiring). */
    legal: Link[];
    t: NoWords;
  };
  "home.hero": {
    /** Tonight's show (or the next one), its name. */
    title: string;
    /** "Tonight", "Tomorrow", "Next up". */
    eyebrow: string;
    /** "Doors in 3 h 30 m", "Doors are open": the venue's countdown, a figure. */
    doorsIn: Figure;
    /** The acts or words under its name; empty when it has none. */
    support: string;
    /** Doors and on stage ("Doors 19:00 · On 20:00"), a figure. */
    when: Figure;
    date: DateParts;
    room: string;
    age: string;
    /** Each ticket type and how it is selling. */
    availability: Availability[];
    /** Its page ("Get tickets"), and its page at "About the night". */
    cta: Link;
    about: Link;
    picture: Image;
    t: NoWords;
  };
  "home.week": ListProps & { t: Words<"title"> };
  "home.soon": ListProps & { t: Words<"title" | "aside" | "remind"> };
  "home.coming": ListProps & { t: Words<"title"> };
  "home.announced": ListProps & { t: Words<"title"> };
  /** A show's card, as each list draws it (`list`: which list it is in, so a look may draw each its own way). */
  "show.card": { item: ShowItem; list: "week" | "soon" | "coming" | "announced"; t: Words<"remind"> };
};

export type SlotId = keyof SlotProps;

/** The page's own controls a slot may place: each drawn by the page (`hosts.tsx`). */
export const HOSTS = ["nav", "theme", "account", "remind"] as const;
export type HostId = (typeof HOSTS)[number];

/** Where each slot may place a host, and which the venue's own drawing places. */
export const SLOT_HOSTS: { readonly [K in SlotId]: readonly HostId[] } = {
  header: ["nav", "theme", "account"],
  footer: ["theme"],
  "home.hero": [],
  "home.week": [],
  "home.soon": [],
  "home.coming": [],
  "home.announced": [],
  // "Remind me" on a show that is not on sale yet: the page's own button, for the card it is drawn in.
  "show.card": ["remind"],
};

/** The slots a rules screen draws (the header and the footer only). */
export const RULES_SLOTS: readonly SlotId[] = ["header", "footer"];

/** The free audience screens, where every slot may draw; every other screen is a rules screen (the header and footer only). */
export const FREE_VIEWS = ["home", "404"] as const;
