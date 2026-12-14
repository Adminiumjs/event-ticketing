/**
 * The app's screens as Adminium's sidebar and the address bar name them: each
 * side's sections, with the path under the surface's base, the controller's
 * screen it opens and an icon. Labels are the screens' own sentences, so the
 * sidebar speaks every language the screens do (`surfaceWords`).
 *
 * Read by the Vite config (to write `surface.json`) and by the surface gate:
 * it reaches no screen code.
 */
import type { SurfaceNavEntry } from "@adminiumjs/app-kit/url";

export const APP_KEY = "events";

/** The app's name in the sidebar: the venue product's own. */
export const APP_LABEL_KEY = "Waveform";

/** The controller's screens (`app/wave.ts`), by name. */
export type AudienceView = "home" | "event" | "checkout" | "going" | "signin" | "tickets" | "friend" | "offer" | "confirm" | "legal" | "cancel" | "page" | "reviews" | "review" | "gate" | "404";
export type BoxView = "today" | "events" | "editor" | "sales" | "orders" | "refunds" | "guests" | "waits" | "codes" | "msgs" | "pc" | "settings" | "skin" | "reviews" | "door";
export type View = AudienceView | BoxView;

type Entry = SurfaceNavEntry<View> & { labelKey: string };

export const SURFACE_NAV = [
  { id: "today", path: "", view: "today", side: "staff", icon: "house", labelKey: "Today" },
  { id: "events", path: "events", view: "events", side: "staff", icon: "calendar-range", labelKey: "Events" },
  { id: "orders", path: "orders", view: "orders", side: "staff", icon: "receipt-text", labelKey: "Orders" },
  { id: "refunds", path: "refunds", view: "refunds", side: "staff", icon: "undo-2", labelKey: "Refund requests" },
  { id: "guests", path: "guests", view: "guests", side: "staff", icon: "list-checks", labelKey: "Guest lists" },
  { id: "waits", path: "waitlists", view: "waits", side: "staff", icon: "list-ordered", labelKey: "Waitlists" },
  { id: "codes", path: "codes", view: "codes", side: "staff", icon: "ticket-percent", labelKey: "Codes" },
  { id: "msgs", path: "messages", view: "msgs", side: "staff", icon: "send", labelKey: "Messages" },
  { id: "door", path: "door", view: "door", side: "staff", icon: "scan-line", labelKey: "Door" },
  { id: "settings", path: "settings", view: "settings", side: "staff", icon: "settings", labelKey: "Settings" },
  // The site's look, a box office manager's to set: Adminium (0.3.89) offers the row only to who may write the
  // settings; the box office holds that right for its other settings, so the pane also says whose it is, and
  // Adminium refuses the box office's write of the look (`manifest/roles.ts`).
  { id: "skin", path: "skin", view: "skin", side: "staff", icon: "palette", labelKey: "Skin", requires: "table:@settings:update" },
  // What buyers said after a show they came to, published, hidden with a reason and answered: a manager's, as the
  // look is (the pane says whose it is to anyone else who may write the settings).
  { id: "reviews", path: "reviews", view: "reviews", side: "staff", icon: "star", labelKey: "Reviews", requires: "table:@settings:update" },
  { id: "whats-on", path: "", view: "home", side: "customer", icon: "calendar-days", labelKey: "What's on" },
  { id: "my-tickets", path: "my-tickets", view: "tickets", side: "customer", icon: "wallet", labelKey: "My tickets" },
] as const satisfies readonly Entry[];

/** Where the audience side shows pages (a Landing page the owner made, a skin's own): the skin contract names it. */
export const PAGES_PREFIX = "pages";

/** A page's address after `pages/`: the Landing pages' slug rule (the skin kit's `PAGE_ADDRESS_RE`, held equal by a test). */
export const PAGE_ADDRESS = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

/**
 * The page address a path under the site names (`pages/<address>`, one segment, decoded and held to
 * {@link PAGE_ADDRESS}), or null. The venue routes by state, so the address is the screen's own value
 * (`State.page`), kept in the address bar and read back on a reload: the page screen (`page`) draws the live
 * Landing page of that address, or the worn skin's own, or else the page nobody found.
 */
export function pageAddressOf(path: string): string | null {
  const under = path.replace(/^\/+|\/+$/g, "");
  if (!under.startsWith(`${PAGES_PREFIX}/`)) return null;
  const raw = under.slice(PAGES_PREFIX.length + 1);
  if (raw === "" || raw.includes("/")) return null;
  let address: string;
  try {
    address = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return PAGE_ADDRESS.test(address) ? address : null;
}

/** Screens each side draws that are not sidebar items (opened from another screen or a link). */
export const SURFACE_EXTRAS = {
  staff: ["editor", "sales", "pc"],
  customer: ["event", "checkout", "going", "signin", "friend", "offer", "confirm", "legal", "cancel", "page", "reviews", "review", "gate", "404"],
} as const satisfies Record<"staff" | "customer", readonly View[]>;

/**
 * The staff side's doors: every module the shared code reaches the box office and the door through, each behind a
 * side flag. The surface gate adds every module reachable from these and from nothing else (the box office's
 * screens' values, its sheets, the editor, the preview, the camera…), and no audience build may contain one.
 */
export const SURFACE_STAFF_ONLY = [
  "src/view/StaffView.tsx",
  "src/view/BoxLayersView.tsx",
  "src/view/DoorView.tsx",
  "src/app/box.ts",
  "src/app/door.ts",
  "src/app/vals/box.ts",
  "src/app/vals/boxSheets.ts",
  "src/data/adminiumStaff.ts",
  // The box office door into Adminium: the session transport, from the kit.
  "node_modules/@adminiumjs/app-kit/dist/staff/session.js",
  "src/view/SkinPane.tsx",
  "src/app/skinPaneVals.ts",
  "src/view/ReviewsPane.tsx",
  "src/app/reviewsPaneVals.ts",
];

/** The standalone build (a browser key, no side) is the audience's: the surface gate builds it and holds it to the customer side's rules. */
export const SURFACE_STANDALONE_SIDE = "customer";

/** The demo's seeded words: no surface build may contain them. */
export const SURFACE_DEMO_DATA = "src/sample/words.ts";

/**
 * Every screen the audience side's router reaches: each menu entry's, and the ones opened from another screen
 * or a link (`events/<slug>` opens a show's page, `pages/<address>` one of the venue's pages,
 * `legal/<page>` a legal page, `cancel` "Cancel a contract").
 * The skin contract's screens are held to this list (`view/skin/contract.test.ts`), never to the manifest's routes.
 */
export const AUDIENCE_VIEWS: readonly AudienceView[] = [...new Set<AudienceView>([...SURFACE_NAV.filter((e) => e.side === "customer").map((e) => e.view), ...SURFACE_EXTRAS.customer])];

export type StaffView = Extract<(typeof SURFACE_NAV)[number], { side: "staff" }>["view"] | (typeof SURFACE_EXTRAS)["staff"][number];
export type CustomerView = Extract<(typeof SURFACE_NAV)[number], { side: "customer" }>["view"] | (typeof SURFACE_EXTRAS)["customer"][number];
