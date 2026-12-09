/**
 * THE VENUE'S LANDING PAGES, AS THE AUDIENCE SITE READS THEM: the pages its
 * owner made on the dashboard and switched live, which Adminium serves this
 * install beside the site (`_pages/`) while the Landing pages add-on is
 * attached and switched on. The site draws one at `/pages/<address>` inside
 * its own header and footer (`../view/OwnerPage.tsx`), and names them in its
 * nav and footer.
 *
 * Read as plain data, with the site's own cookies only: the list of the live
 * pages, and a page by its address, each asked for in the site page format
 * (`?v=2`; a server without sites reads that as nothing and sends version 1).
 * A draft, a page switched off and a page nobody made are one answer (none),
 * so a buyer can never tell them apart; no answer at all is none too. The kit
 * checks every page again before it draws it.
 *
 * Pure: the audience door, the box office's Skin pane and the demo all use it.
 */
import { PAGE_ADDRESS } from "../surface-nav.ts";

/** One of the venue's live Landing pages, as the list of them names it. */
export interface PageEntry {
  address: string;
  title: string;
  language: string;
}

/**
 * A live Landing page as a server without sites serves it (and every Adminium before 0.3.96): the skin kit's version 1
 * served page document (`{ v: 1, title, description, language?, picture?, blocks }`), each picture's `file` its
 * address on this site.
 */
export interface ServedPageV1 {
  v: 1;
  title: string;
  description: string;
  /** The language the page is written in (a BCP 47 tag), and so its direction. */
  language?: string;
  picture?: unknown;
  blocks: unknown[];
}

/**
 * A live Landing page in the site page format (Adminium 0.3.96 with sites, kit 1.3): a one-page site document, its
 * words by language, each picture's `src` its address on this site and each link to another page that page's address.
 * The kit reads the rest, and checks it, before drawing.
 */
export interface ServedSitePage {
  v: 2;
  rev?: number;
  defaultLanguage: string;
  languages: string[];
  /** The one page. */
  pages: unknown[];
  words: Record<string, Record<string, string>>;
}

/** A live Landing page as the site's own read serves it: the site format, or version 1 where the server still serves that. */
export type ServedPage = ServedPageV1 | ServedSitePage;

/** Where this install's live Landing pages are read, while Adminium serves any to it (the config's `pages`). */
export interface PagesAt {
  base: string;
  list: string;
}

/** A path on this site (`/…`, never `//…`): the only place the site reads its Landing pages from. */
const SITE_PATH = /^\/(?!\/)[^\s?#]*$/;
/** The list's path, which names the site format (`?v=2`) on a server with sites. */
const LIST_PATH = /^\/(?!\/)[^\s?#]*(?:\?v=2)?$/;

/**
 * The config's `pages` entry: two paths on this site, the folder and its list; null for anything else. The site asks
 * for it in the site format (`?pages=2`); a server with sites names it only then.
 */
export function pagesOf(value: unknown): PagesAt | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { base, list } = value as Record<string, unknown>;
  if (typeof base !== "string" || typeof list !== "string" || !SITE_PATH.test(base) || !base.endsWith("/") || !LIST_PATH.test(list)) return null;
  return { base, list };
}

/** One entry of the pages list, or nothing for one that isn't. */
export function pageEntry(value: unknown): PageEntry[] {
  if (value === null || typeof value !== "object") return [];
  const { address, title, language } = value as Record<string, unknown>;
  if (typeof address !== "string" || !PAGE_ADDRESS.test(address) || typeof title !== "string" || title.trim() === "") return [];
  return [{ address, title: title.trim(), language: typeof language === "string" ? language : "" }];
}

/**
 * A served page as the site reads it, or null for anything else: a one-page site document (the site format, asked for
 * with `?v=2`), or the kit's version 1 document, which a server without sites still sends. The kit checks the rest.
 */
export function servedPage(value: unknown): ServedPage | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const doc = value as Record<string, unknown>;
  if (doc["v"] === 2) {
    const { defaultLanguage, languages, pages, words } = doc;
    if (typeof defaultLanguage !== "string" || !Array.isArray(languages) || !Array.isArray(pages) || pages.length !== 1) return null;
    if (words === null || typeof words !== "object" || Array.isArray(words)) return null;
    return doc as unknown as ServedPage;
  }
  if (doc["v"] !== 1 || typeof doc["title"] !== "string" || typeof doc["description"] !== "string" || !Array.isArray(doc["blocks"])) return null;
  if (doc["language"] !== undefined && typeof doc["language"] !== "string") return null;
  return doc as unknown as ServedPage;
}

/**
 * The venue's pages the site may show: read from where the config says, with the site's own cookies, never cached. A
 * page is asked for in the site format (`?v=2`).
 */
export function readPages(at: PagesAt, fetchImpl: typeof fetch): { list(): Promise<PageEntry[]>; page(address: string): Promise<ServedPage | null> } {
  const get = (url: string) => fetchImpl(url, { credentials: "same-origin", cache: "no-store" });
  return {
    list: async () => {
      try {
        const res = await get(at.list);
        if (!res.ok) return [];
        const doc = (await res.json()) as { pages?: unknown };
        return Array.isArray(doc.pages) ? doc.pages.flatMap(pageEntry) : [];
      } catch {
        return [];
      }
    },
    page: async (address) => {
      if (!PAGE_ADDRESS.test(address)) return null;
      try {
        const res = await get(`${at.base}${encodeURIComponent(address)}?v=2`);
        if (!res.ok) return null;
        return servedPage(await res.json());
      } catch {
        return null;
      }
    },
  };
}

/** The pages the nav and the footer name: the live Landing pages in Adminium's order, then a skin's own at any other address. */
export function ownerPages(landing: readonly PageEntry[], skin: readonly { address: string; title: string }[]): { address: string; title: string }[] {
  const made = new Set(landing.map((p) => p.address));
  return [...landing.map(({ address, title }) => ({ address, title })), ...skin.filter((p) => !made.has(p.address))];
}

/**
 * The page's own description, as the tab shows the page: the `description` meta of the document while the page is
 * on screen, the one before it put back after. Search engines and link previews read the page's own address under
 * `/x/pages/` (Adminium writes its title and sharing preview there); a crawler that runs the site's script reads
 * these.
 */
export function describePage(doc: Document, description: string): () => void {
  let meta = doc.head.querySelector<HTMLMetaElement>('meta[name="description"]');
  const made = meta === null;
  if (meta === null) {
    meta = doc.createElement("meta");
    meta.name = "description";
    doc.head.append(meta);
  }
  const before = meta.content;
  meta.content = description;
  const held = meta;
  return () => {
    if (made) held.remove();
    else held.content = before;
  };
}

/**
 * The title of the worn skin package's own page on screen, for the tab (`title.ts`): set by the page screen as it
 * draws one (`../view/OwnerPage.tsx`), null otherwise. A Landing page's title is its read's.
 */
export const skinPageShown: { title: string | null } = { title: null };
