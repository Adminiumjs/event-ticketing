/**
 * The venue's legal parts on the audience site (product research, not legal advice).
 *
 *   - THE TEXTS are the venue's own, kept by Adminium for this install (0.3.86+): a legal notice, a privacy notice and
 *     the venue's terms, each drawn through legal-kit's small Markdown as text, never as HTML.
 *   - THE WITHDRAWAL INFORMATION is the law's own text for a course or training (`../legal/texts.ts`, with the venue's
 *     name, address and e-mail in it), and the model form after it as the app's own block: a page of its own while
 *     the site shows the EU's consumer parts and the venue sells a course (a show marked as one).
 *   - "CANCEL A CONTRACT" (section 356a BGB) on the same terms: the declaration, typed and confirmed in two steps.
 *   - THE BAND, after the footer on every audience screen and above the phone's tab bar, never in a slot, links only
 *     the pages the venue has written (an empty page is never linked; Studio tells the owner what is missing), then
 *     the withdrawal information and "Cancel a contract" where they apply. Nothing to link: no band at all.
 *   - HOW THE CONTRACT IS MADE (legal-kit's `contractSteps`, kind `order`): folded above the total before every
 *     contract button, and open on the terms page, from the venue's own facts only: it keeps every order, every
 *     order is confirmed by e-mail with the terms in it, My tickets where the venue keeps accounts, the site's
 *     languages, and no code of conduct.
 *   - THE VERSION a buyer was shown goes with their order (`buyer.ts`), only where the install takes one.
 */
import { contractSteps, kitSetIn, parse, WITHDRAWAL_BUTTONS, type Block, type ContractSteps, type Locale } from "@adminiumjs/legal-kit";
import { labels } from "@adminiumjs/legal-kit/manifest";

import { NO_LEGAL, type LegalKind, type LegalTexts } from "../data/wire.ts";
import { legalWritten, locale } from "../i18n/tr.ts";
import { LOCALE_TAGS } from "../i18n/locales.ts";
import type { World } from "./world.ts";

/** A legal page's address after `legal/`, and the route id a skin's link names it by. */
export const LEGAL_PAGES = ["legal-notice", "terms", "privacy", "withdrawal"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];

/** Where `legal/<page>` points: the kind of text the venue writes, or the law's own withdrawal information. */
export const KIND_OF: Record<LegalPage, LegalKind | null> = { "legal-notice": "legal_notice", terms: "terms", privacy: "privacy", withdrawal: null };

/** "Cancel a contract": its address under the site (and its route id). */
export const CANCEL_PATH = "cancel";

export const isLegalPage = (page: string | null | undefined): page is LegalPage => page !== null && page !== undefined && (LEGAL_PAGES as readonly string[]).includes(page);

/** The page `legal/<page>` names, or null (one segment, one of the four). */
export function legalPageOf(path: string): LegalPage | null {
  const m = /^legal\/([^/]+)$/.exec(path.replace(/^\/+|\/+$/g, ""));
  return m !== null && isLegalPage(m[1]) ? m[1] : null;
}

const LABEL_OF = { "legal-notice": "legalNotice", terms: "terms", privacy: "privacy", withdrawal: "withdrawalInfo" } as const;

/** The page's language as the kit knows it (one of the eight; else US English). */
export const kitLocale = (): Locale => ((LOCALE_TAGS as readonly string[]).includes(locale()) ? locale() : "en-US") as Locale;

/** A page's name, in the reader's language: the same words as Adminium's Studio (the legal kit's). */
export function pageName(page: LegalPage): string {
  const words = labels(LABEL_OF[page]);
  return words[kitLocale()] ?? words["en-US"];
}

/**
 * "Cancel a contract", the law's locked words (the legal kit's), in the reader's language; in a language the server
 * added, the words written there for the kit, else the kit's English.
 */
export const cancelName = (): string => kitSetIn(WITHDRAWAL_BUTTONS, "withdrawalButtons", locale(), legalWritten()).start;
/** The second step's press: "Confirm the cancellation", locked likewise. */
export const confirmCancelName = (): string => kitSetIn(WITHDRAWAL_BUTTONS, "withdrawalButtons", locale(), legalWritten()).confirm;

/** Whether the venue has written the text a page shows (the withdrawal information is the law's, always there). */
export const written = (legal: LegalTexts, page: LegalPage): boolean => {
  const kind = KIND_OF[page];
  return kind === null ? true : (legal.texts[kind] ?? "").trim() !== "";
};

/** Whether the venue sells a course or training: a show it marked as one is listed. */
export const sellsCourses = (w: World | null): boolean => w !== null && w.shows.some((show) => show.training);

/**
 * Whether the withdrawal information and "Cancel a contract" are offered: while the site shows the EU's consumer
 * parts and the venue sells a course or training, whose buyers keep the 14-day right. A ticket for an event on a
 * set date carries none, so a venue that sells only those offers neither.
 */
export const withdrawOn = (w: World | null): boolean => w !== null && w.settings.euOn && sellsCourses(w);

/** One link of the band: a legal page, or "Cancel a contract". */
export interface BandLink {
  to: LegalPage | typeof CANCEL_PATH;
  label: string;
}

/** The band's links, in its order: each page only once it is written, then the withdrawal pair where it applies. */
export function bandLinks(w: World | null): BandLink[] {
  const legal = w?.legal ?? NO_LEGAL;
  const pages: BandLink[] = (["legal-notice", "terms", "privacy"] as const).filter((page) => written(legal, page)).map((page) => ({ to: page, label: pageName(page) }));
  if (withdrawOn(w)) pages.push({ to: "withdrawal", label: pageName("withdrawal") }, { to: CANCEL_PATH, label: cancelName() });
  return pages;
}

/** The facts the venue gives `contractSteps`, and nothing it cannot stand behind. */
export interface OrderFacts {
  /** Where a buyer sees their orders later: "My tickets", at its address when the page has one; null without accounts. */
  page: { name: string; href?: string } | null;
}

/**
 * "How your contract is made" for an order, in the page's language: the kit's steps for an order, the press of "Order
 * and pay", the e-mail confirming it (every priced order is confirmed by e-mail, its terms in it); the venue keeps
 * every order; the site's languages; no code of conduct.
 */
export function stepsFor(facts: OrderFacts): ContractSteps {
  return contractSteps("order", kitLocale(), {
    stored: true,
    email: true,
    ...(facts.page === null ? {} : { page: facts.page }),
    languages: LOCALE_TAGS as readonly Locale[],
    codes: [],
  });
}

/** The address of a page under the site's mount, as a full address, or none outside a browser or the site. */
export function siteHref(path: string): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const base = `${window.location.origin}${import.meta.env.BASE_URL ?? "/"}`;
    return new URL(path, base.endsWith("/") ? base : `${base}/`).href;
  } catch {
    return undefined;
  }
}

/** A text the venue wrote, as blocks; empty for none. */
export const blocksOf = (text: string | undefined): Block[] => parse(text ?? "");
