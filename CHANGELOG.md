# Changelog

## 0.2.14 (December 2026)

How a review goes out, and why one waits. It needs **Adminium 0.4.0-rc.8 or later** (0.2.13 needed 0.3.99): update
Adminium first. It updates a venue on 0.2.13 in place and keeps every row: asking stays as the venue left it, every
review from before stays as it is, and every new review is still checked first until a box office manager changes it.

- **How new reviews go out.** Reviews › "How new reviews go out": "Check each one first" (every review waits),
  "Publish at once, hold flagged ones" (one that Adminium's filter flags for abuse, a web address, a phone number,
  copied words or shouting waits) or "Publish at once, no filter". Web and e-mail addresses are refused in every
  mode. A change applies to reviews sent after it.
- **An updated venue is asked once.** It keeps checking each review first; a note in the Reviews pane offers
  publishing at once with flagged ones held. Either answer puts the note away.
- **A new install asks buyers and publishes at once, holding flagged ones**, from its first settings row. The row
  holds nothing of the owner's: the venue's name, address and contact e-mail may now be empty until they are typed
  (an update lets them be empty and keeps what they hold).
- **Why a review waits.** Each one in the Reviews pane says what the filter found: the hold itself, or advice while
  each review is checked first; and a review sent while the site showed no reviews says it can't be published.
- **"Show reviews on the site" off now means off**: Adminium serves the site no review and no stars, and Publish is
  refused.
- **Delete.** Adminium's Super Admin and Admin can delete a review for good, with a reason from the same list as
  Hide. It can't be undone: the review leaves the site and the stars, and its order can't be reviewed again.
- **The buyer is told** on the review page whether a review goes on the site now or is read first, and after
  sending, whether it is up or will be checked.
- **The review e-mails always carry Adminium's stop link**: Adminium sends none it cannot give one, so the line to
  write to the venue instead is no longer sent.
- **What the update must be allowed in the dashboard:** the wider public column (the site's key reads
  `reviews_publish` of `events_settings`). It is refused without it, and nothing moves.
- **If Forms & surveys was already on the server for another app**, press Connect on this app's page (Studio › Apps ›
  Event Ticketing) and allow the site's key to read the published reviews.

## 0.2.13 (December 2026)

Review requests. It needs **Adminium 0.3.99 or later**, as 0.2.12 did. It updates a venue on 0.2.12 in place and keeps
every row: orders, tickets, the venue's pages, its look and its words stay as they were, and no order from before the
update is ever asked for a review.

- **Asking a buyer who came.** The venue can ask a buyer for a review after a show they came to (a ticket of their
  order scanned at the door), by e-mail: one at 10:00 the morning after the show ends, and one reminder four days
  later only if no review came. Only orders with a price, bought on the site or made by the box office for a buyer it
  told; an order at no charge is never asked. A check-in undone drops both e-mails; scanned again, it asks again
  once.
- **Asking starts off, after an update and on a new install.** A box office manager turns it on in the box office,
  Reviews › "Ask buyers for a review".
- **Saying no.** Each e-mail carries Adminium's link to stop review requests (or, where none can be made, the venue's
  address to write to), and the purpose and the venue's postal address in its footer. Checkout says the venue will
  ask, with the box "Don't ask me to review this order"; the box office's new order offers "Told them about review
  e-mails" with the sentence to read out first.
- **Forms & surveys keeps the reviews** (a suggested add-on, `^1.0.34`). A review e-mail's link opens the site's
  "How was the show?" page for that one order; a second review of it is refused.
- **Nothing is published unless a box office manager publishes it** in the box office's Reviews pane (publish, hide
  with a reason, reply) while "Show reviews on the site" is on. The site then shows the venue's reviews at the end of
  What's on, a show's own at the end of its page, and all of them at `/reviews` (skin contract 1.5). A review sent
  while the switch was off is never published.
- **What the update must be allowed in the dashboard:** the wider role tables (the box office manager reads and
  moderates Forms & surveys' `reviews` and reads `review_totals`) and the wider public columns (the site's key reads
  `reviews_on`, `reviews_public` and `review_link` of `events_settings`). It is refused without them, and nothing moves.

## 0.2.12 (December 2026)

The app's words, open to change. It needs **Adminium 0.3.99 or later** (0.2.11 needed 0.3.98): update Adminium first.
It updates a venue on 0.2.11 in place and changes no table; orders, tickets, the venue's pages, its look and every
word on its screens stay as they were.

- **Change the app's words on the server.** Every word the box office, the door and the audience site show, and the
  names in Adminium's own menus, can be changed in Studio › Translations, for this install or every install. A change
  stays across updates.
- **Languages the server adds.** A language added in Adminium is offered on the app's screens too. Its words read in
  English until someone writes them.
- **The checkout's email tick keeps its wording.** "Email me about new shows at {venue}" and the line under it are what
  the consent log records, so they cannot be changed in the eight languages the app ships. In a language the server
  adds, they can be written like any other word.
- **Legal words follow the same rule.** The contract buttons, the "no right of withdrawal" line and the early-start ask
  keep the legal wording in the eight shipped languages; a language the server adds can have them written.

## 0.2.11 (December 2026)

Visitor counting for the audience site. It needs **Adminium 0.3.98 or later** (0.2.10 needed 0.3.96): update Adminium
first. It updates a venue on 0.2.10 in place and changes no table; orders, tickets, the venue's pages and its look stay
as they were.

- **Visits for the Visitors tab.** The audience site tells Adminium which screen a buyer is shown (home, an event,
  checkout, an order, a ticket, sign-in, my tickets, an offer, a legal page, a venue page), once each time it changes.
  Adminium decides what it counts and asks the buyer first where the owner said so; the box office sends nothing.
- **Events are counted.** Opening an event's page reads that one event, so the Visitors tab can show which events
  people look at. Tiers, offers, orders, tickets and buyers are not counted.
- **The visit banner and a "Visit counting" link.** The audience site shows Adminium's visit banner once, with what
  Adminium asks the buyer, in its words. Where Adminium counts more than page views or holds the buyer's answer, the
  legal band at the foot of every audience screen carries a "Visit counting" link beside the legal pages.

## 0.2.10

The venue's own pages in the new site page format. It needs **Adminium 0.3.96 or later** (0.2.9 needed 0.3.93): update
Adminium first. It updates a venue on 0.2.9 in place and changes no table; orders, tickets, the venue's pages and its
look stay as they were.

- **Landing pages in the site page format.** The audience site asks Adminium for the pages the venue makes with Landing
  pages in the new site page format, and draws them with the renderer Adminium draws its own pages with. A server that
  still sends the older page format is drawn as before, so the pages keep showing whichever one Adminium serves.
- **Skin contract 1.4** only says the site takes its pages in the site format (kit 1.3). A skin written for 1.0 to 1.3
  works unchanged, and a skin's own pages may now be written in the site format too.
- A page may show any of the site format's icons, the arrows, menu, search, bag, cutlery, coffee, scissors, camera,
  music, gift, home and info among them.

## 0.2.9

The audience site's skins, made easier to write and easier to see. It needs **Adminium 0.3.93 or later** (0.2.8 needed
0.3.89): update Adminium first. It updates a venue on 0.2.8 in place and changes no table.

- **Any licence for a skin.** A skin that uses only the published skin contract may be under any licence: the licence
  carries an AGPL section 7 permission for it. The built-in skins' token files (Venue, Poster, Editorial, Afterhours)
  are MIT.
- **The Skin pane says who chose the package.** When a skin package is worn, or the server's admin chose it, the pane
  says so and links Studio's Skins tab.
- **Skin contract 1.3.** The contract minor adds the accent's tint per theme and pins the contract button's corner
  (13px), and lists the built-in looks, so a skin package written for a copy can name them. A skin written for 1.2
  fits as it is.
- **A built-in look named by the server.** When the server's configuration names a built-in look, the audience site
  wears it for that load.

## 0.2.8

Paying online, your legal texts kept **in Adminium** for this venue as numbered versions, "Cancel a contract" for a
course, and an audience site you can dress: three built-in skins, your own colours and faces, What's on's sections in
your order, an announcement, your Landing pages and customer surfaces. It needs **Adminium 0.3.89 or later** (0.2.7
needed 0.3.49): update Adminium first. It updates a venue on 0.2.7 in place. This is product research, not legal
advice: the legal texts are your own, and the app writes none of them.

### Updating

1. **Update Adminium to 0.3.89 or later first**, then the app. Invoices & Receipts stays where it was.
2. **Update every copy of the app on one server back to back.** Adminium hands every copy the newest audience site it
   holds, so a copy still on 0.2.7 is already shown this one. It keeps selling as it did (the venue's own look, no
   legal band, nothing new sent with an order), and it looks and reads as this release only once it is updated too.
3. **Adminium asks before it updates.** The box office manager role may now write this venue's legal texts in Studio
   (and no other venue's), the audience site may read your look and the "Sells to consumers in the EU" answer, the
   venue's public settings are readable on every customer surface (so a closed one can still name the venue), a buyer
   may send a cancellation of a course, and an order may carry the version of the legal texts the buyer saw. Allow
   them, or the update stops.
4. **There are no legal texts to import.** 0.2.7 kept none of its own ("Good to know" in Settings is the venue's house
   rules, and stays where it is; the button's words and the fixed lines are Adminium's legal kit, never yours), so the
   update copies nothing: **Studio › Legal texts** lists the legal notice and the privacy notice as missing, and the
   terms too while your site shows the EU's parts. The box office's Today tells a box office manager the same. Until
   you publish them, the site links none of them, and a page reached by its address says "Waveform has not written
   this page yet." (your venue's name). Orders go through meanwhile. The business named on the texts and at the foot
   of every e-mail is your venue's name, address and contact e-mail from Settings until you name it in Studio.
5. **The site looks as it did.** The skin stays **Venue**, the site's own; What's on shows its sections in their usual
   order; there is no announcement; every new setting is added empty. One thing is new at checkout whatever you
   choose: the folded "How your contract is made" above the total (and "Before you order, read: …" once your terms or
   privacy notice exist).
6. **"Sells to consumers in the EU"** (Settings) is left unsaid by the update, and unsaid reads as yes: the site keeps
   showing the EU's consumer parts and Studio asks for the terms until you answer "no".
7. **Check your own texts.** If you edited a priced order's confirmation e-mail (*Your tickets*, *paid at the box
   office*, *paid online*, *waiting for your transfer*) in Adminium and it lacks one of the new legal blocks, Adminium
   adds the app's own block at the end of the mail it sends; your edited copy stays as you wrote it. The two friend's
   ticket reminders ("See you tonight" and "See you tomorrow", for a friend's ticket) are now one template, "Before
   the show (a friend's ticket)": an edited copy of the old "tomorrow" one is not carried over.

**What the update adds.** Columns and one table; nothing is dropped, renamed or rewritten, and no figure moves:

- Settings: the logo, a line under the venue's name, the accent (light and dark), the skin, and your theme over it (a
  second accent, the page and surface colours, each light and dark; the heading and text faces; the corners; What's
  on's sections; the announcement, its link and its link's words; the footer's contact lines and links), and "Sells
  to consumers in the EU" with what Adminium works out from it. All empty.
- Orders: the version of the legal texts an order was placed under, when the buyer accepted them, and whether the
  version was assumed. Empty on every order already there: an order placed before the update keeps no version.
- What paying online keeps (on orders, payments and refunds, and the switch for automatic refunds).
- Cancellations: a new table of the cancellations buyers send, kept for the contract and never deleted, and a link
  from a message to the cancellation it confirms.

### Paying online

- Event Ticketing takes payments online through Adminium's own pay page, with the Stripe or PayPal account you
  connect in Adminium; nothing changes until someone who manages payments switches the app on in **Studio → Payments →
  Apps**. See "Paying online" in the README for what checkout, waitlist offers, the box office and refunds then do.
- Choosing "Pay now" at checkout ends with **Order and pay** (German *Zahlungspflichtig bestellen*), never the amount
  on the button: the total stands just above it, as for the door and the transfer.
- For a course or training that starts before the buyer's withdrawal period ends, the order goes to the pay page only
  once the early-start box is ticked, as it goes to the door or the transfer only then since 0.2.7.
- The tickets e-mail of an order paid online carries the "no right of withdrawal" line, or a course's withdrawal
  information and form, as the other order e-mails do.

### Your legal texts live in Adminium

- **You write and publish them in Studio › Legal texts**: a legal notice and a privacy notice, needed wherever the
  venue is, and your terms, needed only while your site shows the EU's parts for consumers ("Sells to consumers in the
  EU" is yes or unsaid). Only the box office manager may write them. A published version is locked.
- **Each order keeps the version** of the texts the buyer saw when they held their tickets, and pressing "Order and
  pay" sends the version the page shows then. The order's confirmation prints that version's terms with "The legal
  texts that apply are version N." and when the buyer accepted them, never a text published since. An order taken at
  the box office takes the newest version, with no acceptance.
- **If you publish new texts while a buyer is ordering**, a press within two hours still goes through under the texts
  the page showed; after that nothing is held or ordered: the page reads the new texts and says "Our legal texts
  changed while you were ordering. Nothing is ordered yet: read them as they are now, then press “…” again." (naming
  the press that was refused) above it, and the next press takes the new version.
- **The legal band** ("Legal", under the footer on every page of the site, above the phone's tab bar, also under a
  skin) links each text once it is written, and each opens on its own page (`legal/legal-notice`, `legal/terms`,
  `legal/privacy`) with its headings, lists and links; "Back to checkout" when it was opened from checkout.
- **"How your contract is made"**: the steps from the show to a confirmed order, in every language the site speaks,
  folded above the total at checkout and on the transfer's confirm page, and open on the terms page.
- **The fixed legal lines now come from Adminium's legal kit**, one source for every app: "Order and pay"
  ("Zahlungspflichtig bestellen" in German), "No right of withdrawal: an event on a set date" and the early-start
  request. The early-start request in English now reads "I ask you to start before my 14-day withdrawal period ends…"
  (0.2.7 said "I expressly ask you…"); the other languages were already the kit's.
- **Every priced order's confirmation** now starts with "This e-mail confirms the contract. Keep it…" (a course's says
  it holds how to withdraw too), and every e-mail's foot names the business as Adminium keeps it for this venue.
- **The box office's Today tells a box office manager** which texts are still missing, in Adminium's words; the box
  office and the door are told nothing.

### The buttons that order

- Both presses that make a duty to pay, "Order and pay" under the total at checkout and on the page a transfer's
  confirm e-mail opens, are Adminium's locked contract button: the words, the face and the shape never change, the
  amount is never on it (it stands just above), and its colour follows the skin's accent, or yours. While it can't be
  pressed yet it stays reachable with Tab and says why. **The confirm page's press now reads "Order and pay"** in
  English (it read "Confirm and pay"); German was already "Zahlungspflichtig bestellen". Free tickets keep "Get my
  tickets".

### A course or training: withdrawal and "Cancel a contract"

- A show marked **A course or training** (the switch on each show since 0.2.7, off by default) keeps the withdrawal
  information and the model withdrawal form, and the early-start box with its error tied to it and counted in the
  error summary. Every other show keeps "No right of withdrawal: an event on a set date".
- **"Cancel a contract"** is new: while your site shows the EU's parts and lists a show marked as a course (past ones
  too), the legal band adds "Withdrawal information" (the law's text with the model form after it) and "Cancel a
  contract". A buyer names themselves, the order number, the whole order or some tickets, and an e-mail address,
  checks it on a second step and presses the locked "Confirm the cancellation"; they get a receipt by e-mail (at most
  50 receipts a day), with a reference and the time. The box office reads it on the new **Cancellations** page in the
  dashboard. A venue that marks no show as a course never offers it.

### Skins

- **Settings › Skin**, or the box office's Skin pane below, chooses the audience site's skin: **Venue** (the site's
  own, as before), **Poster** (ink outlines, hard shadows, stickers and big type), **Editorial** (a festival
  programme: square corners, rules not boxes, serif headings) or **Afterhours** (Event Ticketing's own: ticket stubs,
  mono date blocks, a violet accent and lime chips). Each redraws the header, footer, What's on and the show cards,
  reads in light and dark, on a phone and in Arabic, and is held to AA. A show's page, the festival, checkout, an
  order's page, the confirm page, signing in, My tickets, the legal pages and "Cancel a contract" take the skin's
  colours, faces and corners only. The fonts ship with their OFL texts.
- **On a phone** the venue keeps its own tab bar (What's on, Festival, My tickets) under every skin, now drawn on the
  page's own ground, so its words read at AA whatever scrolls under it.
- **Your logo, line and accent.** Settings take a logo, a line under the venue's name and an accent colour, light and
  dark, held so text stays readable. Left empty, the site shows its own magenta.

### The Skin pane

In the box office, **Skin** (box office managers; Adminium's sidebar offers its row only to people who may change the
venue's settings): what buyers see of the site, set without a build of your own. Nothing changes for buyers until you
press **Make it live**; **Preview** opens the site in a new tab with your unsaved changes, marked "Preview: not live".

- **The skin**: Venue, Poster, Editorial or Afterhours, each thumbnail drawn in your colours.
- **The line under the venue's name.** The logo is set on Adminium's Venue settings page, as before.
- **Colours**: the accent, a second accent, the page background and the surface, each a light value and an optional
  dark one. A colour that would make text hard to read is shown as a nearby one that keeps it readable, and the pane
  says so.
- **Faces and corners**: headings and text from the chosen skin's own faces, Manrope or the device's own; square,
  slightly rounded or round corners. Your heading face reaches the header's, the footer's and What's on's headings,
  your text face every screen's words; the contract button and the figures keep the site's locked faces.
- **What's on's sections**: the hero, this week, the festival, on sale soon, coming up and just announced, in your
  order, each shown or hidden.
- **Announcement**: one line above the header on every page, with an optional link to the festival, My tickets,
  Getting there, Accessibility, Policies, one of your Landing pages or an https: or mailto: address. A link that goes
  nowhere now (no festival listed, accounts off, a page no longer live) is left out and the line shows without it.
- **Footer**: your own contact lines (shown in place of the "©" line) and links to your pages on Instagram, Facebook,
  Pinterest, LinkedIn or Mastodon (https: only).
- **Pages**: the live Landing pages with their addresses, each opening the site in a new tab.

A field that can't be saved keeps **Make it live** off, and the bar names it. The box office role keeps every setting
but the site's look: Adminium refuses its write of the logo, line, accent, skin and theme, and the pane tells it "The
skin is a box office manager's to set."

### Your own skin package

Attached to Event Ticketing in Studio › Apps, a package is worn in place of the built-in skin, for that copy of the
app only. One that does not fit the site or breaks a rule (a remote picture, a script, hidden controls, text that
can't be read) is not worn: the site keeps its own look, and Studio says why. Your colours and corners still apply
over a package, held to its own colours; its accent and faces stay. On every page that prices or orders a package
draws only the header and footer; the order button, the total, the legal band and the lines above the button are
always the site's own. `skins/fernlight/` is an example package.

### Landing pages and customer surfaces

- **Your Landing pages inside the site.** With the Landing pages add-on attached to Event Ticketing, each live page
  shows at `/pages/<its address>` inside the site's header and footer, in the skin it wears, with the legal band under
  it, and is named in the header after What's on, the festival and My tickets and at the foot of every page (on a
  phone, at the foot, above the tab bar). A draft, a page switched off and an address nobody made show the site's own
  "This page doesn't exist". You write the pages in Adminium's Landing pages editor. Without the add-on nothing
  changes.
- **Customer surfaces** (set on the app's page in Studio): the audience site on its own domain, for everyone, for
  buyers who sign in, for the buyers you invite, or switched off. Switched off: "This site is closed", with the legal
  pages and "Cancel a contract" still open. For buyers who sign in: "Waveform keeps this site for its guests. Sign in
  with your email to see it." above the site's own sign-in; signing in there opens What's on. Someone signed in whom
  you have not invited reads "This site is for invited guests", who is signed in when they typed the code, "Write to
  Waveform" (your contact e-mail) and "Sign in with another address". Behind any of these the header names none of
  your places and offers no account, the footer drops its column of places, and the announcement and your Landing
  pages are gone; the theme switch, the footer's address, e-mail and your own lines, and the legal band stay. A
  sign-in link (or its code) for another of your surfaces, used here, goes to that surface, unspent. A surface whose
  key was taken back shows only that the site is closed. An order, a friend's ticket or a transfer's confirm page
  opened by its own e-mailed link still opens behind any gate.

### Easier to read

- Every field, chip and outlined button on the audience site, and the box office's fields and outlined buttons, has an
  edge that reads at 3:1, in light and dark; a dark danger button's words read at AA.
- A poster's title and the festival band's words read at AA over their art (a shade under the title, a veil over the
  band's art).

### Fixed

- **"Show ticket" on a friend's ticket** in My tickets opens that show's tickets on the phone (it opened nothing).
- **Two copies of the app on the dashboard's host no longer share a buyer's session, an online payment on its way,
  the starred festival acts or a door phone's unsent check-ins.** At `/apps/events/<name>/…` each copy keeps its own.
  The site at its bare address or on its own domain keeps what people had.

### For skin authors

The audience site takes a skin package for the first time. Its skin contract is **1.2** (`public/skin-contract.json`,
with 1.0 and 1.1 kept in `skin-contracts/`; packages written for either keep working). 1.0 names the slots `header`,
`footer`, `home.hero`, `home.week`, `home.soon`, `home.coming`, `home.announced` and `show.card` (a show: its date
parts, support, room, age, price, status and countdown); 1.1 adds the legal pages and "Cancel a contract" as rules
screens and the footer's legal links, read-only; 1.2 adds the `announcement` slot, the footer's own lines and social
links, your Landing pages (a free `page` view, links to them are `page:<address>` routes), the `gate` rules screen and
the `door-closed` icon. A skin's header must show the account control. The festival band has no slot: it is the site's
own block.

### Known limits

- The pane does not take a logo upload: set it on Adminium's Venue settings page.
- On a phone, a skin draws no menu in its header: the venue's tab bar is the phone's way round.
- Under a skin a show's picture is a quiet tile: the site draws no show's own picture yet.
- The demo's sample legal texts are English in every language, and say they are samples.

## 0.2.7

Needs Adminium 0.3.49 or later, as 0.2.6 did. The update adds one column to the shows and seven to the orders, and
keeps every row as it was.

**What changes for your buyers**

- **The order button says the order is paid for.** In German law (section 312j BGB) a button that makes an order
  the buyer must pay for has to say so, or no contract is made; paying at the door or by transfer later counts too.
  So a priced checkout now ends with **Order and pay** (German *Zahlungspflichtig bestellen*), whichever way the
  buyer pays, and the total stands just above it. The page a transfer's confirm e-mail opens ends with **Confirm and
  pay** (German the same words), and so does that e-mail's button. Free tickets keep *Get my tickets*.
- **"No right of withdrawal".** A ticket for an event on a set date carries no right of withdrawal in EU consumer
  law, and the buyer must be told before ordering. Checkout, the transfer's confirm page and the order e-mails
  (*Your tickets*, *paid at the box office*, *waiting for your transfer*) now say so.

**New: "A course or training"** (a switch on each show, off by default)

- Switch it on only for a course, class or training whose buyers may keep the 14-day right of withdrawal; leave it
  off for a show, a gig or a talk on a set date.
- With it on, checkout says the buyer can withdraw within 14 days and opens the withdrawal information and the
  model withdrawal form, with your venue's name, address and contact e-mail in them; the order e-mails carry the
  same in place of the "no right of withdrawal" line.
- If the course starts before the buyer's 14-day withdrawal period ends, the buyer must tick a box asking you to
  start it inside the period (and saying they know what that costs them if they withdraw). Adminium decides when the
  box is needed (an order online, or a waitlist offer claimed online) and refuses the order without it; the order
  keeps when they asked, and the e-mail repeats it.
- A course sold at the box office or the door carries neither the withdrawal information nor the "no right of
  withdrawal" line: tell a phone buyer yourself where the law asks.
- The switch shows in a show's editor once the venue has a show saved on 0.2.7; on a venue with no shows yet, save
  the first show, then open it again to switch it on.
- Buyers withdraw by writing to you. There is no "Cancel a contract" button in the app yet: German law asks for one
  (section 356a BGB) where buyers in the EU have a right of withdrawal, and it comes in a later release. Until then,
  switch a show on only after taking advice.

**After updating**

- Check **Settings**: the venue's address and contact e-mail fill the withdrawal information and the form.
- If you edited the order e-mails' templates in Adminium, your edited copies do not carry the new lines: reset them,
  or add the lines yourself.
- If you run several copies of Event Ticketing on one server, update them back to back: the audience pages are
  shared, so a copy still on 0.2.6 already shows the new button words and the "no right of withdrawal" line, but its
  orders and e-mails have none of the new parts (no course switch, no early-start rule, no new e-mail lines).

The words are product guidance, not legal advice; have them checked for your venue.
