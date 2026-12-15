# Event Ticketing

A small venue's audience site, box office and door, installed into
[Adminium](https://adminium.dev). People buy general-admission tickets and look
after them online; the box office puts shows on sale and keeps the money
straight; the door scans each code on a phone and lets people in. Adminium
decides every price, total, order number, ticket code and status — the pages
only ask.

**One venue, its rooms.** An order is paid at the door, by bank transfer
before its deadline, or costs nothing when the show does; and, once someone
who manages payments in Adminium switches the app on, online at checkout
through Adminium's pay page (Stripe or PayPal). Nothing is sent by text
message. Every ticket is general admission; the different kinds of ticket are
**ticket types**.

The demo is dressed as **Waveform**, a fictional independent music venue with
two rooms and one weekend festival, at 16:30 on a Tuesday in July: tonight's
Neon Circuit has 388 of 414 places taken and three more in someone's checkout,
twelve people will pay at the door, and a cancelled show still has $2,376 to
pay back.

**Live demo → [adminium.dev/demo/event-ticketing](https://adminium.dev/demo/event-ticketing)**

## What it needs

- Adminium **0.4.0-rc.8** or later, on SQLite, Postgres or MySQL.
- Nothing else. **Invoices & Receipts** is offered at install: with it, an
  order paid in full gets its receipt by email, and the buyer can open it from
  their order. **Landing pages**, attached in Studio, puts your own pages
  inside the audience site (see below).

## What it does

**For the audience** (the app's customer side):
- The coming shows, a show's page with its line-up, age and ticket types, and a
  festival's days and timetable. A show that is sold out offers its waitlist;
  a presale opens with its code.
- Checkout: tickets by ticket type, the names on them, a code, and the total
  Adminium works out before the order is placed. The checkout holds its
  tickets for a few minutes, so the last place in a room is sold once. Pay at
  the door, by bank transfer (confirmed from an email — which the buyer can have
  sent again — and due by a deadline), or take a place at no charge when the
  show costs nothing. With payments online switched on, **Pay now** comes
  first (see "Paying online" below).
- An email in the buyer's language with the order's own link; the tickets with
  their codes, on screen and on the phone at the door. An unpaid transfer's
  tickets carry no code until it is paid.
- Signing in with a code emailed to them: every order and ticket, sending a
  ticket on to a friend (the friend gets a new code and the old one stops
  working), taking it back while it waits, claiming a returned place offered
  from the waitlist, asking for a refund, signing out on every device and
  deleting their details.
- The venue's legal notice, privacy notice and terms, linked from the "Legal"
  band under every page once written; for a show marked as a course or
  training, the withdrawal information and "Cancel a contract" (see "Legal
  texts" below).
- The site in the venue's skin, colours and faces, with its own Landing pages
  inside it (see "Skins, What's on and your pages" below).

**For the box office** (the app's staff side):
- Today: tonight's shows, what is taken and held of each room, what is owed at
  the door, transfers past their deadline, refunds to make and messages
  waiting.
- Shows and their days, rooms, acts, ticket types and places; codes and
  presales; checkout questions.
- Orders and their money: a new order at the desk, comps, marking a transfer
  paid, part cancels, refunds in two steps (agreed, then paid back), releasing
  unpaid tickets after the grace hours.
- Guest lists, waitlists (offering returned places), a message to everyone
  going, postponing or cancelling a show (each order told why).
- **Skin** (box office managers): the audience site's skin, colours, faces,
  corners, What's on's sections, an announcement and the footer's own lines,
  with a preview before it goes live. Today tells a box office manager which
  legal texts are still missing.

**At the door** (a phone or a tablet): scan a code or type it; one code scanned
on two phones lets one person in, and a weekend pass lets its holder in once a
day. What is owed is collected in cash or by card and the order is paid.
Scans made with no signal are kept on the device and sent when it returns.

**Roles.** The box office runs the venue; the box office manager does the
same and may also send money back to buyers who paid online; the door scans,
collects what is owed and sells at the door, and reads no more than the
evening needs.

**In the dashboard** (the Event Ticketing section): the Overview (tickets sold
for coming shows, what is owed at the door, awaiting transfer, refunds to make,
tonight's list, what needs you, the coming shows and the money by show), and
every table the screens use — shows, ticket types, orders, tickets,
check-ins, door payments, payments, refunds, guest lists, waitlists,
reminders, codes, customers, messages, cancellations — and the settings: the venue's name and
words, when its day starts, the ways to pay, a transfer's days and deadline,
how long a checkout holds, an offer and a friend's hours, refunds, check-in
and the emails, whether the venue sells to consumers in the EU, and the
site's look.

## Paying online

Event Ticketing takes payments online through Adminium's own pay page, with
the Stripe or PayPal account the venue connects in Adminium. Nothing changes
until someone who manages payments switches the app on in **Studio →
Payments → Apps**: until then every screen reads as it always has, with no
"Pay now" anywhere.

Once it is on:

- **At checkout**, "Pay now" comes first, beside the door and the transfer,
  and the press that sends the buyer to the pay page reads **Order and pay**
  (German *Zahlungspflichtig bestellen*), as for every priced order (see
  `CHANGELOG.md`, 0.2.7). The order waits as **Paying online** and keeps its hold (the venue's
  "Minutes a checkout holds tickets", 10 by default): its places stay off
  sale, and the clock lets them go at the hold's end, unless a payment is
  landing then. The pay page offers only ways that settle at once (cards,
  wallets), never a bank debit that takes days. When the money lands,
  Adminium moves the order to **Paid** and the buyer gets their tickets by
  email; Adminium sends the receipt. Back from the pay page with nothing
  paid, the hold runs on: the buyer tries again or chooses another way.
- **A waitlist offer** is paid the same way, until the offer ends.
- **The box office** sees online payments as "Online · Stripe" or
  "Online · PayPal", and copies an order's pay link ("Copy pay link") for an
  order that still owes money.
- **Refunds.** A refund of an online payment goes back through the payment
  service, as a refund row of the app's own. Only the **Box office manager**
  role may send one (the install asks whether to give it that right). When
  a manager cancels a show, or an order paid online, the money goes back by
  itself while **Settings → How people can pay → Refund cancellations
  automatically** is on (it is, by default). When it is off, or when someone
  without the right cancels, the order shows **Refund owed** and a manager
  refunds it. Refunds of door and transfer money stay as they were: the box
  office records them.

## Legal texts

The venue writes its legal notice, privacy notice and terms in Adminium,
**Studio → Legal texts** (the box office manager may), and publishes each as a
numbered version. This is product research, not legal advice: the texts are
the venue's own, and the app writes none of them. The legal notice and the
privacy notice are needed wherever the venue is; the terms only while the
audience site shows the EU's consumer parts, which it does unless the venue
answers "no" to **Sells to consumers in the EU** (Settings).

- The audience site shows the published texts on their own pages
  (`legal/terms`, `legal/privacy`, `legal/legal-notice`), linked from the
  "Legal" band under every page once written, and from "Before you order,
  read: …" at checkout. "How your contract is made" is folded above the total
  there and on the transfer's confirm page, and open on the terms page.
- Each order keeps the version the buyer saw when they held their tickets,
  and "Order and pay" sends the version the page shows then; its confirmation
  e-mail prints that version's terms, its number and when it was accepted.
  Texts published while a buyer orders are taken for two hours; after that
  the buyer is shown the new ones and presses again, and nothing is held or
  ordered meanwhile. An order taken at the box office takes the newest
  version.
- A ticket for a show on a set date carries no right of withdrawal: the line
  "No right of withdrawal: an event on a set date" stands above the button and
  in the order e-mails. A show marked **A course or training** (off by
  default) gets the withdrawal information and the model withdrawal form
  instead, and the early-start box when it starts within the 14 days.
- **Cancel a contract.** While the site shows the EU's parts and lists a show
  marked as a course, the band adds "Withdrawal information" and "Cancel a
  contract": the buyer names the order and the tickets, checks it, presses
  "Confirm the cancellation" and gets a receipt by e-mail. The box office
  reads it on the **Cancellations** page.
- The box office's Today tells a box office manager which texts are still
  missing.

## Skins, What's on and your pages

- **Skins.** Settings › Skin, or the box office's **Skin** pane (a box office
  manager's; Adminium's sidebar offers its row to people who may change the
  venue's settings): **Venue** (the site's own), **Poster**, **Editorial** or
  **Afterhours**. The pane also sets your colours (held so text stays
  readable), faces, corners, What's on's sections in your order, an
  announcement above the header and the footer's contact lines and links.
  **Preview** opens the site with your unsaved changes in a new tab; nothing
  changes for buyers until **Make it live**. The box office role keeps every
  other setting.
- **Your own skin package**, attached to the app in Studio › Apps, is worn in
  place of the built-in skin for that copy of the app, if it fits the site's
  skin contract (`public/skin-contract.json`, 1.4; `skins/fernlight/` is an
  example). On every page that prices or orders it draws only the header and
  footer: the button that orders, the total and the legal band stay the
  site's own.
- **Landing pages.** With the Landing pages add-on attached, each live page
  shows at `/pages/<its address>` inside the site's header and footer, and is
  named in the header and at the foot of every page.
- **Customer surfaces.** The audience site on a domain of its own can be open
  to everyone, to buyers who sign in, to the buyers you invite, or switched
  off; the legal pages and "Cancel a contract" open behind every gate, and so
  does an order, a friend's ticket or a confirm page opened by its own link.

## Installing it

Install Event Ticketing from Adminium's app catalog and pick the database it
should use. Adminium creates the app's tables, the dashboard pages, the
`box-office`, `box-office-manager` and `door` roles, the audience's browser keys and the emails. Tick
sample data at the install step to start with Waveform's Tuesday, or add it
later from the app's settings.

Once installed, the box office and the door are served at
`/apps/events/staff/` and the audience site at `/apps/events/customer/`. A
venue can also give the audience site a domain of its own.

**Updating to 0.2.14 (from 0.2.13).** 0.2.14 needs Adminium 0.4.0-rc.8 or
later: update Adminium first, then the app. What the update does:

- **Nothing you set changes, and no review moves.** Asking stays as you left
  it, and **every new review is still checked first**: Reviews › "How new
  reviews go out" starts at "Check each one first", and a note in the
  Reviews pane, shown once, offers "Publish at once, hold flagged ones".
  Either answer puts the note away. A mode applies to reviews sent after it;
  the reviews you have stay as they are.
- **The modes.** "Check each one first": every review waits for you.
  "Publish at once, hold flagged ones": a review goes on the site as it
  comes, unless Adminium's filter finds abuse, a web address, a phone number,
  the same words as another review, or shouting; then it waits, and the
  Reviews pane says what was found. "Publish at once, no filter": nothing is
  held. Web and e-mail addresses are refused in every mode. In "check each
  one first" the pane still shows what the filter found, as advice.
- **"Show reviews on the site" off now means off**: Adminium serves no review
  and no stars through the site's key, nobody can publish, and a review sent
  while it is off is never published.
- **Delete**: Adminium's Super Admin and Admin can delete a review for good
  in the Reviews pane, with a reason from the same list as Hide. It can't be
  undone: the review leaves the site and the stars, and its order can't be
  reviewed again.
- **The buyer is told** on the review page whether a review goes on the site
  now or is read first, and after sending, whether it is up or will be
  checked.
- **Tables.** The settings gain "How new reviews go out" and the note's
  answer; the venue's name, address and contact e-mail may now be empty
  (a new install's first settings row holds none of them until you type
  them). The update asks you to allow the wider public column: the site's
  key reads `reviews_publish` of `events_settings`.
- **If Forms & surveys was already on this server for another app**, press
  Connect on this app's page (Studio › Apps › Event Ticketing), or the
  Reviews pane stays away. Connect asks you to allow the site's key to read
  the published reviews; allow it, or the site shows none.

A **new install** asks buyers for a review and publishes at once, holding
flagged reviews, from the start: its first settings row says so, and holds
nothing of the owner's (Settings asks for the venue's name, address and
e-mail).

**Moving from 0.2.12.** 0.2.13 can ask a buyer for a review after a show
they came to (a ticket of their order scanned at the door): one e-mail at
10:00 the morning after the show, and one reminder four days later if no
review came. **Asking starts off, after an update and on a new install**: a
box office manager turns it on in the box office, Reviews › "Ask buyers for
a review". Forms & surveys keeps the reviews (a suggested add-on, ticked at
the update). The update must be allowed, in the dashboard, the wider role
tables (the box office manager reads and moderates Forms & surveys'
`reviews` and reads `review_totals`) and the wider public columns (the
site's key reads `reviews_on`, `reviews_public` and `review_link` of
`events_settings`). Nothing is published unless a box office manager
publishes it in the Reviews pane while "Show reviews on the site" is on. It
needs Adminium 0.3.99 or later, and it updates a 0.2.12 install in place and
keeps every row: no order or ticket from before the update is ever asked.

**Moving from 0.2.11.** 0.2.12 needs Adminium 0.3.99 or later: update
Adminium first, then the app. It changes no table.

**Moving from 0.2.10.** 0.2.11 needs Adminium 0.3.98 or later: update
Adminium first, then the app. It changes no table.

**Moving from 0.2.9.** 0.2.10 needs Adminium 0.3.96 or later: update
Adminium first, then the app. It changes no table.

**Moving from 0.2.8.** 0.2.9 needs Adminium 0.3.93 or later: update
Adminium first, then the app. It changes no table.

**Moving from 0.2.7.** 0.2.8 updates a 0.2.7 install in place: update
Adminium to 0.3.89 first, then the app, and every copy of it on the same
server back to back (Adminium hands every copy the newest audience site).
There are no legal texts to carry over ("Good to know" stays the venue's
house rules): Studio → Legal texts lists the legal notice, privacy and terms
as missing, and the box office's Today says so to a box office manager. The
site keeps its own look (skin Venue, every new setting empty). The update
adds empty columns (the look and the EU answer on the settings; an order's
legal version, when it was accepted and whether it was assumed), what paying
online keeps, and a table of cancellations; it asks you to allow the box
office manager to write the legal texts, the site to read the look and the
venue's settings on every surface and to send the version, and buyers to send
a cancellation. An earlier 0.2.x updates in place too. See `CHANGELOG.md`.

**Coming from 0.1.x?** 0.2.0 is a different app on new tables, and it cannot
update a 0.1.x install in place. Uninstall 0.1.x first (its tables stay unless
you choose to drop them), then install 0.2.0. Nothing is carried over from the
old tables.

## This app's words

Every word the screens and the manifest show is in `translations/`, the folder
Adminium reads from 0.3.99 (format `adminium-translations/1`), in eight
languages: English (US), German, French, Danish, Czech, Arabic (Egypt) and
Chinese (Simplified and Traditional). On a server, the people who run it can
change any of these words, add a language of their own and switch one off;
the app reads what they wrote over its own words, speaks the server's
languages in the box office, at the door and on the audience site, and shows
English for a word nobody wrote in a language. Adminium is updated first: an
older one never names a change, and the app's own words stand.

- **The sentence is the key in the source.** A screen writes its sentence in
  English where it is drawn (`tr("Sold out")`), as before. Adminium keys a
  word by an id, so the folder keeps each sentence under one made from its
  English (`"sold-out": "Sold out"` in `translations/<part>/en-US.json`), and
  every other language's file has its words under the same id
  (`"sold-out": "Ausverkauft"`). The runtime finds a sentence's id in the
  English file. An id is made once and then kept, so a word changed on a
  server stays with its sentence.
- **The parts.** `customer/` holds the sentences only the audience's pages
  draw, `staff/` those only the box office, the door, the event editor and
  the Skin pane draw, `shared/` those both draw, and `manifest/` the
  dashboard's labels for this app, keyed by their English. Which files are a
  side's is in `scripts/words/config.mjs`.
- **A new sentence.** Write it in the screen, then run `npm run words`: it
  adds the sentence to the English of its part under a new id, drops a
  sentence no screen draws any more, and moves one the other side starts
  drawing to `shared`. Then write its words under that id in the seven other
  languages' files of that part; `npm test` fails while one is missing.
  `npm run words -- --check` says whether the folder is in order.
- **Changing a word.** Edit it under its id in that language's file. A
  changed English sentence is a new sentence: change the screen and run
  `npm run words`.
- **Plurals.** A sentence that counts is written `{n} ticket|{n} tickets`
  (the `plural()` helper joins the two): in each language one form for each
  of its plural categories as `Intl` names them, in the order zero, one, two,
  few, many, other. English, German and Danish take two forms, French three,
  Czech four, Arabic six and Chinese one.
- **Locked words.** The checkout's newsletter tick and the line under it
  ("Email me about new shows at {venue}", "Every email has a link to stop
  them.") are listed in `locked` in `translations/index.json`: Adminium's
  consent log keeps them, as shipped, with each yes, so no server may change
  them in the eight languages the app ships.
- **The legal words.** "Order and pay", the no-withdrawal line, the
  early-start request and the "Cancel a contract" buttons are the legal
  kit's, locked in its eight languages. In a language the server added they
  read the words written there for the kit, else the English. The statutory
  withdrawal information and the model form (`src/legal/texts.ts`) are the
  law's wording and stay in the app's eight languages, English elsewhere.
- **The manifest's labels** are written into `manifest.json` from
  `translations/manifest` (`npm run manifest`, which `build` and
  `build:surface` run first), and a test fails when the two differ. The
  guest-list tile's caption "people" is keyed `people#part:tonight-guests`,
  because Adminium refuses two labels that differ only by case ("People").
- **Kept where they were:** the e-mails' words (`src/manifest/email-words.ts`)
  and the demo card's (`src/i18n/strings/card/`, demo build only).
- **Checking it.** `adminium words check .` reads the folder as a server does;
  `src/i18n/translations-folder.test.ts` runs a copy of the server's reader
  over it.

The scripts in `scripts/words/` are the same in every app; `config.mjs` says
where this app's words were kept before the folder and which side each file
is.

## Local development

```bash
npm install
npm run dev
```

Then open the URL Vite prints (default http://localhost:5173): the demo, with
the audience site, the box office and the door on a browser-only Adminium of
their own. `?side=box` opens the box office.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server (the demo). |
| `npm run build` | Type-check and build to `dist/`. |
| `npm run build:demo` | Build the website's demo, at base `/demo/event-ticketing/app/`. |
| `npm run build:surface` | Build the two sides Adminium serves (`dist-surface/`). |
| `npm run manifest` | Write `manifest.json` from `src/manifest/` and `translations/manifest` (`build` and `build:surface` run it first). |
| `npm run words` | Write `translations/` in order: a new sentence in, a gone one out; `-- --check` writes nothing and says whether a file would change. |
| `npm run sample` | Write the sample (`seeds/events.sample.json`) from `src/sample/`. |
| `npm test` | Run the suite. |
| `npm run e2e` | Walk the demo in a browser: every screen in light, dark, Arabic and on a phone, swept by axe. |
| `npm run visual` | Screenshot every audience state, each skin included, against the baselines in `e2e/visual/`, with axe. |

`manifest.json` and the sample are written from the typed modules in
`src/manifest/` and `src/sample/`; edit those and run the script. A test fails
when the two disagree.

### The three-engine contract

With a built Adminium checkout beside this one, the suite also installs the app
on SQLite, Postgres and MySQL and drives every write through the app's own
doors — the audience's and the box office's — including the races (the last
place in a room, one code scanned on two phones):

```bash
ADMINIUM_CONTRACT=1 ADMINIUM_REPO=../adminium npx vitest run src/contract
```

## License

AGPL-3.0-only.
Skins that use only the published skin contract may be under any licence (an additional permission under AGPL section 7,
in [LICENSE-EXCEPTION](LICENSE-EXCEPTION)); each built-in skin's token, face-list and word files are MIT.

## Building on this app with a coding agent

The Adminium skills teach Claude Code, Codex and other agents to build and change an app:
`npx skills add Adminiumjs/skills` — https://github.com/Adminiumjs/skills
