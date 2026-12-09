/**
 * ONE OF THE VENUE'S PAGES, AT `/pages/<address>`, inside the site's own
 * header and footer, with the legal band under them, and in the skin it
 * wears: a free screen (`page`).
 *
 * A Landing page the owner made with Adminium's Landing pages and switched
 * live, as Adminium serves it to this install (`_pages/`, the add-on
 * attached and switched on; `../app/pages.ts`) in the site page format, or
 * version 1 from a server without sites, drawn by the skin kit's page
 * renderer; where there is none at that address, the worn skin package's own
 * page of that address; else the site's own "This page doesn't exist". A
 * draft, a page switched off and a page nobody made are the same answer. The
 * Landing page wins an address both have: the owner switches it off to show
 * the skin's. The kit checks every document again before it draws it, draws
 * text as text, and takes pictures and links only through the site
 * (`pictureUrl`, `SkinLink`). With no Landing pages add-on the screen is the
 * not-found page.
 *
 * While it shows, the tab names the page (`../app/title.ts`) and the
 * document's description is the page's own.
 */
import { shopPageHead } from "@adminiumjs/skin-kit";
import { PageView, SkinPage } from "@adminiumjs/skin-kit/react";
import "@adminiumjs/skin-kit/page.css";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Coffee,
  Gift,
  Heart,
  House,
  Info,
  Leaf,
  Lock,
  Mail,
  MapPin,
  Menu,
  Move,
  Music,
  Phone,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  ThumbsUp,
  Truck,
  Users,
  Utensils,
  VolumeX,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, type ReactNode } from "react";

import { describePage, ownerPages, skinPageShown, type PageEntry, type ServedPage } from "../app/pages.ts";
import { tr } from "../i18n/tr.ts";
import { PAGE_ADDRESS } from "../surface-nav.ts";
import { OwnPagesContext } from "./skin/context.ts";
import { SKIN, SkinLink } from "./skin/kit.tsx";
import { pageRoute } from "./skin/routes.ts";

/** A page's icons: the site format's closed list (the Landing pages' twenty and its own), each one of Lucide's. */
const PAGE_ICONS: Readonly<Record<string, LucideIcon>> = {
  check: Check,
  star: Star,
  heart: Heart,
  "shield-check": ShieldCheck,
  clock: Clock,
  calendar: Calendar,
  "map-pin": MapPin,
  phone: Phone,
  mail: Mail,
  truck: Truck,
  leaf: Leaf,
  sparkles: Sparkles,
  zap: Zap,
  wind: Wind,
  "volume-x": VolumeX,
  move: Move,
  users: Users,
  wrench: Wrench,
  "thumbs-up": ThumbsUp,
  lock: Lock,
  // The site format's own, after the Landing pages' twenty.
  "arrow-right": ArrowRight,
  "arrow-left": ArrowLeft,
  "chevron-right": ChevronRight,
  menu: Menu,
  search: Search,
  "shopping-bag": ShoppingBag,
  utensils: Utensils,
  coffee: Coffee,
  scissors: Scissors,
  camera: Camera,
  music: Music,
  gift: Gift,
  home: House,
  info: Info,
};

function pageIcon(name: string, className: string | undefined): ReactNode {
  const Drawn = Object.hasOwn(PAGE_ICONS, name) ? PAGE_ICONS[name] : undefined;
  return Drawn === undefined ? null : (
    <span className={className}>
      <Drawn size={20} aria-hidden="true" />
    </span>
  );
}

/** A picture's address as the read gave it (its `file`): only a path on this site, which the kit checks again. */
const sitePath = (file: string): string | null => (file.startsWith("/") && !file.startsWith("//") && !file.includes("\\") ? file : null);

/**
 * Gives the nav and the footer the venue's pages: the live Landing pages, then the worn skin package's own at any
 * other address. Drawn below the skin's provider (the kit's `usePages` reads it). `none` behind a customer surface's
 * gate: the site names no page there.
 */
export function OwnPagesGiver({ landing, none = false, children }: { landing: readonly PageEntry[]; none?: boolean; children: ReactNode }): ReactNode {
  const skin = SKIN.usePages();
  const pages = useMemo(() => (none ? [] : ownerPages(landing, skin)), [landing, skin, none]);
  return <OwnPagesContext.Provider value={pages}>{children}</OwnPagesContext.Provider>;
}

export function OwnerPage({ address, read, notFound }: { address: string; read: ServedPage | null | undefined; notFound: ReactNode }): ReactNode {
  const skinPages = SKIN.usePages();
  const skinPage = read === null ? (skinPages.find((p) => p.address === address) ?? null) : null;
  // Before the tab's title is written (the root's layout effect runs after this one): the skin's page's title.
  useLayoutEffect(() => {
    skinPageShown.title = skinPage?.title ?? null;
    return () => {
      skinPageShown.title = null;
    };
  }, [skinPage]);
  // The page's own description while it shows (a Landing page's; a skin's page carries one too, the kit reads it).
  const description = read === undefined || read === null ? null : (shopPageHead(read)?.description ?? null);
  useEffect(() => (description === null || description === "" ? undefined : describePage(document, description)), [description]);

  if (read === undefined) {
    return (
      <section className="wv-owner-page" aria-busy="true">
        <span className="wv-sr">{tr("Loading the page")}</span>
        <div className="wv-owner-page-wait" />
      </section>
    );
  }
  if (read === null) {
    // No Landing page here: the worn skin package's own page of this address, if it has one; else the 404.
    if (skinPage === null) return notFound;
    return (
      <section className="wv-owner-page">
        <SkinPage address={address} fallback={notFound} />
      </section>
    );
  }
  return (
    <section className="wv-owner-page">
      <PageView
        page={read}
        kind="served"
        pictureUrl={sitePath}
        // Another page by its address, followed by the site's own navigation.
        pageRoute={(key) => (PAGE_ADDRESS.test(key) ? pageRoute(key) : null)}
        renderLink={(props) => <SkinLink {...props} />}
        renderIcon={pageIcon}
        fallback={notFound}
      />
    </section>
  );
}
