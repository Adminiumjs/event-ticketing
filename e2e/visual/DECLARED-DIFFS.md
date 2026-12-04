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
