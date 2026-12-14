/**
 * What the audience site may read and write, through four browser keys.
 *
 * The `customer` key is the site's: the venue's public settings, the rooms,
 * the published shows with their days, acts, ticket types and questions, what
 * is left of each type (said only when little is); buying tickets in one
 * write, priced by Adminium and checked against the price the buyer saw;
 * joining a waitlist or asking to be reminded; and, once a person has signed
 * in with a link emailed to them, their own orders and tickets and nothing
 * else.
 *
 * The `link` key opens one order by the code in its own link (the checkout
 * page, the emails): the same order and tickets, without signing in.
 *
 * The `confirm` key opens one order by the code emailed only in "Confirm your
 * order": it alone may move a bank-transfer checkout on to waiting for the
 * transfer, so a page that never opened the email cannot.
 *
 * The `ticket` key opens one ticket sent to a friend, by the code in the link
 * emailed to that friend: they may accept it, in their own name.
 *
 * The tick "Email me about new shows" is the newsletter's consent, given on an
 * order and kept for its buyer (`consent`): the order's own change at
 * "Confirm" carries it, signed in or by the order's own link. A box left
 * unticked takes back no earlier yes, and a person's own account cannot set
 * the newsletter by hand: it is set by a tick, and cleared by an unsubscribe
 * or by deleting their details.
 *
 * Paying online: the order moves on to `paying` through the same doors, and
 * the page asks Adminium for the order's pay link (never an amount of its
 * own); what came in online reads back as `online_in`.
 *
 * What never leaves: payments, refunds, door money, guest lists, codes,
 * messages, doors, check-ins, anyone else's order, the link and confirm codes,
 * the retry keys, who at the box office did what, why something was
 * cancelled. A ticket's code is shown only to its holder.
 */
import { withdrawEntry } from "@adminiumjs/legal-kit/manifest";

import { NEWS_TICK } from "./people.ts";
import { LIVE_ORDER, setting, THEME_SETTINGS } from "./tables.ts";

/** What a buyer sees of their order (its answers and access note are written, never read back). */
export const ORDER_SELECT = [
  "id",
  "number",
  "status",
  "event_id",
  "buyer_name",
  "email",
  "language",
  "code_text",
  "code_kind",
  "code_value",
  "code_type_kind",
  "subtotal",
  "discount",
  "adjusted",
  "total",
  "ticket_count",
  "collected",
  "paid_in",
  "online_in",
  "refunded",
  "balance",
  "held_until",
  "offer_until",
  "pay_by",
  "created_at",
  "paid_at",
  "paid_method",
  "cancelled_at",
  "opt_in",
  "kept_at",
  // Whether the order keeps the 14-day right (a course or training), and whether its buyer must ask for the early start.
  "training",
  "early_start_needed",
  "early_start",
];

/** What a create answers: nothing personal goes back to an endpoint anyone may call. */
const PERSONAL_ORDER = ["buyer_name", "email"];
const CREATED_SELECT = ORDER_SELECT.filter((c) => !PERSONAL_ORDER.includes(c));

/**
 * What a buyer sees of each ticket; the code only when they hold it. The answers, and the address a ticket was
 * sent on to, are written by the buyer's pages and never read back: they stay out of every read, so an order's
 * forwarded link carries none of them.
 */
export const TICKET_SELECT = [
  "id",
  "order_id",
  "ticket_type_id",
  "event_id",
  "status",
  "name",
  "price",
  "discount",
  "due",
  "collected",
  "position",
  "admits_day1",
  "admits_day2",
  "admits_day3",
  "code",
  "holder_name",
  "pending_name",
  "offer_until",
  "sent_at",
  "accepted_at",
  "refund_asked_at",
  "times_in",
];

/** An order's states in which its tickets can be named: held in a checkout, or live. */
const NAMED = ["held", "paying", "confirming", "offered", "door", "no_charge", "paid", "awaiting_transfer", "overdue"];

/** An order's states in which nothing is paid yet: its tickets carry no code to the browser. */
const UNPAID = ["held", "paying", "confirming", "offered", "awaiting_transfer", "overdue", "released"];

/**
 * A friend's code stays with the friend (their address is never read at all); the buyer sees "Sent to Kai Renner".
 * And no ticket shows a code before its order is paid or confirmed to pay at the door.
 */
const WITHHOLD = {
  columns: ["code"],
  unlessHolder: "holder_customer_id",
  when: { where: [{ column: "order_status", in: UNPAID }] },
};

/** The venue's public face. */
export const SETTINGS_SELECT = [
  "venue_name",
  "address",
  "contact_email",
  // The venue's own look: its logo (a picture served with the row), tagline and accent pair.
  "logo",
  "tagline",
  "accent",
  "accent_dark",
  // The built-in skin it wears, and the owner's theme over it (the box office's Skin pane).
  "skin",
  ...THEME_SETTINGS.map((c) => c.ref),
  "day_starts_at",
  "door_on",
  "transfer_on",
  "transfer_days",
  "transfer_time",
  "transfer_cutoff_days",
  "release_after_hours",
  "hold_minutes",
  "offer_hours",
  "send_hours",
  "refund_days",
  "refund_payback_text",
  "accounts_on",
  "waitlist_on",
  "send_on",
  "codes_on",
  "timetable_on",
  "questions_on",
  "getting_there",
  "accessibility",
  "policies",
  "faq",
  "remind_lead_hours",
  // The owner's "Sells to consumers in the EU" (yes, no or unsaid): the site works out whether the EU's consumer parts
  // show by the legal kit's rule (unsaid shows them; the venue keeps no country), as Adminium's `eu_on` does: the
  // withdrawal page's link and "Cancel a contract". An install that serves none reads as on, as every venue did.
  "sells_eu",
  // Whether the venue asks for reviews (the checkout's notice line and its box show with it), whether it shows them,
  // and its page on a review site. Where a buyer writes to say no is the contact e-mail above.
  "reviews_on",
  "reviews_public",
  // How a review goes out: the review page says whether it goes on the site at once or is read first.
  "reviews_publish",
  "review_link",
];
const BANK_SELECT = ["bank_account_name", "bank_name", "bank_account_number", "bank_routing"];

/**
 * What a look at one of the venue's events is counted under on the owner's Visitors tab ("Events: views", "Top:
 * Events", Adminium 0.3.98): a read of one event's row, by its page, and never a list. Nothing else the site reads is a
 * look at something for sale: an order, a ticket, a place on the waitlist or a buyer's details never is.
 */
export const COUNTED_EVENTS = "Events";

const EVENT_SELECT = [
  "id",
  "slug",
  "name",
  "short_name",
  "support",
  "kind",
  "room_id",
  "doors_at",
  "starts_at",
  "curfew_at",
  "ends_at",
  "age",
  "age_note",
  "about",
  "image",
  "poster_style",
  "poster_hue",
  "on_sale_at",
  "refund_until",
  "refund_text",
  "bags",
  "re_entry",
  "waitlist_on",
  "sets_published",
  "guest_places",
  "status",
  "published_at",
  "was_starts_at",
  "postponed_at",
  "cancelled_at",
  "code_types",
  "training",
];
const TYPE_SELECT = [
  "id",
  "event_id",
  "name",
  "kind",
  "description",
  "price",
  "capacity",
  "min_per_order",
  "max_per_order",
  "pay_door",
  "pay_transfer",
  "sales_start",
  "sales_end",
  "admits_day1",
  "admits_day2",
  "admits_day3",
  "selling",
  "position",
];

const SIGNED_IN = { level: "verified", claimedBy: { table: "customers", column: "customer_id" } };
const OWN_LINK = { claim: { by: "token", column: "link_token", stopped: "link_stopped", own: true, address: "email" } };
/**
 * Whose tick a change through the order's own link carries: the customer the order is linked to (the checkout's
 * create found or made them by the address typed). An order with nobody linked (a phone order, or an address that
 * only looks like one on file) finds its person by the address the link was emailed to, and only on the move to
 * pay at the door.
 */
const LINK_PERSON = { identity: { table: "customers", email: "email", link: "customer_id", on: { to: "door" } } };
const WITH_ORDER = { level: "verified", visibleWith: { table: "orders", via: "order_id" } };
/**
 * "Send it again" from the checkout's own link: the confirm email made again with a new confirm code (the old
 * one opens nothing from then on), to the order's own address, only while the order waits for it. A waitlist
 * offer claimed by transfer (its own email, by the offer's end) is not sent again from here: the box office can.
 */
const SEND_AGAIN = {
  newLink: { column: "confirm_token", kind: "transfer-confirm", when: { where: [{ column: "status", eq: "confirming" }, { column: "offer_until", isNull: true }] } },
};

/** The order's column for the version of the legal texts its buyer was shown (`tables.ts`). */
const LEGAL_VERSION = "legal_version";

/** An order's own changes, through a signed-in session or its own link. */
function orderEntry(keyed: Record<string, unknown>, who: Record<string, unknown>) {
  return {
    // Choosing how to pay, letting a checkout go, keeping tickets after a move. Never on to waiting for a
    // transfer: the emailed confirm does that. "No charge" is for a free show's places only: the order's own
    // rule refuses it while anything is to pay. Paying online moves the order on to `paying`, never to paid:
    // only a payment Adminium took does that. Which move is allowed from where is the order's own rule.
    table: "orders",
    ...keyed,
    methods: ["GET", "PATCH"],
    ...who,
    select: ORDER_SELECT,
    // `early_start`: the buyer's ask to start a course within the 14 days, ticked at "Order and pay". `legal_version`:
    // the version of the legal texts the page showed at that press (Adminium 0.3.89 takes a newer one than the hold's
    // and stamps it again; the same one is dropped; an older one refused). The page sends it only where the install's
    // config names the column for this door.
    // …and the buyer's own "Don't ask me to review this order", at "Order and pay": this order only, no consent kept
    // (the newsletter's tick is the order's one consent box).
    writable: ["status", "buyer_name", "opt_in", "answers", "access_note", "language", "kept_at", "early_start", "no_review_request", LEGAL_VERSION],
    writableValues: { status: ["paying", "confirming", "door", "no_charge", "let_go"] },
    writableWhen: { status: LIVE_ORDER },
    documents: ["receipt"],
    consent: NEWS_TICK,
  };
}

/** A ticket nobody else holds: a friend who accepted it has it now, with a code of their own. */
const NOBODY_ELSE = { holder_customer_id: [null] };

/**
 * A pay-at-the-door ticket its buyer may still cancel: before doors, and only while the door has taken no
 * money for it and not let it in.
 */
const UNTOUCHED_AT_DOOR = { status: ["valid"], order_status: ["door"], ...NOBODY_ELSE, collected: [null, 0], times_in: [null, 0] };
const BEFORE_DOORS = { event_id: { before: { column: "doors_at" } } };

/** An order's tickets: read with the order, and the changes a buyer makes to them. */
function ticketEntries(keyed: Record<string, unknown>) {
  return [
    // Send a ticket to a friend or take it back; ask for a refund or withdraw the ask (a paid order's only, inside
    // the refund window: both the ticket's own rules). Only once the order is confirmed, and only while nobody
    // else holds the ticket.
    {
      table: "tickets",
      ...keyed,
      methods: ["GET", "PATCH"],
      ...WITH_ORDER,
      select: TICKET_SELECT,
      writable: ["status", "pending_email", "pending_name"],
      writableValues: { status: ["offered", "valid", "refund_asked"] },
      writableWhen: { status: ["valid", "offered", "refund_asked"], ...NOBODY_ELSE, order_status: ["door", "no_charge", "paid"] },
      limits: { perValue: { columns: ["pending_email"], n: 5 }, plainText: ["pending_name"] },
      withhold: WITHHOLD,
    },
    // The names on the tickets and their answers: from the moment the places are held (checkout asks
    // for them then), for as long as the order lives and nobody else holds the ticket.
    {
      table: "tickets",
      ...keyed,
      methods: ["PATCH"],
      ...WITH_ORDER,
      select: TICKET_SELECT,
      writable: ["holder_name", "answers"],
      writableWhen: { status: ["valid", "offered", "refund_asked"], ...NOBODY_ELSE, order_status: NAMED },
      limits: { plainText: ["holder_name"] },
      withhold: WITHHOLD,
    },
    // A place handed to the show's waitlist: the places of a waitlist offer not wanted, before the claim; and a
    // pay-at-the-door ticket its buyer cancels on a show that keeps a waitlist (said so: "buyer"), as the box
    // office's cancel does there — never straight back on sale past the people waiting.
    {
      table: "tickets",
      ...keyed,
      methods: ["PATCH"],
      ...WITH_ORDER,
      select: TICKET_SELECT,
      writable: ["status", "cancel_cause"],
      writableValues: { status: ["returned"], cancel_cause: ["buyer"] },
      writableWhen: { ...UNTOUCHED_AT_DOOR, order_status: ["offered", "door"], waitlist_on: [true], ...BEFORE_DOORS },
      withhold: WITHHOLD,
    },
    // Cancel a ticket nothing was paid for, until doors, on a show that keeps no waitlist: back on sale.
    {
      table: "tickets",
      ...keyed,
      methods: ["PATCH"],
      ...WITH_ORDER,
      select: TICKET_SELECT,
      writable: ["status"],
      writableValues: { status: ["cancelled"] },
      defaults: { cancel_cause: "buyer" },
      writableWhen: { ...UNTOUCHED_AT_DOOR, waitlist_on: [false], ...BEFORE_DOORS },
      withhold: WITHHOLD,
    },
  ];
}

/** A row of an announced (or cancelled) show. */
const PUBLISHED = { column: "event_status", op: "in", value: ["published", "cancelled"] };

export const PUBLIC_KEYS = { link: {}, confirm: {}, ticket: {} };

export const PUBLIC_ACCESS = [
  // ── the person who signs in with a link emailed to them ─────────────────────
  {
    table: "customers",
    methods: ["GET", "PATCH"],
    select: ["name", "email", "opt_in"],
    // The newsletter is never set by hand here: only the checkout's tick, kept in the consent log, says yes.
    writable: ["name"],
    claim: { verify: "email-link", email: "email" },
    humanCheck: true,
    // Deleting their details also stops their orders' own links: an old email no longer opens a name and an address.
    forget: { columns: ["email", "name", "opt_in"], stamp: "forgotten_at", links: true },
  },
  orderEntry({}, SIGNED_IN),
  ...ticketEntries({}),
  // A ticket a friend sent them, once they accepted it.
  {
    table: "tickets",
    methods: ["GET"],
    level: "verified",
    claimedBy: { table: "customers", column: "holder_customer_id" },
    select: ["id", "ticket_type_id", "event_id", "status", "name", "due", "collected", "code", "holder_name", "admits_day1", "admits_day2", "admits_day3"],
  },
  { table: "waitlist", methods: ["GET", "PATCH"], ...SIGNED_IN, select: ["id", "event_id", "qty", "status", "order_id", "offer_until"], writable: ["status"], writableValues: { status: ["left"] }, writableWhen: { status: ["waiting"] } },
  { table: "reminders", methods: ["GET"], ...SIGNED_IN, select: ["id", "event_id", "ticket_type_id", "target"] },
  // The venue's bank details, for a transfer: only for a person whose session is proved.
  { table: "settings", methods: ["GET"], level: "verified", select: BANK_SELECT },

  // ── the venue and its shows ─────────────────────────────────────────────────
  // Open on every customer surface, a closed one and one for invited guests too: the venue's name, address and own
  // footer lines its gate, its legal pages and its footer say (Adminium 0.3.83+).
  { table: "settings", methods: ["GET"], select: SETTINGS_SELECT, pictures: ["logo"], everySurface: true },
  { table: "rooms", methods: ["GET"], select: ["id", "name", "kind", "note", "access_text", "position"] },
  // A look at one event's page is counted for the owner's Visitors tab (Adminium 0.3.98).
  {
    table: "events",
    methods: ["GET"],
    select: EVENT_SELECT,
    filters: [{ column: "status", op: "in", value: ["published", "cancelled"] }],
    pictures: ["image"],
    counted: COUNTED_EVENTS,
  },
  // A show's days, acts, types and questions: only an announced show's (a draft's stay the box office's).
  { table: "event_days", methods: ["GET"], select: ["id", "event_id", "day", "doors_at", "last_entry_at", "curfew_at"], filters: [PUBLISHED] },
  // The acts by name; their times only once the show's set times are up.
  { table: "acts", methods: ["GET"], select: ["id", "event_id", "name", "room_id", "day", "position"], filters: [PUBLISHED] },
  {
    table: "acts",
    methods: ["GET"],
    select: ["id", "event_id", "name", "room_id", "day", "starts_at", "ends_at", "position"],
    filters: [{ column: "sets_published", op: "eq", value: true }, PUBLISHED],
  },
  { table: "ticket_types", methods: ["GET"], select: TYPE_SELECT, filters: [{ column: "visibility", op: "eq", value: "public" }, PUBLISHED] },
  // A type behind a code, shown to the person who typed it.
  {
    table: "ticket_types",
    methods: ["GET"],
    select: TYPE_SELECT,
    filters: [{ column: "visibility", op: "eq", value: "code" }, PUBLISHED],
    unlockBy: { table: "codes", column: "code", link: "unlocks_type_id", where: [{ column: "active", eq: true }] },
  },
  { table: "questions", methods: ["GET"], select: ["id", "event_id", "text", "kind", "options", "per", "required", "position"], filters: [PUBLISHED] },
  // What is left of each type of a show: said only when little is.
  { table: "tickets", kind: "availability", methods: ["GET"], under: "event_id", showLeft: { belowShare: 15 } },

  // ── buying tickets ──────────────────────────────────────────────────────────
  {
    table: "orders",
    methods: ["POST"],
    level: "verified",
    humanCheck: true,
    select: CREATED_SELECT,
    // `legal_version`: the version of the legal texts the page showed at the hold, sent only where the install's config
    // names the column (an install still on 0.2.7 takes none), and kept by Adminium.
    writable: ["event_id", "room_id", "buyer_name", "email", "code_text", "client_key", "opt_in", "answers", "access_note", "language", LEGAL_VERSION],
    requires: ["email", "buyer_name"],
    claimedBy: { table: "customers", column: "customer_id", optional: true },
    identity: { table: "customers", email: "email", link: "customer_id", fill: { name: "buyer_name", language: "language" } },
    consent: NEWS_TICK,
    shareLink: "link_token",
    // The room the page sends is the show's own: a code for a room is found by it, and a wrong one buys nothing.
    agrees: [{ column: "room_id", eq: { via: "event_id", column: "room_id" } }],
    anonymous: { perValue: { columns: ["email"], n: 20 }, plainText: ["buyer_name"] },
    children: {
      tickets: {
        via: "order_id",
        // Each ticket names its type; Adminium takes its show from it and checks it is the order's.
        writable: ["ticket_type_id", "holder_name", "answers"],
        requires: ["ticket_type_id"],
        select: ["id", "ticket_type_id", "name", "price", "discount", "due", "holder_name", "position"],
        min: 1,
        max: 12,
        agrees: [
          { column: "ticket_type_id", path: ["event_id"], eq: { parent: "event_id" } },
        ],
        // Of each type, no fewer than its "At least" and no more than its "At most in one order" (either left empty: no bound).
        counts: [{ by: ["ticket_type_id"], min: "min_per_order", max: "max_per_order" }],
      },
    },
    dryRun: true,
    expect: "total",
    clientKey: "client_key",
  },
  {
    table: "waitlist",
    methods: ["POST"],
    level: "verified",
    humanCheck: true,
    select: ["id", "event_id", "qty", "status"],
    writable: ["event_id", "email", "qty"],
    requires: ["email"],
    claimedBy: { table: "customers", column: "customer_id", optional: true },
    identity: { table: "customers", email: "email", link: "customer_id" },
    anonymous: { perValue: { columns: ["email"], n: 5 } },
    requireSetting: [setting("waitlist_on")],
  },
  {
    table: "reminders",
    methods: ["POST"],
    level: "verified",
    humanCheck: true,
    select: ["id", "event_id", "ticket_type_id", "target"],
    writable: ["event_id", "ticket_type_id", "target", "email"],
    requires: ["email"],
    claimedBy: { table: "customers", column: "customer_id", optional: true },
    identity: { table: "customers", email: "email", link: "customer_id" },
    anonymous: { perValue: { columns: ["email"], n: 10 } },
  },

  // ── one order, by its own link ──────────────────────────────────────────────
  orderEntry({ key: "link" }, { ...OWN_LINK, ...LINK_PERSON, ...SEND_AGAIN }),
  ...ticketEntries({ key: "link" }),
  { table: "settings", key: "link", methods: ["GET"], level: "verified", select: BANK_SELECT },

  // ── confirming a bank-transfer checkout, by the code emailed only for it ────
  {
    table: "orders",
    key: "confirm",
    methods: ["GET", "PATCH"],
    claim: { by: "token", column: "confirm_token", own: true, address: "email" },
    select: ["id", "number", "status", "event_id", "total", "ticket_count", "held_until", "offer_until", "pay_by", "training"],
    // The confirm page's "Order and pay" is a press that makes the duty to pay: it carries the version it showed.
    writable: ["status", LEGAL_VERSION],
    writableValues: { status: ["awaiting_transfer"] },
    writableWhen: { status: ["confirming"] },
  },
  { table: "settings", key: "confirm", methods: ["GET"], level: "verified", select: BANK_SELECT },

  // ── "Cancel a contract": anyone, signed in or not, on every surface ─────────
  // The legal kit's entry: behind the person check, capped (2 a day per address, 3 an hour per visitor, 30 an hour),
  // nothing read back but the reference and the time, so the answer is the same whether an order of that number
  // exists or not.
  withdrawEntry(),

  // ── one ticket a friend sent, by the link emailed to that friend ────────────
  {
    table: "tickets",
    key: "ticket",
    methods: ["GET", "PATCH"],
    claim: { by: "token", column: "link_token", own: true, address: ["pending_email", "holder_email"] },
    // The code only once the ticket is theirs: before they accept, the ticket still belongs to the sender.
    select: ["id", "ticket_type_id", "event_id", "status", "name", "due", "collected", "code", "pending_name", "holder_name", "sender_name", "offer_until", "accepted_at"],
    withhold: { columns: ["code"], when: { where: [{ column: "holder_customer_id", isNull: true }] } },
    writable: ["status", "holder_name"],
    requires: ["status", "holder_name"],
    writableValues: { status: ["valid"] },
    writableWhen: { status: ["offered"] },
    limits: { plainText: ["holder_name"] },
    // The friend is found (or made) only by the save that accepts the ticket.
    identity: { table: "customers", email: "pending_email", link: "holder_customer_id", fill: { name: "holder_name" }, on: { to: "valid" } },
  },
];
