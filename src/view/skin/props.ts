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
 * contract as data (`public/skin-contract.json`, released as
 * `skin-contracts/<version>.json`) says the same, and `contract.test.ts`
 * holds the two together.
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
 *   - the phone's tab bar at the foot of the page: the venue's own nav on a
 *     phone, after the footer and held to the foot of the page in every look,
 *     built-in or a skin. It is no host and no slot, and there is no `menu`
 *     host: on a phone the header's `nav` host draws as off (`mayBeOff`), so a
 *     skin's header needs no phone menu, and the legal band (with the legal
 *     wiring) sits between the footer and the tab bar, above it. A later minor
 *     may add a `menu` host if a look wants the nav in its header on a phone.
 *
 * From contract 1.2 the owner's announcement is a slot too: one line of the
 * owner's words and a link (set in the box office's Skin pane), drawn above
 * the header on every screen; it is no rules slot, so a skin package draws it
 * on the free screens only and the venue's (or the built-in skin's) drawing
 * stands on a rules screen. The footer gains the owner's own lines (drawn in
 * place of the © line) and links elsewhere. Not yet a slot: a text page.
 *
 * Prop kinds, as the kit names them (`@adminiumjs/skin-kit`'s `Image`,
 * `Figure`, `Link`), and as the contract writes them:
 *   text    plain words, the page's or the venue's
 *   figure  words drawn in the app's mono face: a date, a time, a price, a count
 *   image   `{ url, alt } | null`, only ever drawn through `src` (none is
 *           given yet: the audience side draws a show's poster from its name)
 *   route   a route id of the page's (`routes.ts`: `home`, `show:<id>`)
 *   target  an address the venue wrote itself (its `mailto:`), or a link the
 *           owner typed in the Skin pane: a route id of the page's, or an
 *           `https:` or `mailto:` address, checked before it is given
 *   icon    one of the venue's own icons (`../icons.ts`), never another name
 *   enum    one of a fixed list of words: a status's colour by name (`pos`,
 *           `warn`, `danger`, `info`, `accent`, `muted`: the token the look
 *           draws it in), a show's state, which list a card is in
 * A slot's own words come as `t`, each already in the buyer's language.
 *
 * A show's card (`show.card`) is no reusable slot: it places the page's own
 * "Remind me", and it is handed which list it is in (a reusable slot has one
 * prop, `item`, so kit 1.2's hosts in a reusable slot can't reach it without
 * a new slot). The venue's lists draw a card slot for each show, so a skin may
 * dress the cards alone; a skin that draws a list itself draws its cards from
 * `items` and offers no "Remind me" there (the show's own page still does).
 */
import type { Figure, Image, Link as KitLink } from "@adminiumjs/skin-kit";

import type { RouteId } from "./routes.ts";

export type { Figure, Image };
export type Link = KitLink<RouteId>;

/** A slot's own words, each in the buyer's language. */
type Words<K extends string> = { readonly [k in K]: string };
type NoWords = { readonly [k in never]: string };

/** A status's colour, by the token it is drawn in. */
export const TONES = ["pos", "warn", "danger", "info", "accent", "muted"] as const;
export type Tone = (typeof TONES)[number];

/** The venue as its chrome shows it. */
export type Brand = {
  /** The venue's name (its settings). */
  name: string;
  /** The venue's logo; null while it has none (the venue draws its waveform under the name). */
  logo: Image;
  /** The line under its name; null while it has none. */
  tagline: string | null;
};

/** A link the owner typed (the Skin pane; `../../app/theme.ts` checked it): its words and where it goes. */
export type Target = { label: string; to: string };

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
  /** The time on stage ("20:00"). */
  time: Figure;
};

/** A show's state, as a word a look may compare (`when: "item.status.state=sold-out"`): what its status line says. */
export const SHOW_STATES = ["on-sale", "few-left", "free", "soon", "sold-out", "waitlist", "at-the-door", "closed", "postponed", "cancelled", "past", "checking"] as const;
export type ShowState = (typeof SHOW_STATES)[number];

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
  /** Its state: on sale, a few left, sold out, on sale soon, postponed, cancelled; in words, and as a word to compare. */
  status: { tone: Tone; icon: string; label: string; state: ShowState };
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
    /** The next show ("Next up"): its name, its day and time, its page; null while none is coming. */
    next: { name: string; date: Figure; to: RouteId } | null;
    /** The owner's own lines (contract 1.2), drawn in place of `line`; empty while the owner set none. */
    lines: string[];
    /** The venue's pages elsewhere (contract 1.2): a network's name and its `https:` address; empty while none. */
    social: Target[];
    t: NoWords;
  };
  /** The owner's one line above the header (contract 1.2): its words and a link; drawn only while it is on and written. */
  announcement: { text: string; link: Target | null; t: Words<"label"> };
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

type PropName<K extends SlotId> = Exclude<keyof SlotProps[K], "t">;

/** Each slot's props by name, as the contract lists them (`contract.test.ts` holds the two together). */
export const SLOT_PROPS = {
  header: ["brand"],
  footer: ["brand", "address", "rooms", "contact", "links", "line", "legal", "next", "lines", "social"],
  announcement: ["text", "link"],
  "home.hero": ["title", "eyebrow", "doorsIn", "support", "when", "date", "room", "age", "availability", "cta", "about", "picture"],
  "home.week": ["items", "aside"],
  "home.soon": ["items", "aside"],
  "home.coming": ["items", "aside"],
  "home.announced": ["items", "aside"],
  "show.card": ["item", "list"],
} as const satisfies { readonly [K in SlotId]: readonly PropName<K>[] };

// Every prop of each slot is in its list: a prop added to a type and not to the list fails to build.
type Unlisted = { [K in SlotId]: Exclude<PropName<K>, (typeof SLOT_PROPS)[K][number]> }[SlotId];
export const SLOT_PROPS_COMPLETE: [Unlisted] extends [never] ? true : never = true;

/** The page's own controls a slot may place: each drawn by the page (`hosts.tsx`). */
export const HOSTS = ["nav", "theme", "account", "remind"] as const;
export type HostId = (typeof HOSTS)[number];

/**
 * The hosts the page may draw as off, which still count where a slot needs
 * them: the nav on a phone (the tab bar is the nav there), the account while
 * the venue keeps no accounts, "Remind me" on a card not about to go on sale.
 */
export const MAY_BE_OFF: readonly HostId[] = ["nav", "account", "remind"];

/**
 * The hosts a slot must place, each group by one of its hosts: the header the
 * nav, the theme switch and the account (signing in, and the account's menu:
 * signing out, deleting one's details, which nothing else on the page offers).
 */
export const REQUIRED_HOSTS: { readonly [K in SlotId]?: readonly (readonly HostId[])[] } = {
  header: [["nav"], ["theme"], ["account"]],
};

/** No slot is reusable: a show's card places "Remind me", and a reusable slot places no host. */
export const REUSABLE: readonly SlotId[] = [];

/** Where each slot may place a host, and which the venue's own drawing places. */
export const SLOT_HOSTS: { readonly [K in SlotId]: readonly HostId[] } = {
  header: ["nav", "theme", "account"],
  footer: ["theme"],
  announcement: [],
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

/**
 * The free audience screens, where every slot may draw; every other screen is a rules screen (the header and footer
 * only). A page of the venue's (`page`, `/pages/<address>`) is free: a Landing page or the skin's own, drawn by the kit.
 */
export const FREE_VIEWS = ["home", "page", "404"] as const;

/**
 * A view's name as the contract writes screens: the not-found screen (`404`,
 * which is no name the contract takes) as `not-found`.
 */
export const screenName = (view: string): string => (view === "404" ? "not-found" : view);
