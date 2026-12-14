/**
 * THE NAMES EVENT TICKETING KEEPS THINGS UNDER IN THE BROWSER, ONE SET PER INSTALL.
 *
 * Adminium serves one install of the venue per database. A venue on a domain
 * of its own has an origin of its own, so what the tab keeps is its own. But
 * every install is also served on the dashboard's host, at
 * `/apps/events/<name>/customer/` and `/apps/events/<name>/staff/`: two venues
 * opened there share one origin, and with fixed names they shared one buyer's
 * session, one payment on its way, one weekend's starred acts and, at the
 * door, one phone's unsent check-ins. There, every name carries the install's
 * `<name>` (`wv.session.customer@<name>`).
 *
 * The bare mounts (`/apps/events/customer/`, `/apps/events/staff/`), a mapped
 * domain and the demo keep the names they always had, so a buyer signed in
 * there stays signed in through this change, and a door phone's queue is still
 * found. The venue keeps its theme and language in the address and its own
 * state, never in the browser's storage.
 */
import { instanceBase } from "@adminiumjs/app-kit/url";

/** Every name, as the bare mount and a mapped domain use it. */
export const KEYS = {
  /** The tab's storage: an order on its way through the pay page (`app/buyer.ts`). */
  paying: "wv.paying",
  /** The tab's storage: a buyer's session, per door (`data/adminiumAudience.ts`: `wv.session.<door>`). */
  session: "wv.session",
  /** The browser's storage: the festival acts a buyer starred for their weekend (`app/wave.ts`). */
  weekend: "wv-weekend",
  /** The browser's storage: the door's check-ins and payments this phone has not sent yet (`app/door.ts`). */
  doorQueue: "wv-door-queue",
  /** The browser's storage: which door device this phone is (`app/door.ts`). */
  doorDevice: "wv-door-device",
} as const;

/**
 * The install a page is served for: the `<name>` of `/apps/<app>/<name>/<side>/…`,
 * or null on a bare mount (`base`), a domain of the venue's own, the demo.
 */
export function instanceOf(pathname: string, base: string): string | null {
  const at = instanceBase(base, pathname);
  if (at === null) return null;
  const slug = at.split("/").filter((p) => p !== "")[2];
  return slug === undefined ? null : decodeURIComponent(slug);
}

function here(): string | null {
  if (typeof window === "undefined" || typeof window.location === "undefined") return null;
  return instanceOf(window.location.pathname, import.meta.env.BASE_URL ?? "/");
}

/** A name as this page keeps it: with `@<name>` when the venue is served for one install on a shared host. */
export function browserKey(name: string, instance: string | null = here()): string {
  return instance === null ? name : `${name}@${instance}`;
}
