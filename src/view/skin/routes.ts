/**
 * THE AUDIENCE SIDE'S ROUTE IDS: where a slot's link may go.
 *
 * A skin's link names a route id, never an address: the page follows it with
 * its own navigation (`followRoute`), so a skin can send a buyer to What's on,
 * a show's page or the venue's own pages but nowhere the venue does not go.
 * The venue routes by state (`app.go(screen)`); these are the audience
 * screens a link may open, and the parametrised kinds: a show's page
 * (`show:<id>`, the festival's too), its "About the night" (`about:<id>`),
 * one of the venue's pages (`page:<address>`, the kit's own kind: a Landing
 * page or the worn skin's own, at `/pages/<address>`), and the venue sheet's
 * three sections (`getting-there`, `accessibility`, `policies`). A fixed
 * route id is the skin contract's word (lower-case words and dashes): the
 * contract lists these, and the scoped kinds come as props.
 */

import { PAGE_ADDRESS } from "../../surface-nav.ts";

/**
 * From contract 1.1 the venue's legal pages too (`legal-notice`, `terms`, `privacy`, the law's `withdrawal`
 * information) and "Cancel a contract" (`cancel`): each a rules screen the venue draws; a page the venue has not
 * written is never linked, by the venue or a skin. From contract 1.5 the venue's reviews page (`reviews`): linked only
 * while the venue shows its reviews.
 */
export const ROUTES = ["home", "festival", "tickets", "getting-there", "accessibility", "policies", "legal-notice", "terms", "privacy", "withdrawal", "cancel", "reviews"] as const;
export type Route = (typeof ROUTES)[number];
/** A show's own page (the festival's too). */
export const SHOW_PREFIX = "show:";
/** A show's page, at its "About the night". */
export const ABOUT_PREFIX = "about:";
/** One of the venue's pages, by its address (the kit's `page:` kind). */
export const PAGE_PREFIX = "page:";
export type RouteId = Route | `show:${string}` | `about:${string}` | `page:${string}`;

export type RouteMove =
  | { kind: "home" }
  | { kind: "festival" }
  | { kind: "tickets" }
  | { kind: "show"; id: string; about: boolean }
  | { kind: "page"; address: string }
  | { kind: "venue"; sec: "getting" | "access" | "policies" }
  | { kind: "legal"; page: "legal-notice" | "terms" | "privacy" | "withdrawal" }
  | { kind: "cancel" }
  | { kind: "reviews" };

/** Where a route id goes; null for no route of the page's. */
export function routeOf(to: string): RouteMove | null {
  if (to.startsWith(PAGE_PREFIX)) {
    const address = to.slice(PAGE_PREFIX.length);
    return PAGE_ADDRESS.test(address) ? { kind: "page", address } : null;
  }
  for (const [prefix, about] of [[SHOW_PREFIX, false], [ABOUT_PREFIX, true]] as const) {
    if (to.startsWith(prefix)) {
      const id = to.slice(prefix.length);
      return id === "" ? null : { kind: "show", id, about };
    }
  }
  switch (to) {
    case "home":
    case "festival":
    case "tickets":
      return { kind: to };
    case "getting-there":
      return { kind: "venue", sec: "getting" };
    case "accessibility":
      return { kind: "venue", sec: "access" };
    case "policies":
      return { kind: "venue", sec: "policies" };
    case "legal-notice":
    case "terms":
    case "privacy":
    case "withdrawal":
      return { kind: "legal", page: to };
    case "cancel":
      return { kind: "cancel" };
    case "reviews":
      return { kind: "reviews" };
    default:
      return null;
  }
}

/** A show's id as its route carries it: the venue's ids are numbers or strings, a route's are words. */
export const showRoute = (id: string | number): RouteId => `${SHOW_PREFIX}${String(id)}`;
export const aboutRoute = (id: string | number): RouteId => `${ABOUT_PREFIX}${String(id)}`;
/** One of the venue's pages by its address: a route id only for an address the pages' rule takes. */
export const pageRoute = (address: string): RouteId | null => (PAGE_ADDRESS.test(address) ? `${PAGE_PREFIX}${address}` : null);
