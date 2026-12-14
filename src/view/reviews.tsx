/**
 * The audience site's side of the reviews module: its words, What's on's block, a show's block, the full reviews page
 * (`/reviews`) and the review e-mail's page (`/review#<token>`).
 *
 * The module is the same in every app (`../reviews-module/`); what is the venue's is here: the words (written out
 * sentence by sentence, so the word files know where each is shown) and the parts' places. What's on and the reviews
 * page sit outside the skin's slots, so each is drawn in the page's own width. The review e-mail's page is the page's
 * `<main>` itself (the module draws it, with the site's skip-link id), never one inside another. The module's numbers
 * and dates are written as the rest of the site writes them (`intlTag`: Latin digits in Arabic).
 */
import { intlTag } from "../app/fmt.ts";
import type { ReviewVals } from "../app/vals/reviews.ts";
import { tr } from "../i18n/tr.ts";
import { ReviewForm, reviewLinkFromHash, ReviewsBlock, ReviewsPage, type RvKey, type RvWords } from "../reviews-module/index.ts";

import "../reviews-module/reviews.css";

type Params = Record<string, string | number>;

/**
 * Each of the module's words, in the venue's sentences. A counted word picks its plural form by the count, and shows
 * it as every plural on the site does (`tr`'s `{n}`).
 */
export const RV_WORDS: Record<RvKey, (p: Params) => string> = {
  "block.title": () => tr("Reviews"),
  "block.count": (p) => tr("{n} review|{n} reviews", p),
  "block.seeAll": (p) => tr("See the review|See all {n} reviews", p),
  "stars.label": (p) => tr("{n} out of 5 stars", p),
  "stars.count": (p) => tr("{n} star|{n} stars", p),
  "page.title": () => tr("Reviews of our shows"),
  "page.stars": () => tr("Stars"),
  "page.allStars": () => tr("All stars"),
  "page.thing": () => tr("Show"),
  "page.allThings": () => tr("Every show"),
  "page.noMatch": () => tr("No reviews match."),
  "page.newer": () => tr("Newer"),
  "page.takenDown": () => tr("We take a review down only if it is abusive, names someone who isn't on our team, isn't about us, looks fake, or its author asks. Never for its stars."),
  "page.older": () => tr("Older"),
  "page.pages": () => tr("Pages of reviews"),
  "page.pageN": (p) => tr("Page {n}", p),
  "page.shown": (p) => tr("{n} review|{n} reviews", p),
  "card.reply": (p) => tr("Reply from {business}", p),
  "form.title": () => tr("How was the show?"),
  "form.rating": () => tr("Your rating"),
  "form.star": (p) => tr("{n} star|{n} stars", p),
  "form.errStars": () => tr("Choose how many stars."),
  "form.titleLabel": () => tr("Title (optional)"),
  "form.body": () => tr("Your review (optional)"),
  "form.errAddress": () => tr("Please take out the web or e-mail address. Reviews are plain words."),
  "form.shownAs": () => tr("Shown as"),
  "form.promisePrivate": () => tr("Only our team will read this. It won't go on our site."),
  "form.promiseChecked": (p) => tr("We read every review first. If it goes on our site, it shows as “{name}”.", p),
  "form.send": () => tr("Send review"),
  "form.failed": () => tr("That didn't go through. Try again in a moment."),
  "form.takeDown": (p) => tr("Want it taken down later? Write to {email}.", p),
  "thanks.title": () => tr("Thank you for your review"),
  "thanks.elsewhere": () => tr("Review us on another site too"),
  "thanks.back": () => tr("Back to what's on"),
  "already.title": () => tr("You have already reviewed this order"),
  "expired.title": () => tr("This review link no longer works"),
  loading: () => tr("Loading"),
};

/** The module's words: a count picks the plural form (`tr` reads it as `n`). */
export const rvWords: RvWords = (key, vars, count) => RV_WORDS[key](count === undefined ? { ...(vars ?? {}) } : { ...(vars ?? {}), n: count });

/** The one true line on how the venue's reviews are checked (German unfair-competition law asks a site to say how its reviews are checked). */
const howChecked = () => tr("From buyers whose ticket was scanned at our door, each sent from their own order's e-mail.");
const aBuyer = () => tr("A buyer");

/** A module link inside the site: the reviews page, else What's on. */
const goTo = (rv: ReviewVals, about: string | null) => (href: string) => (new URL(href, "https://x.invalid/").pathname.endsWith("/reviews") ? rv.goAll(about) : rv.goHome());

/** A block of reviews (What's on's, about the venue; a show's, about it): nothing until there is one published. */
export function ReviewsBand({ rv, about, lang, pad, gap = false }: { rv: ReviewVals; about: string | null; lang: string; pad: string; /** A space above it, only once it draws a review (`audience.css`). */ gap?: boolean }) {
  if (!rv.on || rv.source === null) return null;
  return (
    <div className={gap ? "wv-rv wv-rv--gap" : "wv-rv"} style={{ maxWidth: 1280, width: "100%", marginInline: "auto", paddingInline: pad }}>
      <ReviewsBlock source={rv.source} about={about} words={rvWords} locale={intlTag(lang)} howChecked={howChecked()} fallbackName={aBuyer()} business={rv.business} allHref="reviews" go={goTo(rv, about)} id={about === null ? "reviews" : `reviews-${about}`} />
    </div>
  );
}

/** `/reviews`: every published review of the venue's shows, one show's chosen from a show's "See all". */
export function ReviewsScreen({ rv, lang, pad }: { rv: ReviewVals; lang: string; pad: string }) {
  if (!rv.on || rv.source === null) return null;
  return (
    <div className="wv-screen wv-rv" style={{ maxWidth: 1080, width: "100%", marginInline: "auto", padding: `40px ${pad} 56px` }}>
      <ReviewsPage source={rv.source} words={rvWords} locale={intlTag(lang)} things={rv.things} howChecked={howChecked()} fallbackName={aBuyer()} business={rv.business} about={rv.about} />
    </div>
  );
}

/** `/review#<token>&star=4`: the review e-mail's link, the page's `<main>`. Nothing is saved until it is sent (mail scanners follow links). */
export function ReviewLinkScreen({ rv, mainId, pad }: { rv: ReviewVals; mainId: string; pad: string }) {
  const { star } = reviewLinkFromHash(rv.hash);
  return (
    <div className="wv-rv" style={{ flex: "1 0 auto", display: "flex", flexDirection: "column", width: "100%", maxWidth: 720, marginInline: "auto", padding: `40px ${pad} 56px` }}>
      <ReviewForm load={rv.load} send={rv.send} words={rvWords} promise={rv.promise} fallbackName={aBuyer()} contactEmail={rv.contactEmail} elsewhere={rv.elsewhere} homeHref="./" go={() => rv.goHome()} chosen={star} mainId={mainId} />
    </div>
  );
}

