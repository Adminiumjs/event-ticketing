/**
 * `manifest.json`, assembled from the modules beside this file.
 *
 * The manifest is what Adminium installs: the tables and their rules, the
 * pages, the roles, the audience site's doors, the emails, the documents and
 * the add-ons the app works better with. It is written from typed modules
 * rather than by hand because it is long and mostly the same eight languages
 * over and over; the modules say each thing once. The file itself is still the
 * product's input, checked in, and `manifest-drift.test.ts` fails when it and
 * the modules disagree (`npm run manifest` re-writes it).
 */
import { ADD_ONS } from "./add-ons.ts";
import { DOCUMENTS } from "./documents.ts";
import { emailTemplates } from "./emails.ts";
import { KINDS, OUTBOX } from "./outbox.ts";
import { PAYMENTS } from "./payments.ts";
import { PEOPLE } from "./people.ts";
import { NAV_GROUPS, pages } from "./pages.ts";
import { PUBLIC_ACCESS, PUBLIC_KEYS } from "./public.ts";
import { ROLES } from "./roles.ts";
import { SETTINGS_SEED } from "./seeds.ts";
import { TABLES } from "./tables.ts";

/**
 * This release, a patch over 0.2.x (the version moved 0.1.3 → 0.2.0 once: its tables were new). 0.2.7 added a
 * show's course-or-training switch and an order's early-start ask: the contract button's words, the "no right of
 * withdrawal" line and a course's withdrawal information. 0.2.8 takes payments online, with the same words on its
 * "Pay now" press; keeps the venue's legal texts in Adminium per install (a version on each order, "Cancel a
 * contract" for a course); and lets the venue dress its audience site (built-in skins, the owner's theme over them, a
 * skin package, Landing pages inside the site and the customer surfaces' gate). 0.2.12 keeps its words where
 * Adminium lets the venue change them and offers the languages Adminium adds. 0.2.13 asks a buyer who came to a show
 * for a review, with one reminder (off until a box office manager turns it on), and shows the published reviews.
 * 0.2.14 lets the venue choose how a review goes out (checked first, or published at once with flagged ones held),
 * says why one waits, and lets Adminium's Super Admin and Admin delete one for good.
 */
export const VERSION = "0.2.14";

/**
 * The Adminium release that first reads everything below: places counted by
 * type, show and room with holds that run out, an order written with its
 * tickets, strict moves and moves made by the clock, conditions on a new row,
 * codes looked up, a friend's ticket, an order's own link; and (0.3.38) the
 * venue's people, each email's class, the tables the law keeps and the
 * checkout's tick kept in the consent log; and (0.3.49) one install per
 * database, each side served at its own mount and naming its install on every
 * call; and (0.3.60) orders paid online through its pay page, a state that
 * waits while a payment lands, and refunds sent back online as rows of the
 * app's own; and (0.3.61) where an order's payment stands, read by the buyer
 * back from the pay page; and (0.3.62) "Online" written with the move to paid,
 * no move off paying while a payment lands, more emails, and a refund's
 * stamp announced; and (0.3.82) the audience side's skin contract
 * (`frontends[].skin`); and (0.3.89) the skin and legal kits this build bundles
 * at their 0.3.89 (the contract button's icon kept whole, the owner's soft
 * fill as a fraction); and (0.3.93) the skin kit 1.2 contract this build
 * serves (`skin-contracts/1.3.json`: the accent's tint per theme, the contract
 * button's corner pinned) and the served skin entry's `set: "server"` the
 * Skin pane names; and (0.3.96) the skin kit 1.3 the audience site's contract
 * 1.4 needs, which on a server with sites serves the owner's Landing pages in
 * the site page format to a site that asks for it (`?pages=2`; an older one
 * refuses a kit 1.3 contract); and (0.3.98) visit counting where the owner
 * turns it on: a look at one event (`counted`, which an older one refuses),
 * each audience screen the manifest's routes name (`pageSeen`), and the visit
 * banner and "Visit counting" link its skin kit draws; and (0.3.99) the
 * app's words in `translations/`, which the server reads, lets people change
 * and serves back beside the side's config (`translations`, `languages`,
 * `_words/`); and (0.4.0-rc.8) how a review goes out (`review.publish`:
 * checked first, published at once and held when Adminium's filter finds
 * something, or published at once), the site's switch held on the public read
 * and on Publish, why a review waits and a review deleted for good (both
 * asked by the reviews table's real name), and Connect asking to allow public
 * access. Written from the version actually released, never guessed.
 */
export const MIN_ADMINIUM = "0.4.0-rc.8";

/**
 * The skin contract the audience side speaks (`public/skin-contract.json`,
 * served beside its `index.html`): a venue's own skin package written for it
 * is served to this install's audience site. Adminium reads it from 0.3.82.
 * 1.1 adds the legal pages, "Cancel a contract" and the guarded legal band (a
 * skin written for 1.0 fits as it is); 1.4 (kit 1.3) takes the owner's
 * Landing pages in the site page format; 1.5 the venue's reviews page
 * (`reviews`) and the page a review e-mail's link opens (`review`), both
 * rules screens with no slot of their own. A skin written for 1.0 to 1.4 fits
 * 1.5 unchanged.
 */
export const SKIN_CONTRACT = "1.5";

/**
 * The legal texts the audience site shows, kept by Adminium per install (0.3.86+), written in Studio › Legal texts: a
 * legal notice and a privacy notice, needed wherever the venue is, and the venue's terms, needed only while the site
 * shows the EU's consumer parts (`eu_on`, worked out from the venue's "Sells to consumers in the EU"; owner
 * 2026-12-04). The withdrawal information is the law's own text for a course or training (`../legal/texts.ts`), not
 * one the venue writes. The business is the venue's own settings while the owner has named none in Studio, never
 * another install's. 0.2.7 kept no legal text of its own (its "Good to know" is the venue's house rules), so there is
 * nothing to import: an updated venue starts with no version, and Studio says what it still needs.
 */
export const LEGAL = {
  kinds: ["legal_notice", "privacy", "terms"],
  whenEu: ["terms"],
  eu: { table: "settings", column: "eu_on" },
  identity: { table: "settings", name: "venue_name", address: ["address"], email: "contact_email" },
};

const ENV = {
  VITE_ADMINIUM_API_BASE_URL: { required: false, example: "https://admin.example.com" },
  VITE_ADMINIUM_PUBLISHABLE_KEY: { required: false, example: "adm_pub_..." },
};

/** The box office's screens, and the door's. */
export const STAFF_ROUTES = { boxOffice: "/", door: "/door" };

/**
 * The audience site. An order's own link lands on `/o`, the confirm link on
 * `/confirm` and a friend's ticket on `/t`, each code in the fragment.
 */
export const CUSTOMER_ROUTES = {
  home: "/",
  event: "/e",
  checkout: "/checkout",
  order: "/o",
  confirm: "/confirm",
  ticket: "/t",
  signIn: "/sign-in",
  myTickets: "/my-tickets",
  // The screens the site counts for the owner's Visitors tab by these names (Adminium 0.3.98), beside those above: a
  // waitlist offer (opened by its own link, as an order is), a legal page (`/legal/<page>`), "Cancel a contract"
  // (`/cancel`) and one of the venue's pages (`/pages/<address>`).
  offer: "/o",
  legal: "/legal",
  cancel: "/cancel",
  page: "/pages",
  // Every published review, and the page a review e-mail's link opens (`/review#<token>`, the outbox's
  // `reviewLinks.page`).
  reviews: "/reviews",
  review: "/review",
};

export function buildManifest(): Record<string, unknown> {
  return {
    kind: "app",
    manifestVersion: 1,
    key: "events",
    name: "Event Ticketing",
    version: VERSION,
    publisher: { id: "adminium", name: "Adminium", url: "https://adminium.dev" },
    license: "AGPL-3.0-only",
    description: {
      key: "mft.events.desc",
      fallback:
        "A small venue's box office, door and audience site: people buy tickets, pay at the door, by bank transfer or at no charge, and manage their own; the box office keeps the money straight and the door lets people in — every price, number, code and status decided by your own database.",
    },
    categories: ["hospitality"],
    compatibility: {
      minAdminiumVersion: MIN_ADMINIUM,
      engines: ["sqlite", "postgres", "mysql"],
      requires: ["realtime"],
      // 0.1.x kept other tables in another shape: it cannot be updated in
      // place (uninstall it first — its tables are kept).
      updatesFrom: ">=0.2.0",
    },
    capabilities: ["realtime", "email-delivery"],
    frontends: [
      // Both sides can be installed once per database, each at its own mount.
      { side: "staff", kind: "spa", entry: "index.html", env: ENV, placement: "external", routes: STAFF_ROUTES, instances: true },
      { side: "customer", kind: "spa", entry: "index.html", env: ENV, routes: CUSTOMER_ROUTES, instances: true, skin: { contract: SKIN_CONTRACT } },
    ],
    addOns: ADD_ONS,
    documents: DOCUMENTS,
    navGroups: NAV_GROUPS,
    requiredSchema: { prefixed: true, tables: TABLES },
    seeds: [{ table: "settings", rows: [{ ...SETTINGS_SEED }] }],
    pages: pages(),
    roles: ROLES,
    publicKeys: PUBLIC_KEYS,
    publicAccess: PUBLIC_ACCESS,
    outbox: OUTBOX,
    people: PEOPLE,
    emailTemplates: emailTemplates(KINDS),
    payments: PAYMENTS,
    // The venue's legal texts, kept by Adminium per install: shown on the site's band and pages, and the version a buyer
    // was shown kept on their order (`tables.ts`).
    legal: LEGAL,
    sampleData: { file: "seeds/events.sample.json" },
  };
}

/** The file's text: two-space JSON and a final newline. */
export function manifestText(): string {
  return `${JSON.stringify(buildManifest(), null, 2)}\n`;
}
