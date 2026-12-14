# Declared diffs: what the skin seam moved on purpose

The baselines under `__screenshots__/linux/` are Event Ticketing's audience
side as it is in 0.2.8 (the default look, "Venue"). A later step that moves
pixels on purpose is listed here, with what moved and why; a state not listed
as moved must still match its baseline. Linux baselines are made again in the
Playwright image (`mcr.microsoft.com/playwright:v1.62.1-noble`) only for the
steps below.

## 1. The skin seam: no pixel moved

The audience side moved onto the shared token set (`src/app/tokens.css`): the
colours the root's style attribute was written with from script (`palette()`)
are the same values read from the sheet, and every radius, type size, weight,
face and colour of the audience screens' inline styles, `wave.css` and the
values bags reads a token (`src/app/sheets.test.ts` guards it). One literal,
one name, the same value: a size or corner off a step is the step plus an
offset (`calc(var(--text-xs) + 0.5px)`, `calc(var(--radius-control) - 3px)`),
so no two values were merged. Proven on the Mac with a zero-tolerance compare
against the A0 baselines (`maxDiffPixels: 0`, `threshold: 0`): 120 of 123
identical, three differing in 2–44 pixels by 1/255 (anti-aliasing at a
field's rounded corner: `checkout-names-refused`, `checkout-training-open`,
`checkout-refused--light-390-ar-EG`). No baseline was remade for it.

## 2. The default look's AA fixes (ruled for the skin seam): 107 states moved

| Where | Was | Now | Ratio |
|---|---|---|---|
| A control's edge: the text fields and the note, a sheet's fields, the outlined buttons (`btnG`, `btnS`: "About the night", "Remind me", More, a sheet's second press…), the ticket stepper, the pay choices' cards and their radio rings when off, the questions' answer choices, the opt-in and early-start ticks, the sign-in code boxes, the filter chips when off, the calendar's and the door ticket's previous/next buttons | `--border-strong` `#e2e2e8` / white 13% | `--border-control` `#84848f` / `#8b8b96` | 1.14–1.29 → 3.28–3.70 (light); 1.38–1.51 → 4.57–5.87 (dark) |
| A danger button's words (a sheet's "Delete my details", in the dark theme) | white on `#ff6b6b`, 3.0:1 | `#0f0f14` (`--wv-on-danger`) | 6.3:1; drawn by no state shot in dark, so no pixel moved for it |

The accent (magenta `#a21caf`, dark `#e08bea`) reads as words on every ground
and on its own tint in both themes (4.79:1 at the least, light on
`--surface-3`'s tint), so it is kept as it is; `tokens.test.ts` holds it.
Kept on `--border-strong` (not controls, or their words name them): cards,
the hero's room and age pills, a card's room and age chips, dashed empty
states, the sheet's drag handle, a ticket's tear line, the carousel's dots.
The box office borrows the same shared styles (`btnG`, `btnS`, `fld`), so
its fields and outlined buttons gain the same edge (no baselines there).

A zero-tolerance compare: 107 of 123 states moved (every state with one of
those controls on screen); the 16 that did not: `checkout-refused` (1280:
both fields show the error edge), the three `confirm` shots, `event-low-stock`
(390), `going-cancelled`, `going-online` (390), `going-past`, `going-released`,
both `not-found`, both `offer`, both `venue-getting` and `venue-policies`.
Axe stays green on every state (no `ALLOWED` entry was for the look). The
107 Linux baselines are remade for it (in the Playwright image).

## 3. The contract button is the skin kit's locked one: 22 states moved

Both presses that make an order with a duty to pay (checkout's "Order and
pay" for a priced order, every way to pay, and the press again after a price,
a code or the last tickets moved; the confirm page's press that makes a
bank-transfer order) are the kit's `ContractButton` (`kit-contract`,
`data-kit-contract`), laid out by `src/view/audience.css` (`wv-contract--full`,
`--start`), its words the legal kit's (`buttonWords("order", …)`), never the
amount. A free order's "Get my tickets" makes no duty to pay and keeps the
venue's own button. What moved, against section 2's baselines:

- the words' letter-spacing: the venue's main press drew them at `-.01em`; the
  kit's lock sets `letter-spacing: normal`, so "Order and pay" is a little
  wider (every state that shows the button);
- the confirm page's English words: "Confirm and pay" is now the legal kit's
  "Order and pay" (German was already "Zahlungspflichtig bestellen");
- the Arabic words: the legal kit's "اطلب مع الالتزام بالدفع" in place of the
  venue's own translation;
- the press's focus ring is the kit's (an outline in the button's colour), not
  the page's two-tone shadow (no state is shot with it focused).

A zero-tolerance compare: 22 of 123 states moved: `checkout-now` ×6,
`checkout-door` ×4, `checkout-training` ×4, `checkout-training-refused` ×2,
`checkout-transfer` ×2, `confirm` ×3, and `signin-refused` (1280, a raster
flake: nothing of the button is on it). The 22 Linux baselines are remade for
it (with section 2's, in the Playwright image).

## 4. The slots and their hosts: no move

The header, the footer, What's on's hero and its four lists (this week, on
sale soon, coming up, just announced) and a show's card in each are slots
(`src/view/skin/`), each drawn by the venue's own look ("Venue",
`venue.tsx`) from its props, element for element and style for style (the
same inline declarations on the same tokens); the nav, the theme switch, the
account and "Remind me" are hosts (`hosts.tsx`). The filters, the calendar
and the festival band stay the venue's own blocks; rules screens draw only the
header and the footer, and every state now checks that no slot sits in a rules
screen's main and that every contract button is the kit's, outside every slot.
A zero-tolerance compare against section 3's baselines: 120 of 123 identical,
three differing in 10–44 pixels by 1/255 at a field's rounded corner
(`checkout-names-refused`, `checkout-training-open`, `checkout-signed-in`, all
at 1280; the first two are section 1's). No baseline remade for it.

## 5. Browser keys per install, the faces' licences, the venue's own look: no move

The names the app keeps in the browser carry the install on a shared host
(`src/browser-keys.ts`); every build ships the OFL texts of its faces; the
settings row's logo, tagline and accent pair are drawn by the header slot and
held to AA (`src/app/brand.ts`). The demo sets none of them, so the site is
the venue's own. A zero-tolerance compare: identical but for section 4's
1/255 raster pixels. No baseline remade for it.

## 6. The door ticket: a friend's ticket and the card's screen show a ticket

"Show ticket" on a ticket a friend sent opened nothing (it asked for order
-1, which no buyer has), and the demo card's "Ticket at the door" screen did
the same. A friend's ticket is now shown from the show's held tickets; the
card opens Mia's first ticket for a show still to come. The door ticket's
sideways scroller is a focusable region named "Tickets", so a keyboard can
scroll it: the `scrollable-region-focusable` entry for `doormode` left the
allow-list. No state shot moved (`doormode` presses "Show ticket" on Mia's
own order, as before).

## Linux baselines remade (sections 2 and 3)

Made in the Playwright image on the PC with a zero-tolerance run that rewrote
every shot differing at all (109), then only the declared ones kept: 108 Linux
baselines remade (section 2's and section 3's states that moved on Linux).
Not taken: `checkout-refused--light-1280-en-US` (10 pixels at 1/255, raster
noise). Declared on the Mac but identical on Linux: `checkout-refused--light-390-ar-EG`
and `signin-refused--light-1280-en-US`.

## 7. The skin contract and the skin start-up: no move

The audience side speaks the skin contract 1.0 (`public/skin-contract.json`)
and wears an install's own skin through the kit's start-up when its served
config hands one (the demo never does). With none worn nothing is drawn
differently: the main gains an id and, on a rules screen, the kit's mark; the
page's scroller is the container the contract names (`venue`); the dark
theme's tokens are set on the page root only (no longer re-set on the venue's
inner root, where they outweighed a skin's), before the first paint; the
contract button reads the accent worn (the venue's own here); "Remind me"
belongs to an on-sale-soon card's entry only (the venue placed it there
alone). Mac run against section 6's baselines with this and section 8 in:
119 of 123 at the run's tolerance, the four others section 8's. No baseline
remade for it.

## 8. Words on the venue's pictures read at AA: four states remade

A new check in this spec (`words on pictures read at AA`) shoots every
element whose words sit over a picture twice, drawn and hidden, and measures
the ground under the words themselves (and 2px around them) against their
colour, the worst pixel too: what axe leaves "incomplete". It found two
failures in the default look; both are fixed by shading the art under the
words, and `PICTURE_ALLOWED` is empty, so every word on a picture must read
at AA from now on.

| Where | Was | Now | Ratio (Mac, worst pixel) |
|---|---|---|---|
| A poster's own title (What's on's hero and its on-sale-soon and just-announced cards, a show's "Other nights", the box office's posters): white-ish ink over the art and its big letter | the art's foot faded into its base colour, the big letter drawn above it | a shade laid over the art and its big letter, under the title: the base colour from the foot, at least 55% up to 46% of the height, clear at 72% (`Poster.shade`, `src/app/art.ts`) | "Low Ceiling: new material night" on a show's Other nights: 2.52 → 8.60 (large words, 3:1); every other titled poster 7.55+ |
| The festival band on What's on (its eyebrow, name and line reach the band's top on a phone) | over the dots, the fade covering the left only | the band's art veiled in its base colour, half over it all (`Poster.veil`) | at 390: eyebrow 2.62 → 5.78, name 2.52 → 5.62 (large), line 4.05 → 7.32; at 1280: 7.81, 6.78, 10.46 |

Moved at the run's tolerance, the same four on the Mac and on Linux, and
remade in the Playwright image (Linux, `--update-snapshots=changed` over the
whole spec, then a compare: 131 of 131) and on the Mac: `home` (light and dark 1280: the hero's poster, the band, the
cards, shot whole) and `event-low-stock` (1280 and 390: Cinder's Other
nights). The other home and event shots draw the same posters lower down,
outside the viewport, or move under the tolerance. The box office's posters
(the day's shows, the editor's) wear the same shade: no staff baselines.

## 9. The venue's legal texts (the legal wiring): 48 states moved, 24 added

The demo now keeps Waveform's sample legal texts (version 1, all three written, English samples saying so), so every
screen draws the **legal band** after the footer ("Legal notice · Terms and conditions · Privacy", outside every slot,
above the phone's tab bar); before every contract button stand **"How your contract is made"** (folded, the kit's
title) and **"Before you order, read: Terms and conditions · Privacy"**, just above the total; the English early-start
request is the legal kit's ("I ask you to start…", no longer "I expressly ask…").

| Moved | Why |
|---|---|
| `home` (light and dark 1280, shot whole) | the band at the foot: 59 px taller |
| `home-filter`, `venue-getting` (1280, 390 ar), `venue-policies`, `event-low-stock`, `checkout`, `checkout-refused`, `checkout-last`, `checkout-code-out`, `going-released`, `signin` (1280, 390), `signin-refused`, `signin-sent` (light, dark), `signin-expired`, `signin-mail-down`, `signin-too-many`, `signin-check-fails`, `tickets-signed-out`, `friend`, `offer`, `not-found` (1280, 390 ar) | a short page: the band comes into the viewport under the footer |
| `checkout-now` (×6), `checkout-door` (×4), `checkout-transfer` (×2), `checkout-mail`, `checkout-free`, `confirm` (×3) | the steps fold and the read line above the total (the button lower); the free checkout and the mail phase: the band under the footer |
| `checkout-training` (×4), `checkout-training-refused` (×2) | the above, and the early-start request's English words (390 ar/de: the fold only) |

Added (new states, baselines made): `band` (390, 390 ar), `legal-terms` (1280 light/dark, 390, 390 ar, 390 de),
`legal-terms-steps` (1280, 390), `legal-withdrawal` (1280, 390 de; `?training=on`), `checkout-steps-open` (1280,
390), `checkout-terms-moved` (1280, 390 ar: the demo card's "New terms are published", said above the hold),
`cancel` (1280, 390, 390 ar, 390 de), `cancel-refused` (1280, 390 ar), `cancel-check` (1280, 390), `cancel-done`.

`ALLOWED` 2 (the footer's 17 px e-mail link at 390) now also matches the selector axe gives it once the band's links
are on the page (`a[href="mailto:…"]`); no new violation.

Moved at the run's tolerance: 48 on Linux (remade in the Playwright image on the PC with `--update-snapshots=changed`,
then a compare: 155 of 155), the same 48 and `signin--light-390-en-US` on the Mac (its band edge under the tolerance
on Linux); the Mac's set remade and compared: 155 of 155. Axe: no new violation.

## 10. The phone's tab bar on the page's own ground: 57 phone shots moved under the tolerance, remade

The tab bar at the foot of every phone page was drawn on the bars' glass (`--hdr`, the page's ground at 86 % light,
84 % dark, blurred). Over a near-black poster scrolled under it, the glass composes to about `#d4d4d5` and the current
tab's words (the accent, 11.5 px) read 4.27:1 there (AA asks 4.5). The bar is now drawn on the page's own ground
(`--bg`, opaque, no blur): the current tab reads 5.86:1 light and 8.52:1 dark whatever scrolls under it (the
venue's `tokens.test.ts` holds the accent on every ground).

Every phone shot draws the bar, so its pixels moved where the page scrolled under it showed through the glass: at
zero tolerance 57 of the venue's 390 shots moved on Linux (each under the run's 0.2 % tolerance, so none failed;
on the Mac the same but `remind`): `band` (×2),
`cancel` (×3), `cancel-check`, `cancel-refused`, `checkout` (×2), `checkout-door` (×2), `checkout-mail`,
`checkout-now` (×4), `checkout-refused`, `checkout-signed-in`, `checkout-steps-open`, `checkout-terms-moved`,
`checkout-training` (×3), `checkout-training-refused`, `checkout-transfer`, `confirm` (×2), `event` (×2),
`event-low-stock`, `event-sold-out`, `festival` (×2), `friend`, `going` (×2), `going-online`, `going-transfer`,
`home` (×3), `home-calendar` (×3), `home-filter`, `legal-terms` (×3), `legal-terms-steps`, `legal-withdrawal`,
`not-found`, `offer`, `remind`, `signin` (×2), `tickets` (×2). The other 390 shots (dark ones over the dark page, the sheets
over it) did not move. Remade at zero tolerance so the baselines hold the new bar exactly: on Linux in the Playwright
image (`--update-snapshots=changed`, the venue's 390 states only), on the Mac the same. Two 1280 shots differed at
zero tolerance on the Mac only (`checkout-names-refused`, `signin-refused`: a raster flake A1 saw too) and were left
as they were.

## 11. Three built-in skins: Poster, Editorial, Afterhours (99 states added)

A venue may wear a built-in skin (Settings › Skin): Poster and Editorial (the family's, as every shop app wears them)
or Afterhours (Event Ticketing's own). Each draws the header, the footer, tonight's hero, the four lists and every
show's card its own way (`src/view/skins/family.tsx`, one markup, each skin's sheet), What's on's own blocks (the
kinds of night, the room and view switches, the festival band) and the phone's tab bar with its classes, and colours
every screen through its tokens; the rules screens are reached by its tokens only. The venue's own look ("Venue")
is unchanged: no state of its table moved by the skins (sections 1-10 hold).

Each skin's reduced table, `<skin>-<state>--…`, opened with `?skin=<id>`: What's on (1280 light and dark, shot whole;
390 light, dark and Arabic, standing in for the phone menu: the nav is the tab bar on every 390 shot), the calendar
(1280, dark 390), a kind of night chosen (390, dark 1280; Afterhours' lime chip keeps an edge in the words' colour),
the reminder's sheet, the page nobody found (1280, Arabic 390), the legal band (390); a show's page (1280, dark
390), a few left under Cinder's other nights, the festival (1280, dark 390), checkout held with the contract button
(1280, dark 390, **German 390**), a course's checkout, the order's page (1280, dark 390), the transfer's confirm
page, signing in (1280, dark 390), My tickets (1280, dark 390), the terms (1280, dark 390), the withdrawal
information, "Cancel a contract" (390). 33 a skin, 99 in all. Every one also asserts `html[data-skin]`, and each
contract button: the kit's class, outside every slot, never the amount, in the skin's accent, Manrope, 13 px
corners. Axe with contrast and target size on: no violation, `ALLOWED` unchanged.

Written on Linux in the Playwright image on the PC (`--update-snapshots=changed`: the 99 new ones, and none of the
147 the venue had moved past the tolerance; fetched back, the 147 byte-identical), on the Mac its own darwin copies.

## 12. The owner's theme over the skin and the box office's Skin pane (12 states added, none moved)

The owner may set a theme over the skin the site wears, in the box office's new Skin pane (a box office manager's):
the line under the name, the accent, a second accent, the page and surface grounds (each light and dark, held to AA
over the worn skin by the skin kit's hold), heading and text faces from the skin's own list, the corners, What's on's
sections in their own order (each shown or not), an announcement above the header (skin contract 1.2) and the
footer's own lines in the © line's place with links elsewhere. Every column is empty by default: the sample sets
none, so no state of sections 1-11 moved (the venue's 254 states compared unchanged on the Mac).

New states, opened with `?owner=on` (the sample's row with a teal accent, a cream page, serif headings, round
corners, the sections `hero,soon,week,coming,announced,-festival`, an announcement linking to My tickets, two footer
lines and an Instagram link): `owner-theme` (1280 light and dark, Arabic 390), `owner-theme-footer` (the footer,
1280), `owner-theme-rules` (My tickets under the announcement, 1280), and `<skin>-owner-theme` once in each built-in
skin (1280). The box office's pane, opened with `?side=box` (Priya, the demo's box office manager): `skin-pane`
(1280 light and dark), `skin-pane-invalid` (an accent typed as "navy": the field and the bar name it, "Make it live"
off) and `skin-preview` (Preview from the pane with Afterhours, a line and an announcement unsaved: the demo's own
audience side under the band "Preview: not live"). Each asserts what its state asserts elsewhere (contract buttons,
no slot in a rules screen's main); axe with contrast and target size on: no violation, `ALLOWED` unchanged.

## 13. The venue's pages at /pages/<address> (10 states added, none moved)

A venue whose install has Adminium's Landing pages add-on attached shows each live page at `/pages/<address>`,
drawn by the skin kit inside the site's header and footer, the legal band under them, in the skin it wears: the nav
names each page after the venue's places (a wide page), the footer's links end with them, and on a phone the tab bar
keeps the venue's three places, so the pages are in the footer there. A draft, a page switched off and an address
nobody made are the site's own "This page doesn't exist". The box office's Skin pane gains a Pages card (below the
footer's card, out of the pane's shots: `skin-pane` and `skin-pane-invalid` compared unchanged) and the
announcement's link may name a live page. The demo serves its pages only with `?pages=on` (the sample's install has
no Landing pages add-on), so no state of sections 1-12 moved.

New states, opened with `?pages=on` ("Our story" live, "Private hire" a draft): `owner-page` ("Our story" opened from
the header's nav at 1280 light and dark; by its address at 390 light and Arabic 390, the page in English left to
right inside the Arabic site), `owner-page-foot` (the footer at 390 naming the page above the tab bar),
`owner-page-draft` (the draft's address, 1280), `<skin>-owner-page` once in each built-in skin (1280, its nav
naming the page), and `skin-pane-pages` (the pane's Pages card with "Our story" and its address, 1280). The page
states are free screens (no rules mark on the main). Axe with contrast and target size on: no violation, `ALLOWED`
unchanged.

## 14. The customer surface's gate (13 states added, none moved)

One install can serve several customer surfaces (Adminium 0.3.83+): the venue's open site, one for signed-in guests,
one for the guests the venue invited, each on its own address, and the owner may switch one off. The site draws the
gate where Adminium keeps a visitor out: "This site is closed" (switched off), the venue's own sign-in with a word of
why above it (for signed-in or invited guests), or "This site is for invited guests" with who is signed in, "Write to
{venue}" and "Sign in with another address" (signed in, not on the list). Behind any gate the site names none of its
places (no nav, no tab bar on a phone), draws no announcement and no pages, and its footer links nothing the gate
keeps shut (its column of the venue's places is left out, in the venue's own footer and the skins'); the legal band,
the legal pages and "Cancel a contract" stay open, and so do the pages a buyer opens by a link of their own. The gate
is a rules screen (skin contract 1.2, edited in place while unreleased). The demo is one surface open to all unless
it is opened with `?surface=`, so no state of sections 1-13 moved.

New states: `gate-closed` (`?surface=closed`, with the Landing pages attached: 1280 light and dark, Arabic 390),
`gate-terms` (the terms page open behind the closed gate, 1280), `gate-sign-in` (`?surface=sign-in`, My tickets asked
for: the venue's sign-in with its why, 1280 and 390), `gate-not-member` (`?surface=invited`, someone else signed in,
1280), and in each built-in skin `<skin>-gate-closed` (1280) and `<skin>-gate-sign-in` (dark 390). Each is a rules
screen (no slot in its main). Axe with contrast and target size on: no violation, `ALLOWED` unchanged.

## 15. The venue's pages in the site format (Adminium 0.3.96, kit 1.3): 8 states moved, remade

Adminium 0.3.96 stores Landing pages in the site format, and kit 1.3 draws them with the site renderer
(`@adminiumjs/site`). The page keeps its words, order and places; what moved is the renderer's look: the hero is a
tinted panel holding the `h1` and its line, the "How we run the room" section sits on its own ground, and the
questions are cards. Only the states that draw an owner's page moved: `owner-page` (1280 light and dark, 390 light,
Arabic 390), `owner-page-foot` (390), and `<skin>-owner-page` in Afterhours, Editorial and Poster (1280). Remade in
the Playwright image from the published 0.3.96 kit; no other state moved.

## 16. Review requests (skin contract 1.5): 17 states added, 19 moved, remade

The venue's published reviews, kept by Forms & surveys, show on the site while its "Show reviews on the site" switch
is on (the default): a block of the venue's reviews at the end of What's on (stars, the bars, the newest reviews, the
line on how they are checked, "See all"), a show's own block at the end of its page (nothing, and no space, for a show
with none), and the reviews page at `/reviews` (a rules screen, skin contract 1.5). A review e-mail's link opens the
review page at `/review` (a rules screen). Checkout says the venue will ask, with the box to say no, only while the
venue asks (off in the demo's sample, so no checkout state moved). The demo carries six reviews of Paper Moons, the
sample's past show (four published, one waiting, one hidden).

Moved, only because What's on now ends with the venue's reviews block: `home` at 1280 light and dark (shot whole: the
page is taller) and the same in each built-in skin (Afterhours, Editorial, Poster); `band` at 390 (light and Arabic)
and in each skin (the band at the foot of What's on has the block above it); `home-filter` (1280 and 390),
`owner-theme-footer` (1280), `venue-getting` (1280 and Arabic 390) and `venue-policies` (1280), each scrolled to a part
at the foot of What's on with the block now in view. Nothing else in them moved; no other state moved.

New states: `home-reviews` (What's on's block at 390, light and Arabic), `reviews` (the reviews page: 1280 light, dark
and Arabic; 390 light, dark and Arabic), `review-link` (a review e-mail's page with its fourth star tapped: 1280 light
and dark; 390 light, dark and Arabic), `checkout-reviews` (the demo's venue asking: checkout's line and the box to say
no, 1280 and Arabic 390) and `box-reviews` (the box office's Reviews pane, the demo's manager: light and dark at 1280).
The module's "See all" link reads in the page's own colour, underlined (`src/view/audience.css`): its accent colour
fails AA on a light accent. Axe with contrast and target size on: no violation, `ALLOWED` unchanged.

## 17. The reviews' screenshot review: 2 states moved, 15 added, remade

Every new review screen is now seen at both widths, in both themes and in Arabic. Two fixes moved pixels:

- **Latin digits in the reviews.** The module wrote its figures and dates with `Intl` in the page's language, so the
  Arabic reviews mixed Arabic-Indic digits ("٤٫٣", "٢٠٢٦/٠٧/٢٧") with the Latin ones of the counts and every other
  figure on the site ("4 تقييمات", "56.00 US$"). The app hands the module its own `Intl` tag (`intlTag`,
  `src/app/fmt.ts`: `ar-EG-u-nu-latn`), as its own dates and money always were. Moved past the tolerance and remade:
  `reviews--light-390-ar-EG`, `home-reviews--light-390-ar-EG`. Moved under it and kept: `reviews--light-1280-ar-EG`,
  `band--light-390-ar-EG` (the digits only).
- **A buyer's words in the Arabic box office.** The Reviews pane drew a review's title, words and reply in the page's
  direction, so an English review's full stop stood at the start of its last line. They take their own direction
  (`dir="auto"`, the name and the show in `<bdi>`), as the site's cards do. No baseline had the Arabic pane.

New states: `home-reviews` dark 390; `event-reviews` (Paper Moons' page, its own block at the end: 1280 light and dark,
390 light, dark and Arabic); `checkout-reviews` dark 390; `box-reviews` 390 light and Arabic; `box-reviews-hide` (a
waiting review with Hide pressed: Forms & surveys' reasons and "never for its stars", 1280 and Arabic 390);
`box-order-told` (the box office's new order for a buyer the venue knows, "Told them about review e-mails" ticked
under the sentence to read out: 1280 light and dark, 390 light and Arabic). Axe with contrast and target size on: no
violation, `ALLOWED` unchanged.

## 18. How a review goes out, why one waits, Delete (Adminium 0.4.0-rc.6): 44 states moved, 5 added, remade

The demo now starts as a new install does (the app's settings seed): the venue asks buyers for a review, shows
reviews and publishes a new one at once, holding a flagged one. Its waiting review (Zeb L.'s, with a phone number in
it) is the one the filter held. What moved, past the tolerance, and why:

- **Checkout, because the venue now asks** (the seed, no longer off in the demo): checkout's line that the venue will
  ask, with the box to say no, sits in every checkout state that shows the ways to pay. `checkout-now` (1280 light and
  dark, 390 Arabic and German), `checkout-door` (1280 light and dark), `checkout-transfer`, `checkout-names-refused`,
  `checkout-steps-open`, `checkout-training` (1280, 390 Arabic and German), `checkout-training-open`,
  `checkout-training-refused` (1280, 390 Arabic), and each built-in skin's `checkout-now` (1280, 390 German) and
  `checkout-training` (1280): Afterhours, Editorial, Poster.
- **The reviews module's step 2.** The reviews page says the count once (no "4 reviews" over the list without a
  filter): `reviews` (1280 light, dark, Arabic; 390 light, dark, Arabic). The review page says what the venue's mode
  does with the review ("It goes on our site now, as …"), with the tick to show it and the name it shows with:
  `review-link` (1280 light and dark; 390 light, dark, Arabic). The module isolates a buyer's name and writes Latin
  digits itself (the app's own `intlTag` is gone): `band` 390 Arabic, `home-reviews` 390 Arabic, `event-reviews` 390
  Arabic.
- **The box office's Reviews pane**: how new reviews go out (three modes) in its settings card, the held review saying
  what the filter found, the intro saying what the mode does, and the old line about the public key gone (the switch
  now binds Adminium's read): `box-reviews` (1280 light and dark, 390 light and Arabic) and `box-reviews-hide` (1280,
  390 Arabic).

New states: `box-reviews-note` (an updated venue's one note offering to publish at once: 1280 light and dark, 390
Arabic) and `box-reviews-delete` (the pane as Adminium's own admin, with no role of the app's, Delete pressed on the
held review: the reasons and "This can't be undone": 1280 light, 390 Arabic). Axe with contrast and target size on:
no violation, `ALLOWED` unchanged.
