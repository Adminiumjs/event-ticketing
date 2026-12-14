/**
 * The venue's tables, as the manifest asks Adminium to make them.
 *
 * Everything the audience site, the box office, the door and the dashboard
 * read or write is here, and so is every rule the server keeps on their
 * behalf — a rule the browser keeps is a rule another browser can skip:
 *
 *   - an order's number runs without gaps from the first number in Settings;
 *     each ticket copies its type's price when it is made, its discount comes
 *     from the code the order carries, and the order's total, what came in,
 *     what went back and what is still owed are worked out by the server,
 *     never sent by a page;
 *   - a ticket type sells no more than its size, the show no more than the
 *     room less its guest places, and a checkout holds its places for ten
 *     minutes; a place a waitlist is owed is counted but not sold to the
 *     public; a guest list keeps no more people than its places; a door takes
 *     each ticket's money once;
 *   - an order moves held → paid, at the door, by transfer or at no charge,
 *     and the clock lets a checkout, an offer or an unpaid transfer go;
 *   - a ticket is let in once a day, only on a day its type admits, only at
 *     the door of its own show, only inside the day's window and only when
 *     it is paid for (or its door money has just been taken).
 *
 * The venue's own words — the shows, the ticket types, the notes — are the
 * venue's, shown as typed.
 */
import { euSettingsColumns, receiptLinkColumn, withdrawalsTable } from "@adminiumjs/legal-kit/manifest";

import { l, type Labels } from "./labels.ts";

type Tone = "pos" | "warn" | "danger" | "info" | "neutral" | "accent";

export interface Column {
  ref: string;
  type: "int" | "text" | "decimal" | "bool" | "enum" | "date" | "timestamptz" | "fk" | "json";
  role?: "pk" | "created_at";
  semantic?: "name" | "email" | "image" | "money";
  nullable?: true;
  enum?: string[];
  references?: string;
  default?: string | number | boolean;
  maxLength?: number;
  unique?: true;
  index?: true;
  scale?: number | "currency";
  rules?: Record<string, unknown>;
  label?: Labels | Record<string, string>;
}

export interface Table {
  ref: string;
  label: Labels | Record<string, string>;
  labelPlural: Labels | Record<string, string>;
  keyField?: string;
  unique?: string[][];
  capacity?: Record<string, unknown> | Record<string, unknown>[];
  states?: Record<string, unknown>;
  /** The law makes the venue keep these rows (a sale's record): an erasure leaves them as they are. */
  keep?: { law: "tax" | "health" | "contract" | "safety" };
  /** What a review of a row is about, and who may write it: kept by an add-on. */
  review?: Record<string, unknown>;
  columns: Column[];
}

/** A sale's record, kept for the tax years whoever asks to be forgotten. */
const KEPT_FOR_TAX = { law: "tax" } as const;

// ── column makers ───────────────────────────────────────────────────────────

const id: Column = { ref: "id", type: "int", role: "pk" };
const opt = { nullable: true } as const;

function text(ref: string, maxLength: number, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "text", maxLength, label: l(label), ...more };
}
function int(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "int", label: l(label), ...more };
}
function bool(ref: string, label: string, value: boolean, more: Partial<Column> = {}): Column {
  return { ref, type: "bool", default: value, label: l(label), ...more };
}
function fk(ref: string, references: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "fk", references, label: l(label), ...more };
}
function at(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "timestamptz", label: l(label), ...more };
}
function json(ref: string, label: string): Column {
  return { ref, type: "json", nullable: true, label: l(label) };
}
/** A price the venue types: the connection's currency decides the places. */
function price(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "decimal", scale: "currency", label: l(label), ...more };
}
/** Money Adminium works out. */
function money(ref: string, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label), rules };
}
/** A whole number Adminium works out. */
function worked(ref: string, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "int", nullable: true, label: l(label), rules };
}
/** A wall time on the venue's clock, "18:00". */
function clock(ref: string, label: string, value: string): Column {
  return { ref, type: "text", maxLength: 5, default: value, label: l(label) };
}
/** An enum, each value labelled, with tones where a list shows it as a chip. */
function choice(
  ref: string,
  label: string,
  values: Record<string, string>,
  more: Partial<Column> & { tones?: Record<string, Tone> } = {},
): Column {
  const { tones, rules, ...rest } = more;
  return {
    ref,
    type: "enum",
    enum: Object.keys(values),
    label: l(label),
    ...rest,
    rules: {
      ...rules,
      enumLabels: {
        labels: Object.fromEntries(Object.entries(values).map(([value, word]) => [value, l(word)])),
        ...(tones === undefined ? {} : { tones }),
      },
    },
  };
}

const stamp = (set: unknown, on: unknown) => ({ stamp: { set, on } });
const onCreate = "create";
const onStatus = (...values: string[]) => ({ column: "status", values });
const onState = (...values: string[]) => ({ column: "state", values });
export const setting = (column: string) => ({ table: "settings", column });
const voidedNow = { column: "voided", values: [true] };
/** An offer or a send ends at doors at the latest. */
const DOORS = { column: "doors_at", via: "event_id" };
const copyOf = (via: string, from: string, follow = false) => ({ copy: { via, from, mode: "always", ...(follow ? { follow: true } : {}) } });
/** A 1 or a 0 a condition reads: a formula fills only a number. */
const yes = (condition: unknown) => ({ formula: { if: [condition, 1, 0] } });
/** A room's places less the show's guest-list places. */
const ROOM_LEFT = { sub: ["room_capacity", "guest_places"] };
const eq = (column: string, value: string | number | boolean) => ({ eq: [column, value] });

// ── the words the tables share ──────────────────────────────────────────────

/** The eight languages an order may be kept in, by their own names. */
export const LANGUAGES: Record<string, string> = {
  "en-US": "English",
  "de-DE": "Deutsch",
  "fr-FR": "Français",
  "da-DK": "Dansk",
  "cs-CZ": "Čeština",
  "ar-EG": "العربية",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

/** A language column: the emails read their language from it. */
function language(ref: string): Column {
  return {
    ref,
    type: "text",
    maxLength: 16,
    nullable: true,
    label: l("Language"),
    rules: { options: { values: Object.entries(LANGUAGES).map(([value, label]) => ({ value, label })) } },
  };
}

export const ORDER_STATUSES = {
  held: "In checkout",
  paying: "Paying online",
  confirming: "Confirming by email",
  offered: "Offered",
  door: "Pay at the door",
  awaiting_transfer: "Awaiting transfer",
  overdue: "Transfer overdue",
  released: "Released",
  no_charge: "No charge",
  paid: "Paid",
  not_collected: "Didn't come",
  let_go: "Let go",
  expired: "Expired",
  cancelled: "Cancelled",
} as const;
export type OrderStatus = keyof typeof ORDER_STATUSES;

/** An order that still holds its places and its money: every other one's total reads 0. */
export const LIVE_ORDER: OrderStatus[] = [
  "held",
  "paying",
  "confirming",
  "offered",
  "door",
  "awaiting_transfer",
  "overdue",
  "no_charge",
  "paid",
  "not_collected",
];
/**
 * The orders a ticket counts against its type, its show and its room while in. An order paying online counts by
 * its state, never by the clock: its places are not sold again while the money is landing, and only its own timed
 * move lets them go.
 */
export const COUNTING_ORDER: OrderStatus[] = ["held", "paying", "confirming", "offered", "door", "awaiting_transfer", "overdue", "no_charge", "paid"];
/** The orders whose tickets the clock may still take back: a checkout, a claim being confirmed, a waitlist offer. */
export const HOLDING_ORDER: OrderStatus[] = ["held", "confirming", "offered"];
/** Unpaid by transfer: the codes of these orders' tickets never leave Adminium. */
export const UNPAID_TRANSFER: OrderStatus[] = ["held", "confirming", "awaiting_transfer", "overdue", "released"];
/**
 * The orders a buyer pays online: a checkout or a waitlist offer paying now, and an order that still owes money
 * the box office sends a pay link for (to pay at the door, or waiting for a transfer).
 */
export const PAYABLE_ORDER: OrderStatus[] = ["paying", "door", "awaiting_transfer", "overdue", "released", "not_collected"];

export const TICKET_STATUSES = {
  valid: "Valid",
  offered: "Sent to a friend",
  refund_asked: "Refund asked",
  returned: "Back for the waitlist",
  released: "Back on sale",
  cancelled: "Cancelled",
} as const;
/** A ticket someone may still use. */
export const LIVE_TICKET = ["valid", "offered", "refund_asked"];

/**
 * Why an order or a ticket was cancelled, written in the same write as the
 * move: the emails are picked by it, never by the status alone.
 */
export const CANCEL_CAUSES = {
  show: "The show was cancelled",
  box_office: "The box office cancelled it",
  request: "A refund request was approved",
  buyer: "The buyer cancelled it",
  claim: "Part of a waitlist offer not claimed",
  waitlist_ended: "Back on sale at doors",
} as const;

/**
 * What kind of ticket a type is. A code names a kind, not a type's own name,
 * so "every Main Hall show, Standard tickets" is one code: Adminium compares
 * the kinds, which it cannot do with two names typed by people.
 */
export const TICKET_KINDS = {
  standard: "Standard",
  early: "Early entry",
  balcony: "Balcony",
  pass: "Weekend pass",
  day: "Day ticket",
  place: "Place",
  presale: "Presale",
  register: "Register",
  comp: "Comps",
  other: "Other",
} as const;
/** The kinds a code may be limited to. */
export const CODE_KINDS = ["standard", "early", "balcony", "pass", "day", "place", "presale"] as const;

/** The outbox's kinds, as the Messages page names them. */
export const EMAIL_KINDS: Record<string, string> = {
  tickets: "Your tickets",
  "tickets-paid": "Your tickets (paid at the box office)",
  "tickets-online": "Your tickets (paid online)",
  "transfer-confirm": "Confirm your order",
  "transfer-confirm-offer": "Confirm your waitlist tickets",
  "transfer-waiting": "Waiting for your transfer",
  "transfer-reminder": "Reminder: your transfer",
  "transfer-released": "Your tickets went back on sale",
  "payment-received": "Payment received",
  "friend-offer": "A ticket from a friend",
  "friend-ready": "Your ticket is ready",
  "friend-returned": "Your ticket came back",
  "holder-set": "A ticket in your name",
  "waitlist-offer": "Tickets are back",
  "on-sale": "On sale soon",
  "on-sale-presale": "Presale soon",
  moved: "Your show has moved",
  "cancelled-paid": "Your show is cancelled (paid)",
  "cancelled-unpaid": "Your show is cancelled (nothing paid)",
  "cancelled-online": "Your show is cancelled (paid online)",
  "moved-holder": "Your show has moved (a friend's ticket)",
  "cancelled-holder": "Your show is cancelled (a friend's ticket)",
  tonight: "See you tonight",
  tomorrow: "See you tomorrow",
  "tonight-holder": "See you tonight (a friend's ticket)",
  "tomorrow-holder": "See you tomorrow (a friend's ticket)",
  "refund-recorded": "Refund recorded",
  "refund-sent": "Refund sent",
  "tickets-cancelled": "Tickets cancelled",
  "refund-declined": "Refund request declined",
  broadcast: "A message about your show",
  "broadcast-holder": "A message about your show (a friend's ticket)",
  "withdrawal-receipt": "Cancellation received",
  "review-request": "Review request",
  "review-reminder": "Review reminder",
};

// ── the rules the tables keep ───────────────────────────────────────────────

/**
 * An order's own clock: a checkout, a claim being confirmed and a waitlist
 * offer each run out; an unpaid transfer is overdue at its deadline and let
 * go after the grace hours; a pay-at-the-door order nobody collected is
 * marked when the show's last day ends.
 */
const ORDER_TIMED = [
  { from: "held", to: "expired", at: { column: "held_until" } },
  // Paying online keeps the checkout's own hold (or the offer's end): it waits while a payment is landing.
  { from: "paying", to: "expired", at: { column: "offer_until", or: [{ column: "held_until" }] }, waitsForPayment: true },
  { from: "confirming", to: "expired", at: { column: "offer_until", or: [{ column: "held_until" }] } },
  { from: "offered", to: "expired", at: { column: "offer_until" } },
  { from: "awaiting_transfer", to: "overdue", at: { column: "pay_by" } },
  { from: "overdue", to: "released", at: { column: "pay_by", plus: { hours: setting("release_after_hours") } } },
  { from: "door", to: "not_collected", at: { column: "ends_at" } },
];

/** Paid: only when nothing is owed. */
const PAID = { to: "paid", requires: { where: [{ column: "balance", lte: 0 }] } };
/** An order made at a distance: online, or a waitlist offer (made by the box office, claimed by the buyer online). */
const BOUGHT_AT_A_DISTANCE = { or: [eq("channel", "online"), { neq: ["waitlist_id", 0] }] };
/**
 * A course bought online that starts within 14 days moves on only once its buyer asked for the early start (the
 * order's own `early_start_missing`): without the ask the venue could not start it inside the withdrawal period.
 */
const EARLY_START_ASKED = { column: "early_start_missing", lte: 0 };
/** Pay at the door: switched on in Settings, and no ticket of the order is one its type keeps from the door. */
const DOOR = {
  to: "door",
  requires: { setting: [{ table: "settings", column: "door_on", eq: true }], where: [{ column: "no_door", lte: 0 }, EARLY_START_ASKED] },
};
/**
 * A bank transfer: switched on in Settings, no ticket of the order kept from it by its type, and not in the last
 * days before the show (Settings' "No transfers in the last days before a show", counted back from the doors).
 */
const TRANSFER_OPEN = {
  setting: [{ table: "settings", column: "transfer_on", eq: true }],
  time: { before: { column: "doors_at", minus: { days: setting("transfer_cutoff_days") } } },
};
const CONFIRMING = { to: "confirming", requires: { ...TRANSFER_OPEN, where: [{ column: "no_transfer", lte: 0 }, EARLY_START_ASKED] } };
/** The box office takes a phone order by transfer straight to waiting, with the buyer's email. */
const AWAITING_BY_STAFF = {
  to: "awaiting_transfer",
  requires: { ...TRANSFER_OPEN, where: [{ column: "email", isNull: false }, { column: "no_transfer", lte: 0 }] },
};
const CANCELLED = { to: "cancelled", requires: { where: [{ column: "cancel_cause", isNull: false }] } };
/** No payment for the order on its way: a move off paying online waits for it. */
const NOT_LANDING = { noPaymentInFlight: true };
const inFlightFree = (move: { to: string; requires: Record<string, unknown> }) => ({ ...move, requires: { ...move.requires, ...NOT_LANDING } });
/** Paying online: only an order with something to pay, and a course's early-start ask made where it is needed. */
const PAYING = { to: "paying", requires: { where: [{ column: "total", gt: 0 }, EARLY_START_ASKED] } };
/**
 * At no charge: only an order with nothing to pay (a free show's places, comps). Its tickets count as paid at
 * the door, so a priced order may never be moved here — by its buyer or by anyone.
 */
const NO_CHARGE = { to: "no_charge", requires: { where: [{ column: "total", lte: 0 }] } };

const ORDER_STATES = {
  column: "status",
  initial: "held",
  // "Paid by card at 14:30 by Priya": a second screen's tap is refused, naming the first.
  strict: true,
  moves: {
    held: [DOOR, CONFIRMING, NO_CHARGE, AWAITING_BY_STAFF, PAID, PAYING, "offered", "let_go", "expired", CANCELLED],
    // Paid when the money lands; or another way to pay chosen while the hold runs — never while a payment for it
    // is landing (the buyer is told to wait, rather than leaving the order to pay twice).
    paying: [PAID, inFlightFree(DOOR), inFlightFree(CONFIRMING), { to: "let_go", requires: NOT_LANDING }, "expired", CANCELLED],
    // The only way on to waiting is the confirm link in the email: no key the page holds lists it.
    confirming: ["awaiting_transfer", DOOR, NO_CHARGE, "let_go", "expired", CANCELLED],
    offered: [DOOR, CONFIRMING, NO_CHARGE, PAYING, "expired", CANCELLED],
    door: [PAID, { to: "not_collected", requires: { where: [{ column: "balance", gt: 0 }] } }, CANCELLED],
    awaiting_transfer: [PAID, "overdue", CANCELLED],
    overdue: [PAID, "released", CANCELLED],
    released: [PAID],
    no_charge: [CANCELLED],
    paid: [CANCELLED],
    not_collected: [PAID],
  },
  timed: ORDER_TIMED,
  // A new order only for a show on sale whose last night has not ended: a cancelled, un-announced or past show sells
  // nothing, whoever writes, however long a page was left open.
  create: {
    requires: {
      linked: [{ via: "event_id", where: [{ column: "status", eq: "published" }] }],
      time: { before: { column: "ends_at", via: "event_id", or: [{ column: "curfew_at", via: "event_id" }] } },
    },
  },
  // A waitlist entry follows its offer: claimed when the offer is taken, missed when it runs out.
  effects: [
    { on: { to: "door" }, via: "waitlist_id", set: { status: "claimed" } },
    { on: { to: "confirming" }, via: "waitlist_id", set: { status: "claimed" } },
    { on: { to: "no_charge" }, via: "waitlist_id", set: { status: "claimed" } },
    { on: { to: "paying" }, via: "waitlist_id", set: { status: "claimed" } },
    { on: { to: "expired" }, via: "waitlist_id", set: { status: "missed" } },
  ],
};

/**
 * A ticket's type sells no more than its size, the show no more than the
 * room less its guest places; a checkout, a claim being confirmed and an
 * offer hold their places until their time runs out; a place the waitlist is
 * owed counts for the public and not for the box office.
 */
const TICKET_POOL = {
  kind: "parent",
  via: "ticket_type_id",
  size: { column: "capacity" },
  window: { opens: "sales_start", closes: "sales_end" },
  perWrite: { max: { column: "max_per_order" }, within: "order_id" },
  also: [{ via: "event_id", size: { column: "sell_limit" } }],
  lockBy: "event_id",
  countWhere: [
    { column: "status", values: [...LIVE_TICKET, "returned"] },
    { via: "order_id", column: "status", values: COUNTING_ORDER },
  ],
  hold: { via: "order_id", states: HOLDING_ORDER, column: { column: "offer_until", via: "waitlist_id", or: [{ column: "held_until" }] } },
  reserved: { states: ["returned"] },
};

/**
 * A refund is asked for inside the show's refund window, until its refund
 * date (the editor fills it from the refund days), and only of a paid order:
 * nothing paid, nothing to ask back. A show with no refund date takes no
 * refund requests.
 */
const REFUND_ASK = { to: "refund_asked", requires: { where: [{ column: "order_status", eq: "paid" }], time: { before: { column: "refund_until", via: "event_id" } } } };

const TICKET_STATES = {
  column: "status",
  initial: "valid",
  strict: true,
  moves: {
    valid: ["offered", REFUND_ASK, { to: "cancelled", requires: { where: [{ column: "cancel_cause", isNull: false }] } }, "returned"],
    offered: ["valid", { to: "cancelled", requires: { where: [{ column: "cancel_cause", isNull: false }] } }],
    refund_asked: ["valid", { to: "cancelled", requires: { where: [{ column: "cancel_cause", isNull: false }] } }, "returned"],
    returned: ["released"],
  },
  // A friend who did not accept in time: the ticket comes back, and the link sent to them stops (their name
  // stays, so the door still finds the ticket by it).
  timed: [
    { from: "offered", to: "valid", at: { column: "offer_until" }, set: { pending_email: null, lapsed: true } },
    // A place still back for the waitlist at doors goes on sale at the door.
    { from: "returned", to: "released", at: { column: "doors_at" } },
  ],
  // "Stop selling": a type the box office stopped takes no new ticket, from anyone; nor does a type of a show that
  // is not on sale (cancelled, or taken back to a draft).
  // A ticket is sent with its show, which must be its type's and its order's.
  create: {
    requires: {
      where: [{ column: "right_show", eq: 1 }],
      linked: [{ via: "ticket_type_id", where: [{ column: "selling", eq: true }, { column: "event_status", eq: "published" }] }],
    },
  },
};

/**
 * A check-in is a row, one a ticket a day. It is let in only when the ticket
 * is valid (or offered to a friend: its old code still works), paid for, for
 * the show whose day the door is running, on a day its type admits, and
 * inside that day's window — from doors less the check-in minutes to last
 * entry (or the curfew, when a day has no last entry). An offline scan is
 * judged at the time it was scanned.
 */
const CHECK_IN_STATES = {
  column: "status",
  initial: "in",
  moves: {},
  create: {
    requires: {
      where: [
        { column: "right_show", eq: 1 },
        { column: "admitted", eq: 1 },
      ],
      linked: [
        { via: "ticket_id", where: [{ column: "status", in: ["valid", "offered"] }, { column: "settled", eq: 1 }] },
      ],
      time: {
        after: { column: "doors_at", via: "event_day_id", minus: { minutes: setting("check_in_minutes") } },
        before: { column: "last_entry_at", via: "event_day_id", or: [{ column: "curfew_at", via: "event_day_id" }] },
      },
    },
  },
};

/** Whether a ticket's kind is one its order's code applies to (any kind, when the code names none). */
const KIND_MATCH = {
  if: [
    { isNull: "code_type_kind" },
    1,
    { if: [{ or: CODE_KINDS.map((k) => ({ and: [eq("kind", k), eq("code_type_kind", k)] })) }, 1, 0] },
  ],
};

/** What a ticket's code takes off: a share of its price, or an amount — never more than the price. */
const DISCOUNT = {
  if: [
    { and: [eq("code_kind", "percent"), eq("kind_match", 1)] },
    { min: ["price", { round: { div: [{ mul: ["price", { coalesce: ["code_value", 0] }] }, 100] } }] },
    { if: [{ and: [eq("code_kind", "amount"), eq("kind_match", 1)] }, { min: ["price", { coalesce: ["code_value", 0] }] }, 0] },
  ],
};

/** Paid for: the order is paid or at no charge, or this ticket's door money has been taken. */
const SETTLED = {
  if: [
    {
      or: [
        eq("order_status", "paid"),
        eq("order_status", "no_charge"),
        { and: [eq("order_status", "door"), { gte: [{ coalesce: ["collected", 0] }, { coalesce: ["due", 0] }] }] },
      ],
    },
    1,
    0,
  ],
};

/** A live ticket's own figure, 0 for one that is not live: an order adds only its live tickets. */
const live = (column: string) => ({ if: [{ or: LIVE_TICKET.map((s) => eq("status", s)) }, { coalesce: [column, 0] }, 0] });

/** An order's total: its live tickets less their discounts and any money given back as goodwill — 0 once it is not live. */
const ORDER_TOTAL = {
  if: [
    { or: LIVE_ORDER.slice(0, 8).map((s) => eq("status", s)) },
    { sub: [{ sub: [{ coalesce: ["subtotal", 0] }, { coalesce: ["discount", 0] }] }, { coalesce: ["adjusted", 0] }] },
    // A condition names eight values at most: the rest of the live states.
    { if: [{ or: LIVE_ORDER.slice(8).map((s) => eq("status", s)) }, { sub: [{ sub: [{ coalesce: ["subtotal", 0] }, { coalesce: ["discount", 0] }] }, { coalesce: ["adjusted", 0] }] }, 0] },
  ],
};

// ── the review request ──────────────────────────────────────────────────────

/**
 * Whether an order may be asked for a review once its buyer came (`orders.review_may`): made after the update
 * (`review_ask_from`), a customer's own (`customer_id`: a door sale has none, and no review is taken without one), not
 * refused at checkout, made online or by the box office who told the buyer, and paid for (`total` above 0: a free
 * order, and one cancelled or refunded whole, reads 0). Every condition nested, since a formula has no "not".
 */
const REVIEW_MAY = {
  if: [
    { isNull: "review_ask_from" },
    0,
    {
      if: [
        { isNull: "customer_id" },
        0,
        {
          if: [
            eq("no_review_request", true),
            0,
            { if: [{ and: [{ gt: [{ coalesce: ["total", 0] }, 0] }, { or: [eq("made_via", "online"), eq("told_reviews", true)] }] }, 1, 0] },
          ],
        },
      ],
    },
  ],
};

// ── the tables ──────────────────────────────────────────────────────────────

/** Every face an owner may choose over a skin (`src/view/skins/looks.ts`), by its id: a skin offers some of them. */
const FACE_CHOICES: Record<string, string> = {
  manrope: "Manrope",
  system: "The device's own",
  serif: "Serif",
  rounded: "Rounded",
  bricolage: "Bricolage Grotesque",
  "dm-sans": "DM Sans",
  fraunces: "Fraunces",
  "libre-franklin": "Libre Franklin",
  unbounded: "Unbounded",
  "inter-tight": "Inter Tight",
};

/**
 * The owner's theme over the chosen skin (the box office's Skin pane; `src/app/theme.ts` reads them), each empty until
 * set, so the skin decides and nothing a buyer sees changes on an update. The colours are `#rrggbb`, a light value
 * and an optional dark one, each held to AA by the audience site against the worn skin's own text before it is drawn;
 * the faces one of the worn skin's list; the corners a shape; What's on's sections in the owner's order (`-` =
 * hidden); the announcement one line of the owner's words and a link (a page of the venue's by its route id, or an
 * `https:` or `mailto:` address); the footer's own contact lines (in place of the © line) and links elsewhere. Not on
 * the Venue settings page: the Skin pane edits them, and checks them.
 */
export const THEME_SETTINGS: Column[] = [
  text("accent_2", 7, "Second accent", opt),
  text("accent_2_dark", 7, "Second accent, dark theme", opt),
  text("page_bg", 7, "Page background", opt),
  text("page_bg_dark", 7, "Page background, dark theme", opt),
  text("surface_bg", 7, "Surface colour", opt),
  text("surface_bg_dark", 7, "Surface colour, dark theme", opt),
  choice("heading_face", "Heading face", FACE_CHOICES, opt),
  choice("text_face", "Text face", FACE_CHOICES, opt),
  choice("shape", "Corners", { square: "Square", soft: "Slightly rounded", round: "Round" }, opt),
  text("home_sections", 120, "Home page sections", opt),
  { ref: "announcement_on", type: "bool", nullable: true, label: l("Announcement shown") },
  text("announcement_text", 160, "Announcement", { ...opt, rules: { personal: false } }),
  text("announcement_link", 300, "Announcement link", { ...opt, rules: { personal: false } }),
  text("announcement_link_label", 40, "Announcement link label", { ...opt, rules: { personal: false } }),
  text("footer_contact", 400, "Footer contact lines", { ...opt, rules: { personal: false } }),
  text("footer_links", 1000, "Footer links", { ...opt, rules: { personal: false } }),
];

/**
 * The settings columns only a box office manager writes: the site's look (its logo, line, accent pair, skin and the
 * owner's theme over it), set in the Skin pane. The box office keeps every other setting (`roles.ts`).
 */
export const LOOK_COLUMNS = ["logo", "tagline", "accent", "accent_dark", "skin", ...THEME_SETTINGS.map((c) => c.ref)];

export const TABLES: Table[] = [
  {
    ref: "settings",
    label: l("Venue settings"),
    labelPlural: l("Venue settings"),
    keyField: "venue_name",
    columns: [
      id,
      // The venue's name, address and e-mail are the owner's own, typed in Settings: a new install's first row (the
      // seed, below) holds none of them, so each may be empty until then. The box office's Settings asks for all three.
      text("venue_name", 80, "Venue name", opt),
      // A venue's own address and email, shown on its site and its emails: not a person's.
      text("address", 160, "Address", { ...opt, rules: { personal: false } }),
      text("contact_email", 254, "Contact email", { ...opt, semantic: "email", rules: { personal: false, validation: { format: "email" } } }),
      // The venue's own look on its site (`src/app/brand.ts`): its logo, the line under its name, its accent in each
      // theme. Each empty keeps the site's own (the waveform, no line, the magenta); an accent is held to AA whatever
      // is typed, and a value that is no colour is ignored.
      text("logo", 400, "Logo", { ...opt, semantic: "image" }),
      text("tagline", 60, "Tagline", opt),
      text("accent", 7, "Accent colour", opt),
      text("accent_dark", 7, "Accent colour, dark theme", opt),
      // The built-in skin the site wears (`src/view/skins/`): empty is the venue's own ("Venue"). A skin package the
      // venue attaches in Adminium is worn over any of them.
      choice("skin", "Skin", { venue: "Venue", poster: "Poster", editorial: "Editorial", afterhours: "Afterhours" }, opt),
      // The owner's theme over the skin (`THEME_SETTINGS`), set in the box office's Skin pane.
      ...THEME_SETTINGS,
      // Whether the venue sells to consumers in the EU (the owner's yes or no, left unsaid by default), and `eu_on`,
      // worked out by Adminium on every write of the row: 1 while the EU's consumer parts show, empty while they do
      // not. The venue keeps no country, so an unsaid switch shows them (the legal kit's rule: a venue that has said
      // nothing never loses a duty it may have). They are: the terms counted as needed, the withdrawal information's
      // page and "Cancel a contract" (a course or training keeps the right). Product research, not legal advice.
      ...(euSettingsColumns({ switch: "sells_eu", country: null }) as Column[]),
      // The venue's day starts here: a show running past midnight stays on tonight's door.
      clock("day_starts_at", "The venue day starts at", "06:00"),
      bool("door_on", "Pay at the door", true),
      bool("transfer_on", "Bank transfer", true),
      // With the payments taken online: a show cancelled gives the money back by itself, unless this is off.
      bool("auto_refund", "Refund cancellations automatically", true),
      text("bank_account_name", 80, "Account name", { ...opt, rules: { personal: false } }),
      text("bank_name", 80, "Bank", { ...opt, rules: { personal: false } }),
      text("bank_account_number", 34, "Account number", { ...opt, rules: { personal: false } }),
      text("bank_routing", 34, "Sort code or routing number", { ...opt, rules: { personal: false } }),
      int("transfer_days", "Days to pay by transfer", { default: 3, rules: { validation: { min: 1, max: 14 } } }),
      clock("transfer_time", "Transfers due by", "18:00"),
      int("transfer_cutoff_days", "No transfers in the last days before a show", { default: 3, rules: { validation: { min: 0, max: 30 } } }),
      int("release_after_hours", "Hours of grace before unpaid tickets go back on sale", { default: 24, rules: { validation: { min: 0, max: 168 } } }),
      int("hold_minutes", "Minutes a checkout holds tickets", { default: 10, rules: { validation: { min: 2, max: 60 } } }),
      int("offer_hours", "Hours a waitlist offer lasts", { default: 12, rules: { validation: { min: 1, max: 72 } } }),
      int("send_hours", "Hours a friend has to accept a ticket", { default: 48, rules: { validation: { min: 1, max: 168 } } }),
      int("refund_days", "Refunds close this many days before a show", { default: 7, rules: { validation: { min: 0, max: 60 } } }),
      text("refund_payback_text", 80, "When money goes back", { default: "within 5 working days" }),
      int("check_in_minutes", "Check-in opens this many minutes before doors", { default: 30, rules: { validation: { min: 0, max: 240 } } }),
      int("remind_lead_hours", "Hours before a sale the reminder goes", { default: 1, rules: { validation: { min: 1, max: 48 } } }),
      bool("tonight_email_on", "Send \"See you tonight\"", true),
      choice("default_age", "Age for new shows", { all: "All ages", "14_adult": "14+ with an adult", "16": "16+", "18": "18+" }, { default: "all" }),
      bool("accounts_on", "Sign in and My tickets", true),
      bool("waitlist_on", "Waitlists", true),
      bool("send_on", "Send a ticket to a friend", true),
      bool("codes_on", "Codes", true),
      bool("timetable_on", "Festival timetable", true),
      bool("questions_on", "Checkout questions", true),
      text("getting_there", 1000, "Getting there", opt),
      text("accessibility", 1000, "Accessibility", opt),
      text("policies", 1000, "Good to know", opt),
      text("faq", 1000, "Questions people ask", opt),
      int("number_start", "First order number", { default: 1001, rules: { validation: { min: 1 } } }),
      // ── review requests ──
      // The venue's own page on a review site, offered to everyone who sends a review, whatever the stars.
      text("review_link", 400, "Review us elsewhere (link)", { ...opt, rules: { personal: false, validation: { format: "url" } } }),
      // Off on an updated venue until the box office manager turns it on; a new install's first row asks (the seed).
      bool("reviews_on", "Ask buyers for a review", false),
      // The site shows the venue's published reviews. Off, Adminium serves none of them and publishes none.
      bool("reviews_public", "Show reviews on the site", true),
      // How a new review goes out (Adminium reads it as each review is taken): every one checked first, as an updated
      // venue keeps; published at once unless Adminium's filter holds it, as a new install starts (the seed); or
      // published at once with no filter. A review already sent never moves when this changes.
      choice("reviews_publish", "How new reviews go out", { check: "Check each one first", hold: "Publish at once, hold flagged ones", open: "Publish at once, no filter" }, { default: "check" }),
      // The Reviews pane's one note to an updated venue, offering "publish at once": shown once, until answered.
      bool("reviews_publish_asked", "Asked how reviews go out", false),
      // When the switch was last turned on: a review sent before it was sent while the site showed none, and is never
      // offered for publishing. Empty: on since the install.
      at("reviews_public_since", "Reviews shown since", { ...opt, rules: { personal: false, ...stamp("now", { column: "reviews_public", values: [true] }) } }),
      // The review e-mails' mark: 1 while the site shows reviews ("We publish good and bad reviews alike"), empty while
      // it does not (a block is sent only with a value). It reads the asking switch too: Adminium works a formula out
      // when a column it reads is written, and turning asking on is the save every venue that sends these e-mails made.
      worked("reviews_shown", "Reviews shown on the site", { personal: false, formula: { if: [{ and: [eq("reviews_on", true), eq("reviews_public", true)] }, 1, { div: [0, 0] }] } }),
    ],
  },
  {
    ref: "rooms",
    label: l("Room"),
    labelPlural: l("Rooms"),
    keyField: "name",
    columns: [
      id,
      text("name", 80, "Name"),
      int("capacity", "Capacity", { rules: { validation: { min: 1, max: 100000 } } }),
      choice("kind", "Kind", { room: "One room", both: "Both rooms" }, { default: "room" }),
      text("note", 160, "Note", opt),
      text("access_text", 500, "Getting in", opt),
      int("position", "Position", { default: 0 }),
    ],
  },
  {
    ref: "events",
    label: l("Show"),
    labelPlural: l("Shows"),
    keyField: "name",
    states: {
      column: "status",
      initial: "draft",
      moves: { draft: ["published"], published: ["cancelled", "draft"] },
    },
    columns: [
      id,
      text("slug", 80, "Address", { unique: true }),
      text("name", 120, "Name"),
      text("short_name", 40, "Short name", opt),
      text("support", 160, "With", opt),
      choice("kind", "Kind", { gig: "Gig", club: "Club night", comedy: "Comedy", talks: "Talk", festival: "Festival" }, { default: "gig" }),
      fk("room_id", "rooms", "Room"),
      at("doors_at", "Doors"),
      at("starts_at", "On stage"),
      at("curfew_at", "Curfew"),
      // The last day's curfew, written by the editor whenever it saves the days.
      at("ends_at", "Ends", opt),
      choice("age", "Age", { all: "All ages", "14_adult": "14+ with an adult", "16": "16+", "18": "18+" }, { default: "all" }),
      text("age_note", 120, "Age line", opt),
      // Doors before 16:00: "See you tomorrow" goes at 18:00 the evening before, not at noon on the day.
      bool("eve_email", "Remind the evening before", false),
      int("remind_lead_hours", "Hours before a sale the reminder goes", { ...opt, rules: { validation: { min: 1, max: 24 } } }),
      text("about", 1000, "About", opt),
      text("image", 400, "Poster", { ...opt, semantic: "image" }),
      text("poster_style", 24, "Poster style", opt),
      // Set at the first save: a renamed show keeps its poster's colours.
      int("poster_hue", "Poster colour", { ...opt, rules: { validation: { min: 0, max: 359 } } }),
      at("on_sale_at", "On sale", opt),
      at("refund_until", "Refunds until", opt),
      text("refund_text", 300, "Refund words", opt),
      text("bags", 300, "Bags", opt),
      text("re_entry", 300, "Re-entry", opt),
      bool("waitlist_on", "Waitlist when sold out", false),
      // A course or training, marked by the venue (off by default): it may not be a leisure event on a set date, so
      // its buyers keep the 14-day right of withdrawal, and are told so instead of "no right of withdrawal".
      bool("training", "Course or training: buyers may withdraw", false),
      bool("sets_published", "Set times are up", false),
      int("guest_places", "Guest-list places", { default: 0, rules: { validation: { min: 0, max: 1000 } } }),
      at("guest_list_closes_at", "Guest list closes", opt),
      int("room_capacity", "Room capacity", { ...opt, rules: copyOf("room_id", "capacity") }),
      // At most the room less its guest places, and never more than its ticket types hold when each has a limit of its own.
      worked("types_capacity", "Places in its ticket types", { rollup: { from: "ticket_types", via: "event_id", sum: "capacity" } }),
      worked("types_open", "Ticket types without a limit", { rollup: { from: "ticket_types", via: "event_id", sum: "open_one" } }),
      worked("sell_limit", "On sale at most", {
        formula: { if: [{ gt: ["types_open", 0] }, ROOM_LEFT, { min: [ROOM_LEFT, { coalesce: ["types_capacity", 0] }] }] },
      }),
      choice("status", "Status", { draft: "Draft", published: "Published", cancelled: "Called off" }, {
        default: "draft",
        tones: { draft: "neutral", published: "pos", cancelled: "danger" },
      }),
      at("published_at", "Announced", { ...opt, rules: stamp("now", onStatus("published")) }),
      at("was_starts_at", "Was on", opt),
      at("postponed_at", "Postponed", { ...opt, rules: stamp("now", { column: "was_starts_at", filled: true }) }),
      at("cancelled_at", "Called off", { ...opt, rules: stamp("now", onStatus("cancelled")) }),
      // How many of its ticket types need a code: the page asks for a code only then.
      worked("code_types", "Types behind a code", { rollup: { from: "ticket_types", via: "event_id", count: true, where: { column: "visibility", eq: "code" } } }),
      // The show's money, from its orders.
      money("paid_in", "Paid in", { rollup: { from: "orders", via: "event_id", sum: "paid_in" } }),
      money("collected", "Taken at the door", { rollup: { from: "orders", via: "event_id", sum: "collected" } }),
      money("received", "Received", { formula: { add: [{ coalesce: ["paid_in", 0] }, { coalesce: ["collected", 0] }] } }),
      money("refunded", "Refunded", { rollup: { from: "orders", via: "event_id", sum: "refunded" } }),
      money("owed_door", "Owed at the door", { rollup: { from: "orders", via: "event_id", sum: "balance", where: { column: "status", eq: "door" } } }),
      worked("owed_door_n", "Orders to pay at the door", { rollup: { from: "orders", via: "event_id", count: true, where: { column: "status", eq: "door" } } }),
      money("owed_transfer", "Awaiting transfer", { rollup: { from: "orders", via: "event_id", sum: "balance", where: { column: "status", eq: "awaiting_transfer" } } }),
      money("owed_overdue", "Transfers overdue", { rollup: { from: "orders", via: "event_id", sum: "balance", where: { column: "status", eq: "overdue" } } }),
      worked("reminder_count", "Reminders asked", { rollup: { from: "reminders", via: "event_id", count: true } }),
    ],
  },
  {
    ref: "event_days",
    label: l("Show day"),
    labelPlural: l("Show days"),
    keyField: "day",
    unique: [["event_id", "day"]],
    columns: [
      id,
      fk("event_id", "events", "Show"),
      // The show's own state, kept on the row: the public sees a show's parts only once the show is announced.
      choice("event_status", "Show's status", { draft: "Draft", published: "Published", cancelled: "Called off" }, { ...opt, rules: copyOf("event_id", "status", true) }),
      int("day", "Day", { default: 1, rules: { validation: { min: 1, max: 3 } } }),
      at("doors_at", "Doors"),
      at("last_entry_at", "Last entry", opt),
      at("curfew_at", "Curfew"),
    ],
  },
  {
    ref: "acts",
    label: l("Act"),
    labelPlural: l("Acts"),
    keyField: "name",
    columns: [
      id,
      fk("event_id", "events", "Show"),
      // The show's own state, kept on the row: the public sees a show's parts only once the show is announced.
      choice("event_status", "Show's status", { draft: "Draft", published: "Published", cancelled: "Called off" }, { ...opt, rules: copyOf("event_id", "status", true) }),
      text("name", 120, "Name"),
      fk("room_id", "rooms", "Room", opt),
      int("day", "Day", { default: 1, rules: { validation: { min: 1, max: 3 } } }),
      at("starts_at", "On", opt),
      at("ends_at", "Off", opt),
      bool("sets_published", "Set times are up", false, { rules: copyOf("event_id", "sets_published", true) }),
      int("position", "Position", { default: 0 }),
    ],
  },
  {
    ref: "ticket_types",
    label: l("Ticket type"),
    labelPlural: l("Ticket types"),
    keyField: "name",
    columns: [
      id,
      fk("event_id", "events", "Show", { index: true }),
      // The show's own state, kept on the row: the public sees a show's parts only once the show is announced.
      choice("event_status", "Show's status", { draft: "Draft", published: "Published", cancelled: "Called off" }, { ...opt, rules: copyOf("event_id", "status", true) }),
      text("name", 80, "Name"),
      choice("kind", "Kind", TICKET_KINDS, { default: "standard" }),
      text("description", 300, "Description", opt),
      price("price", "Price", { default: 0, rules: { validation: { min: 0 } } }),
      int("capacity", "How many", { ...opt, rules: { validation: { min: 0 } } }),
      worked("open_one", "No limit of its own", { formula: { if: [{ isNull: "capacity" }, 1, 0] } }),
      int("min_per_order", "At least", { ...opt, rules: { validation: { min: 1, max: 12 } } }),
      int("max_per_order", "At most in one order", { default: 8, rules: { validation: { min: 1, max: 12 } } }),
      choice("visibility", "Who can buy", { public: "Everyone", code: "With a code", box: "Box office only" }, { default: "public" }),
      bool("pay_door", "Pay at the door", true),
      bool("pay_transfer", "Bank transfer", true),
      at("sales_start", "On sale from", opt),
      at("sales_end", "On sale until", opt),
      bool("admits_day1", "Day 1", true),
      bool("admits_day2", "Day 2", false),
      bool("admits_day3", "Day 3", false),
      bool("selling", "Selling", true),
      int("position", "Position", { default: 0 }),
    ],
  },
  {
    ref: "codes",
    label: l("Code"),
    labelPlural: l("Codes"),
    keyField: "code",
    columns: [
      id,
      text("code", 32, "Code", { unique: true, rules: { normalize: "code" } }),
      choice("kind", "What it does", { percent: "Percent off", amount: "Amount off", unlock: "Unlocks a hidden ticket type" }, { default: "percent" }),
      { ref: "value", type: "decimal", scale: 2, nullable: true, label: l("Amount"), rules: { validation: { min: 0 } } },
      fk("event_id", "events", "Show", opt),
      fk("room_id", "rooms", "Every show in", opt),
      choice("type_kind", "Ticket type", Object.fromEntries(CODE_KINDS.map((k) => [k, TICKET_KINDS[k]])), opt),
      fk("unlocks_type_id", "ticket_types", "Unlocks", opt),
      int("max_uses", "Uses at most", { ...opt, rules: { validation: { min: 1 } } }),
      at("valid_until", "Valid until", opt),
      bool("active", "On", true),
      text("note", 240, "Note", opt),
    ],
  },
  {
    ref: "customers",
    label: l("Customer"),
    labelPlural: l("Customers"),
    keyField: "email",
    columns: [
      id,
      text("email", 254, "Email", { ...opt, unique: true, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("name", 120, "Full name", opt),
      // The language of their first checkout: what the venue writes to them in.
      language("language"),
      bool("opt_in", "News from the venue", false),
      at("forgotten_at", "Details deleted", opt),
      at("created_at", "First order", { ...opt, rules: stamp("now", onCreate) }),
    ],
  },
  {
    ref: "questions",
    label: l("Checkout question"),
    labelPlural: l("Checkout questions"),
    keyField: "text",
    columns: [
      id,
      fk("event_id", "events", "Show"),
      // The show's own state, kept on the row: the public sees a show's parts only once the show is announced.
      choice("event_status", "Show's status", { draft: "Draft", published: "Published", cancelled: "Called off" }, { ...opt, rules: copyOf("event_id", "status", true) }),
      text("text", 300, "Question"),
      choice("kind", "Answer", { text: "Words", choice: "A choice", yes_no: "Yes or no" }, { default: "text" }),
      text("options", 1000, "Choices, one a line", opt),
      choice("per", "Asked", { ticket: "For each ticket", order: "Once an order" }, { default: "ticket" }),
      bool("required", "Must be answered", false),
      int("position", "Position", { default: 0 }),
    ],
  },
  {
    ref: "orders",
    keep: KEPT_FOR_TAX,
    label: l("Order"),
    labelPlural: l("Orders"),
    keyField: "number",
    states: ORDER_STATES,
    // An order may be reviewed once, by its buyer, once one of its tickets was let in: kept by Forms & surveys, about
    // its show. The review's name is the buyer's account's, cut to "Ava R.".
    review: {
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "event_id", name: ["event_id", "name"] },
      when: { path: ["review_ask"], in: [1] },
      person: ["customer_id"],
      // An order typed in somebody's address proves nothing: its own link reviews only an order whose buyer was known.
      proved: ["customer_proved"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
      // How each goes out, as the venue's settings say: the mode, and the site's switch, which Adminium holds its
      // public read and every Publish to.
      publish: { mode: setting("reviews_publish"), site: setting("reviews_public") },
    },
    // A code is used no more times than it allows: a checkout holding it counts until it runs out.
    capacity: {
      kind: "parent",
      via: "code_id",
      size: { column: "max_uses" },
      window: { closes: "valid_until" },
      countWhere: { column: "status", values: COUNTING_ORDER },
      hold: { column: "held_until", states: ["held", "confirming"] },
    },
    columns: [
      id,
      int("number_seq", "Number (running)", { ...opt, rules: { sequence: { gapless: true, startSetting: setting("number_start") } } }),
      text("number", 16, "Order", { ...opt, unique: true, rules: { format: { from: "number_seq", prefix: "WV-" } } }),
      choice("status", "Status", ORDER_STATUSES, {
        default: "held",
        tones: {
          held: "neutral",
          confirming: "info",
          offered: "accent",
          door: "info",
          awaiting_transfer: "warn",
          overdue: "danger",
          released: "neutral",
          no_charge: "pos",
          paid: "pos",
          not_collected: "neutral",
          let_go: "neutral",
          expired: "neutral",
          cancelled: "danger",
        },
      }),
      fk("event_id", "events", "Show", { index: true }),
      // Sent by the page and checked against the show's own room: a code for a room is found by it.
      fk("room_id", "rooms", "Room", opt),
      fk("customer_id", "customers", "Customer account", opt),
      text("buyer_name", 120, "Buyer", { ...opt, semantic: "name" }),
      text("email", 254, "Email", { ...opt, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      choice("channel", "Made", { online: "Online", box_office: "At the box office", door: "At the door" }, { default: "online" }),
      language("language"),
      // The code the buyer typed, and the code Adminium found for it.
      text("code_text", 32, "Code typed", opt),
      fk("code_id", "codes", "Code", {
        ...opt,
        rules: {
          lookup: {
            from: "code_text",
            table: "codes",
            column: "code",
            // Switched on and in date: a code past its last day is no code, to anyone.
            where: [
              { column: "active", eq: true },
              { column: "valid_until", notBefore: "now", orEmpty: true },
            ],
            scope: [
              { column: "event_id", equals: "event_id", orEmpty: true },
              { column: "room_id", equals: "room_id", orEmpty: true },
            ],
          },
        },
      }),
      choice("code_kind", "Code gives", { percent: "Percent off", amount: "Amount off", unlock: "Unlocks a hidden ticket type" }, {
        ...opt,
        rules: copyOf("code_id", "kind"),
      }),
      { ref: "code_value", type: "decimal", scale: 2, nullable: true, label: l("Code amount"), rules: copyOf("code_id", "value") },
      choice("code_type_kind", "Code's ticket type", Object.fromEntries(CODE_KINDS.map((k) => [k, TICKET_KINDS[k]])), {
        ...opt,
        rules: copyOf("code_id", "type_kind"),
      }),
      // The money, all of it worked out here.
      money("subtotal", "Tickets", { rollup: { from: "tickets", via: "order_id", sum: "live_price" } }),
      money("discount", "Code discount", { rollup: { from: "tickets", via: "order_id", sum: "live_discount" } }),
      money("adjusted", "Money back, tickets kept", {
        rollup: { from: "refunds", via: "order_id", sum: "amount", where: { column: "counts_off", eq: 1 } },
      }),
      money("total", "Total", { formula: ORDER_TOTAL }),
      worked("ticket_count", "Tickets", { rollup: { from: "tickets", via: "order_id", sum: "live_one" } }),
      money("collected", "Taken at the door", { rollup: { from: "tickets", via: "order_id", sum: "collected" } }),
      money("paid_in", "Paid", { rollup: { from: "payments", via: "order_id", sum: "amount", where: { column: "voided", eq: false } } }),
      // What came in online, through Adminium's pay page (never voided: it goes back by a refund).
      money("online_in", "Paid online", { rollup: { from: "payments", via: "order_id", sum: "amount", where: { column: "method", eq: "online" } } }),
      // A refund row counts until the money could not be sent back online (`counted`).
      money("refunded", "Refunded", { rollup: { from: "refunds", via: "order_id", sum: "counted", where: { column: "voided", eq: false } } }),
      // Money given back with no refund row: a refund made at the payment service, a dispute the buyer won.
      money("back_elsewhere", "Given back at the payment service", { rollup: { from: "payments", via: "order_id", sum: "refunded_elsewhere" } }),
      // Above 0 something is owed; below 0 money is to go back.
      money("balance", "Owed", {
        formula: {
          add: [
            { sub: [{ sub: [{ coalesce: ["total", 0] }, { coalesce: ["collected", 0] }] }, { coalesce: ["paid_in", 0] }] },
            { add: [{ coalesce: ["refunded", 0] }, { coalesce: ["back_elsewhere", 0] }] },
          ],
        },
      }),
      // The same money as the Overview reads it: what came in, what is still to come, what is to go back.
      money("received", "Received", { formula: { add: [{ coalesce: ["paid_in", 0] }, { coalesce: ["collected", 0] }] } }),
      money("owed", "Still owed", { formula: { if: [{ or: ["door", "awaiting_transfer", "overdue"].map((s) => eq("status", s)) }, { coalesce: ["balance", 0] }, 0] } }),
      money("refund_due", "To give back", { formula: { max: [0, { sub: [0, { coalesce: ["balance", 0] }] }] } }),
      worked("no_door", "Tickets that can't be paid at the door", { rollup: { from: "tickets", via: "order_id", sum: "no_door" } }),
      worked("no_transfer", "Tickets that can't be paid by transfer", { rollup: { from: "tickets", via: "order_id", sum: "no_transfer" } }),
      at("held_until", "Held until", {
        ...opt,
        // Written at the checkout and again when the buyer chooses a transfer: they get ten fresh minutes to confirm.
        // Paying online keeps the hold it has: the minutes run on while the buyer is on the pay page.
        rules: stamp({ addMinutes: { minutes: setting("hold_minutes") } }, [onCreate, onStatus("held", "confirming")]),
      }),
      at("offer_until", "Offer runs until", { ...opt, rules: stamp({ addMinutes: { hours: setting("offer_hours"), notAfter: DOORS } }, onStatus("offered")) }),
      at("pay_by", "Pay by", {
        ...opt,
        rules: stamp(
          {
            deadline: {
              days: setting("transfer_days"),
              time: setting("transfer_time"),
              notAfter: { column: "doors_at", via: "event_id", minus: { days: setting("transfer_cutoff_days") } },
            },
          },
          onStatus("awaiting_transfer"),
        ),
      }),
      // The show's doors, kept in step with it: "See you tonight" goes by them.
      at("doors_at", "Doors", { ...opt, rules: copyOf("event_id", "doors_at", true) }),
      bool("eve_email", "Remind the evening before", false, { rules: copyOf("event_id", "eve_email", true) }),
      at("eve_at", "The evening before", { ...opt, rules: stamp({ moment: { column: "doors_at", minus: { days: 1 } } }, { columns: ["doors_at"] }) }),
      // The show's last day's end: the clock marks a door order nobody collected then.
      at("ends_at", "Show ends", { ...opt, rules: copyOf("event_id", "ends_at", true) }),
      at("created_at", "Placed", { ...opt, rules: stamp("now", onCreate) }),
      at("confirmed_at", "Confirmed", { ...opt, rules: stamp("now", onStatus("door", "no_charge", "awaiting_transfer", "paid")) }),
      // When it was first set to pay at the door: its tickets went out then, so being paid later sends them again to nobody.
      at("door_at", "Set to pay at the door", { ...opt, rules: stamp("now", onStatus("door")) }),
      at("paid_at", "Paid on", { ...opt, rules: stamp("now", onStatus("paid")) }),
      at("released_at", "Released", { ...opt, rules: stamp("now", onStatus("released")) }),
      at("cancelled_at", "Cancelled", { ...opt, rules: stamp("now", onStatus("cancelled")) }),
      choice("cancel_cause", "Why it was cancelled", CANCEL_CAUSES, opt),
      text("cancel_reason", 240, "Note on the cancel", opt),
      // Which cancellation email goes: 1 paid something, 2 paid nothing, 3 paid online (it goes back to the card or
      // the PayPal account it came from), 0 none (not the show's cancel).
      worked("cancel_email", "Cancellation email", {
        formula: {
          if: [
            eq("cancel_cause", "show"),
            {
              if: [
                { gt: [{ coalesce: ["online_in", 0] }, 0] },
                3,
                { if: [{ gt: [{ add: [{ coalesce: ["paid_in", 0] }, { coalesce: ["collected", 0] }] }, 0] }, 1, 2] },
              ],
            },
            0,
          ],
        },
      }),
      // How it was paid: the box office and the door say so; a payment taken online writes "Online" with its move to paid.
      choice("paid_method", "Paid by", { bank_transfer: "Bank transfer", card: "Card", cash: "Cash", online: "Online" }, opt),
      // The email a move to paid sends, by what the buyer has not had yet: 1 the tickets (paid by card or cash),
      // 2 the tickets with "payment received" (paid by transfer), 3 the tickets paid online, 0 none — their tickets
      // went out when they chose the door, or it was sold at the door itself.
      worked("paid_email", "Email when paid", {
        formula: {
          if: [
            { isNull: "door_at" },
            {
              if: [
                eq("channel", "door"),
                0,
                {
                  if: [
                    { gt: [{ coalesce: ["online_in", 0] }, 0] },
                    3,
                    { if: [eq("paid_method", "bank_transfer"), 2, { if: [{ or: [eq("paid_method", "card"), eq("paid_method", "cash")] }, 1, 0] }] },
                  ],
                },
              ],
            },
            0,
          ],
        },
      }),
      fk("waitlist_id", "waitlist", "Waitlist place", opt),
      json("answers", "Answers"),
      // The withdrawal right, as the show had it when the order was made: a course or training keeps it.
      bool("training", "Course or training", false, { rules: copyOf("event_id", "training") }),
      // 1 when the order carries the 14-day right, empty when it does not: a priced course or training bought at a
      // distance (online, or claimed from the waitlist online). The e-mails carry the withdrawal information then, and
      // the "no right of withdrawal" line for a priced show. A course sold at the box office or the door carries
      // neither: the box office cannot tell a counter sale from a phone one, and tells the buyer itself.
      worked("withdrawal_right", "Right of withdrawal", {
        formula: { if: [{ and: [eq("training", true), { gt: [{ coalesce: ["total", 0] }, 0] }, BOUGHT_AT_A_DISTANCE] }, 1, { div: [0, 0] }] },
      }),
      // 1 when it carries none (a priced ticket for an event on a set date), empty otherwise.
      worked("no_withdrawal", "No right of withdrawal", { formula: { if: [eq("training", true), { div: [0, 0] }, { if: [{ gt: [{ coalesce: ["total", 0] }, 0] }, 1, { div: [0, 0] }] }] } }),
      // A course bought at a distance whose doors open before its withdrawal period ends: the buyer must ask for the
      // early start, with the box ticked, before the order moves on (decided here, never by the page). The period
      // ends with the 14th day after the order, so a course is counted in when its doors are less than 15 days and an
      // hour (the clock change) after the order; a waitlist claim counts from the end of its offer, the latest it can
      // be made. Too early by part of a day asks a buyer once too often, never once too few.
      worked("early_start_needed", "Must ask to start early", {
        formula: {
          if: [
            {
              and: [
                eq("withdrawal_right", 1),
                { lt: [{ coalesce: [{ hoursBetween: ["offer_until", "doors_at"] }, { coalesce: [{ hoursBetween: ["created_at", "doors_at"] }, 0] }] }, 15 * 24 + 1] },
              ],
            },
            1,
            0,
          ],
        },
      }),
      bool("early_start", "Asked to start within the 14 days", false),
      at("early_start_at", "Asked to start early", { ...opt, rules: stamp("now", { column: "early_start", values: [true] }) }),
      worked("early_start_missing", "Early start not asked", { formula: { if: [eq("early_start_needed", 1), { if: [eq("early_start", true), 0, 1] }, 0] } }),
      // 1 when the e-mail repeats the buyer's ask: an order that carries the right and was asked for, empty otherwise.
      worked("early_start_record", "Early start asked", { formula: { if: [{ and: [eq("withdrawal_right", 1), eq("early_start", true)] }, 1, { div: [0, 0] }] } }),
      // ── the legal texts (Adminium 0.3.86+) ──
      // The version of the venue's legal texts the buyer was shown: the page sends its number with the hold and again
      // at "Order and pay" (and on the confirm page of a transfer), and Adminium keeps that version's own id here (only
      // the newest, or the one before it for two hours after a publish), stamps when the buyer accepted it and marks
      // an order sent with none as assumed. Written by nobody but Adminium; a box-office order takes the newest, never
      // accepted. A buyer's own change may name a newer version only (0.3.89).
      { ref: "legal_version", type: "text", nullable: true, maxLength: 30, label: l("Legal texts version"), rules: { personal: false, legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } },
      { ref: "terms_accepted_at", type: "timestamptz", nullable: true, label: l("Terms accepted") },
      { ref: "legal_assumed", type: "bool", nullable: true, label: l("Legal texts version assumed") },
      // What a buyer says they need to get in and around: personal, read only where a role reads a buyer's details.
      text("access_note", 500, "Access needs", { ...opt, rules: { personal: true } }),
      bool("opt_in", "News from the venue", false),
      at("kept_at", "Kept after the move", opt),
      text("note", 500, "Box-office note", opt),
      // The order's own link, emailed to the buyer; and the confirm code, emailed only in "Confirm your order".
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16 } } }),
      bool("link_stopped", "Link stopped", false),
      text("confirm_token", 16, "Confirm code", { ...opt, rules: { code: { length: 16 } } }),
      // The retry key, the buyer's or the box office's: a retried sale lands on the same order.
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // ── the review request ──
      // Where it was made, as Adminium tells it and nobody types: through the site (online), or by staff (the box
      // office, the door, the dashboard). `channel` is the box office's own word, and its default reads "online" on an
      // order made on the dashboard. Empty on an order from before the update, which is never asked.
      choice("made_via", "Made through", { online: "The site", staff: "Staff" }, { ...opt, rules: { personal: false, stamp: { set: { byOrigin: { public: "online", staff: "staff" } }, on: onCreate, strict: true } } }),
      // Set as it is made, so an order from before the update (empty) is never asked for a review.
      at("review_ask_from", "Review request possible from", { ...opt, rules: { personal: false, stamp: { set: "now", on: onCreate, strict: true } } }),
      // An order the box office makes is asked only when they told the buyer about the review e-mail, as they made it.
      bool("told_reviews", "Told about the review e-mail", false),
      // The buyer's own box at checkout: "Don't ask me to review this order". This order only; no consent is kept.
      bool("no_review_request", "No review request for this order", false),
      // Whether the buyer proved who they are when the order was made. Nothing here sets it, so the order's own link
      // never reviews it: only the review e-mail's link, or the buyer signed in.
      { ref: "customer_proved", type: "bool", nullable: true, label: l("Buyer known when ordering") },
      // 1 once a ticket of the order was let in at the door (each ticket's own 0/1, added up).
      worked("came", "Came", { rollup: { from: "tickets", via: "order_id", sum: "came" } }),
      // 1 when the order may be asked, whether or not anyone came: what the check-in copies for the request.
      worked("review_may", "May be asked for a review", { personal: false, formula: REVIEW_MAY }),
      // 1 when the order is asked for a review: it may be, and someone came. What both review e-mails and the review
      // itself wait on; a check-in undone reads 0, which drops a waiting request.
      worked("review_ask", "Asked for a review", { personal: false, formula: { if: [{ and: [eq("review_may", 1), { gte: [{ coalesce: ["came", 0] }, 1] }] }, 1, 0] } }),
      // When the check-in that let the order's first ticket in was made: a new moment once every check-in was undone and
      // one made again, so the request is asked again (its `repeatBy`). Empty while nobody came. The newest check-in by
      // `opens` (1 before 0, of two the greater key), with no filter: an update adds `opens` as a column that may be
      // empty, and Adminium refuses a total filtered by one. Its moment, not its key: SQLite gives an undone check-in's
      // key to the next one made.
      { ...worked("came_spell", "First check-in", { personal: false, rollup: { from: "check_ins", via: "order_id", latest: { of: "scanned_at", by: "opens" } } }), type: "timestamptz" },
      // Written by Adminium when the order's review is taken: an order is reviewed once.
      at("reviewed_at", "Reviewed", { ...opt, rules: { personal: false } }),
    ],
  },
  {
    ref: "tickets",
    keep: KEPT_FOR_TAX,
    label: l("Ticket"),
    labelPlural: l("Tickets"),
    keyField: "code",
    capacity: TICKET_POOL,
    states: TICKET_STATES,
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      fk("ticket_type_id", "ticket_types", "Ticket type", { index: true }),
      fk("event_id", "events", "Show", { ...opt, rules: copyOf("ticket_type_id", "event_id") }),
      // The show again, copied from the type like `event_id`, so the show's doors, waitlist and reminder are copied
      // through it when the ticket is made (a copy through a copied link, Adminium 0.3.8). It must be its order's show too.
      fk("show_id", "events", "Show as sent", { ...opt, rules: copyOf("ticket_type_id", "event_id") }),
      worked("show_no", "Show number", copyOf("show_id", "id")),
      worked("type_show_no", "Type's show number", copyOf("ticket_type_id", "event_id")),
      worked("order_show_no", "Order's show number", copyOf("order_id", "event_id")),
      worked("right_show", "Right show", yes({
        and: [
          { gte: ["show_no", "type_show_no"] },
          { lte: ["show_no", "type_show_no"] },
          { gte: ["show_no", "order_show_no"] },
          { lte: ["show_no", "order_show_no"] },
        ],
      })),
      choice("status", "Status", TICKET_STATUSES, {
        default: "valid",
        tones: { valid: "pos", offered: "accent", refund_asked: "warn", returned: "info", released: "neutral", cancelled: "danger" },
      }),
      choice("order_status", "Order", ORDER_STATUSES, { ...opt, rules: copyOf("order_id", "status", true) }),
      choice("order_cancel_cause", "Why the order was cancelled", CANCEL_CAUSES, { ...opt, rules: copyOf("order_id", "cancel_cause", true) }),
      // The show's doors, kept in step with it: places still back for the waitlist go on sale then.
      at("doors_at", "Doors", { ...opt, rules: copyOf("show_id", "doors_at", true) }),
      // Whether the show keeps a waitlist, kept in step with it: a buyer's own cancel hands the place to it.
      bool("waitlist_on", "Waitlist when sold out", false, { rules: copyOf("show_id", "waitlist_on", true) }),
      bool("eve_email", "Remind the evening before", false, { rules: copyOf("show_id", "eve_email", true) }),
      at("eve_at", "The evening before", { ...opt, rules: stamp({ moment: { column: "doors_at", minus: { days: 1 } } }, { columns: ["doors_at"] }) }),
      // A friend holding the ticket gets the show's reminder too: 1 at noon on the day, 2 the evening before.
      worked("holder_reminder", "Holder's reminder", {
        formula: { if: [{ isNull: "holder_customer_id" }, 0, { if: [eq("eve_email", true), 2, 1] }] },
      }),
      text("name", 80, "Type", { ...opt, rules: copyOf("ticket_type_id", "name") }),
      choice("kind", "Kind", TICKET_KINDS, { ...opt, rules: copyOf("ticket_type_id", "kind") }),
      money("price", "Price", copyOf("ticket_type_id", "price")),
      bool("pay_door", "Pay at the door", true, { rules: copyOf("ticket_type_id", "pay_door") }),
      bool("pay_transfer", "Bank transfer", true, { rules: copyOf("ticket_type_id", "pay_transfer") }),
      worked("no_door", "Not at the door", yes(eq("pay_door", false))),
      worked("no_transfer", "Not by transfer", yes(eq("pay_transfer", false))),
      bool("admits_day1", "Day 1", true, { rules: copyOf("ticket_type_id", "admits_day1") }),
      bool("admits_day2", "Day 2", false, { rules: copyOf("ticket_type_id", "admits_day2") }),
      bool("admits_day3", "Day 3", false, { rules: copyOf("ticket_type_id", "admits_day3") }),
      int("position", "Position", { default: 0 }),
      // The order's code, and what it takes off this ticket.
      choice("code_kind", "Code gives", { percent: "Percent off", amount: "Amount off", unlock: "Unlocks a hidden ticket type" }, {
        ...opt,
        rules: copyOf("order_id", "code_kind"),
      }),
      { ref: "code_value", type: "decimal", scale: 2, nullable: true, label: l("Code amount"), rules: copyOf("order_id", "code_value") },
      choice("code_type_kind", "Code's ticket type", Object.fromEntries(CODE_KINDS.map((k) => [k, TICKET_KINDS[k]])), {
        ...opt,
        rules: copyOf("order_id", "code_type_kind"),
      }),
      worked("kind_match", "Code applies", { formula: KIND_MATCH }),
      money("discount", "Discount", { formula: DISCOUNT }),
      money("due", "To pay", { formula: { sub: [{ coalesce: ["price", 0] }, { coalesce: ["discount", 0] }] } }),
      money("live_price", "Price while live", { formula: live("price") }),
      money("live_discount", "Discount while live", { formula: live("discount") }),
      worked("live_one", "Live", { formula: { if: [{ or: LIVE_TICKET.map((s) => eq("status", s)) }, 1, 0] } }),
      money("collected", "Taken at the door", { rollup: { from: "door_collections", via: "ticket_id", sum: "amount", where: { column: "state", eq: "taken" } } }),
      worked("settled", "Paid for", { formula: SETTLED }),
      // How many times the door let it in: a past ticket reads "Used" or "Not used" to its buyer.
      // The buyer who sent it, for the friend's page: "Mia sent you a ticket".
      text("sender_name", 120, "Sent by", { ...opt, semantic: "name", rules: { ...copyOf("order_id", "buyer_name"), personal: true } }),
      worked("times_in", "Times in", { rollup: { from: "check_ins", via: "ticket_id", count: true } }),
      // 1 once the door let it in: the order adds these up into its own "came".
      worked("came", "Came", { formula: { if: [{ gte: [{ coalesce: ["times_in", 0] }, 1] }, 1, 0] } }),
      // The ticket's code: the door scans it. A new holder gets a new one.
      text("code", 12, "Ticket code", { ...opt, rules: { code: { length: 8, renew: { on: { column: "holder_customer_id", changed: true } } } } }),
      text("holder_name", 120, "Name on the ticket", { ...opt, semantic: "name" }),
      text("holder_email", 254, "Holder's email", {
        ...opt,
        semantic: "email",
        rules: { validation: { format: "email" }, stamp: { set: { copy: "pending_email" }, on: { columns: ["holder_customer_id"] } } },
      }),
      json("answers", "Answers"),
      // Sent to a friend.
      text("pending_name", 120, "Sent to", opt),
      text("pending_email", 254, "Sent to email", { ...opt, semantic: "email", rules: { validation: { format: "email" } } }),
      at("offer_until", "Accept by", { ...opt, rules: stamp({ addMinutes: { hours: setting("send_hours"), notAfter: DOORS } }, onStatus("offered")) }),
      fk("holder_customer_id", "customers", "Holder's account", opt),
      // The ticket's own link, emailed only to the friend it is sent to; a new send makes a new one.
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16, renew: { on: { column: "pending_email", changed: true } } } } }),
      at("sent_at", "Sent", { ...opt, rules: stamp("now", onStatus("offered")) }),
      at("accepted_at", "Accepted", { ...opt, rules: stamp("now", { column: "holder_customer_id", filled: true }) }),
      bool("lapsed", "Came back unaccepted", false),
      at("refund_asked_at", "Refund asked", { ...opt, rules: stamp("now", onStatus("refund_asked")) }),
      at("refund_declined_at", "Refund declined", opt),
      choice("cancel_cause", "Why it was cancelled", CANCEL_CAUSES, opt),
      at("cancelled_at", "Cancelled", { ...opt, rules: stamp("now", onStatus("cancelled")) }),
    ],
  },
  {
    ref: "check_ins",
    label: l("Check-in"),
    labelPlural: l("Check-ins"),
    keyField: "scanned_at",
    // Once a ticket a day: a second scan the same day is refused, and the door reads the first.
    unique: [["ticket_id", "event_day_id"]],
    states: CHECK_IN_STATES,
    columns: [
      id,
      fk("ticket_id", "tickets", "Ticket"),
      // The show day the door is running: the only thing the door chooses.
      fk("event_day_id", "event_days", "Show day"),
      fk("order_id", "orders", "Order", { ...opt, rules: copyOf("ticket_id", "order_id") }),
      fk("event_id", "events", "Ticket's show", { ...opt, rules: copyOf("ticket_id", "event_id") }),
      fk("door_event_id", "events", "Door's show", { ...opt, rules: copyOf("event_day_id", "event_id") }),
      // The two shows as numbers, so Adminium can say whether they are the same one.
      worked("ticket_event_no", "Ticket's show number", copyOf("ticket_id", "event_id")),
      worked("day_event_no", "Door's show number", copyOf("event_day_id", "event_id")),
      worked("day", "Day", copyOf("event_day_id", "day")),
      bool("admits_day1", "Day 1", false, { rules: copyOf("ticket_id", "admits_day1") }),
      bool("admits_day2", "Day 2", false, { rules: copyOf("ticket_id", "admits_day2") }),
      bool("admits_day3", "Day 3", false, { rules: copyOf("ticket_id", "admits_day3") }),
      worked("right_show", "Right show", yes({ and: [{ gte: ["ticket_event_no", "day_event_no"] }, { lte: ["ticket_event_no", "day_event_no"] }] })),
      worked("admitted", "Day admitted", yes({
        or: [
          { and: [eq("day", 1), eq("admits_day1", true)] },
          { and: [eq("day", 2), eq("admits_day2", true)] },
          { and: [eq("day", 3), eq("admits_day3", true)] },
        ],
      })),
      choice("status", "Status", { in: "In" }, { default: "in", tones: { in: "pos" } }),
      at("scanned_at", "In at", { ...opt, rules: stamp("now", onCreate) }),
      text("scanned_by", 80, "By", { ...opt, rules: stamp("user-name", onCreate) }),
      fk("device_id", "devices", "Door", opt),
      // ── the review request, which hears a check-in being made ──
      // The order's "may be asked" and "came" as they were when the ticket was let in (copied once, as it is made).
      worked("review_may", "Order may be asked for a review", { personal: false, ...copyOf("order_id", "review_may") }),
      worked("order_came", "Order's ticket already in", { personal: false, ...copyOf("order_id", "came") }),
      // 1 for the check-in that lets an order's first ticket in, of an order that may be asked: the request hears it.
      // Never empty (the order's first check-in is found by it).
      {
        ref: "opens",
        type: "int",
        default: 0,
        label: l("Asks for a review"),
        rules: { personal: false, formula: { if: [{ gte: [{ coalesce: ["order_came", 0] }, 1] }, 0, { if: [eq("review_may", 1), 1, 0] }] } },
      },
    ],
  },
  {
    ref: "door_collections",
    keep: KEPT_FOR_TAX,
    label: l("Door payment"),
    labelPlural: l("Door payments"),
    keyField: "taken_at",
    // A ticket's door money is taken once.
    capacity: { kind: "parent", via: "ticket_id", size: 1, countWhere: { column: "state", values: ["taken"] } },
    // Money is taken only on a door sale being made (held) or an order to pay at the door — never on an order let
    // go, run out, cancelled or waiting for a transfer. Paid is let through so that a second phone taking money
    // the first one just took is refused as taken (the one-a-ticket limit), not as a wrong order.
    states: {
      column: "state",
      initial: "taken",
      moves: { taken: ["voided"] },
      create: { requires: { linked: [{ via: "ticket_id", where: [{ column: "order_status", in: ["held", "door", "paid"] }] }] } },
    },
    columns: [
      id,
      fk("ticket_id", "tickets", "Ticket", { index: true }),
      fk("order_id", "orders", "Order", { ...opt, rules: copyOf("ticket_id", "order_id") }),
      money("amount", "Amount", copyOf("ticket_id", "due")),
      choice("method", "How", { card: "Card", cash: "Cash" }, { default: "card" }),
      fk("device_id", "devices", "Door", opt),
      choice("state", "State", { taken: "Taken", voided: "Voided" }, { default: "taken", tones: { taken: "pos", voided: "neutral" } }),
      at("taken_at", "Taken", { ...opt, rules: stamp("now", onCreate) }),
      text("taken_by", 80, "Taken by", { ...opt, rules: stamp("user-name", onCreate) }),
      at("voided_at", "Voided on", { ...opt, rules: stamp("now", onState("voided")) }),
      text("voided_by", 80, "Voided by", { ...opt, rules: stamp("user-name", onState("voided")) }),
    ],
  },
  {
    ref: "payments",
    keep: KEPT_FOR_TAX,
    label: l("Payment"),
    labelPlural: l("Payments"),
    keyField: "method",
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      price("amount", "Amount", { rules: { validation: { min: 0.01 } } }),
      choice("method", "How", { bank_transfer: "Bank transfer", card: "Card", cash: "Cash", online: "Online" }, { default: "card" }),
      fk("device_id", "devices", "Door", opt),
      text("note", 240, "Note", opt),
      at("recorded_at", "Recorded", { ...opt, rules: stamp("now", onCreate) }),
      text("recorded_by", 80, "Recorded by", { ...opt, rules: stamp("user-name", onCreate) }),
      bool("voided", "Voided", false),
      at("voided_at", "Voided on", { ...opt, rules: stamp("now", voidedNow) }),
      text("voided_by", 80, "Voided by", { ...opt, rules: stamp("user-name", voidedNow) }),
      // The box office's press: the same press sent again finds this payment instead of recording a second.
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // A payment taken online, written by Adminium alone: its reference (once), the service it came through
      // ("payments-stripe"), its currency, and any money given back at the service itself.
      text("payment_ref", 64, "Payment reference", { ...opt, unique: true }),
      text("provider", 64, "Taken through", opt),
      text("currency", 3, "Currency", opt),
      price("refunded_elsewhere", "Given back at the payment service", opt),
    ],
  },
  {
    ref: "refunds",
    keep: KEPT_FOR_TAX,
    label: l("Refund"),
    labelPlural: l("Refunds"),
    keyField: "method",
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      price("amount", "Amount", { rules: { validation: { min: 0.01 } } }),
      // Money back for tickets cancelled, or money back while the tickets still work.
      choice("kind", "What it is for", { cancelled_tickets: "Cancelled tickets", goodwill: "Money back, tickets stay" }, { default: "cancelled_tickets" }),
      // Money back with the tickets kept: off the order's total — unless it could not be sent back online.
      {
        ref: "counts_off",
        type: "int",
        default: 0,
        label: l("Taken off the total"),
        rules: { formula: { if: [{ and: [eq("kind", "goodwill"), eq("voided", false)] }, { if: [eq("refund_state", "not-sent"), 0, 1] }, 0] } },
      },
      choice("method", "How", { bank_transfer: "Bank transfer", card: "Card", cash: "Cash", online: "Online" }, { default: "bank_transfer" }),
      text("note", 240, "Note", opt),
      at("recorded_at", "Recorded", { ...opt, rules: stamp("now", onCreate) }),
      text("recorded_by", 80, "Recorded by", { ...opt, rules: stamp("user-name", onCreate) }),
      bool("voided", "Voided", false),
      at("voided_at", "Voided on", { ...opt, rules: stamp("now", voidedNow) }),
      text("voided_by", 80, "Voided by", { ...opt, rules: stamp("user-name", voidedNow) }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // A refund sent back online names the payment it gives back; Adminium sends the money and writes where it
      // stands (asked, pending, done, not sent) and the service's reference.
      fk("payment_id", "payments", "Payment refunded", opt),
      text("provider_ref", 64, "Refund reference", opt),
      choice("refund_state", "Refund sent", { asked: "Asked", pending: "On its way", done: "Sent", "not-sent": "Not sent" }, {
        ...opt,
        tones: { asked: "info", pending: "info", done: "pos", "not-sent": "danger" },
      }),
      // What the refund takes off the order: all of it, unless the money could not be sent back online.
      money("counted", "Counted", { formula: { if: [eq("refund_state", "not-sent"), 0, { coalesce: ["amount", 0] }] } }),
      // Which email the refund sends when it is made: 1 recorded by the box office; 0 none (voided, or sent back
      // online: that one says "Refund sent" once the money is on its way back).
      worked("refund_email", "Refund email", { formula: { if: [eq("voided", true), 0, { if: [eq("method", "online"), 0, 1] }] } }),
    ],
  },
  {
    ref: "guest_list",
    label: l("Guest"),
    labelPlural: l("Guest list"),
    keyField: "name",
    // A show's guest list holds no more people than its guest places.
    capacity: { kind: "parent", via: "event_id", size: { column: "guest_places" }, amount: "people" },
    states: { column: "status", initial: "not_in", strict: true, moves: { not_in: ["in"], in: ["not_in"] } },
    columns: [
      id,
      fk("event_id", "events", "Show", { index: true }),
      text("name", 120, "Full name", { semantic: "name" }),
      int("plus", "Plus", { default: 0, rules: { validation: { min: 0, max: 2 } } }),
      worked("people", "People", { formula: { add: [1, { coalesce: ["plus", 0] }] } }),
      text("on_behalf", 80, "On behalf of", opt),
      text("note", 240, "Note", opt),
      int("arrived", "Arrived", { default: 0, rules: { validation: { min: 0, max: 3 } } }),
      choice("status", "At the door", { not_in: "Not in", in: "In" }, { default: "not_in", tones: { not_in: "neutral", in: "pos" } }),
      at("in_at", "In at", { ...opt, rules: stamp("now", onStatus("in")) }),
      text("in_by", 80, "Let in by", { ...opt, rules: stamp("user-name", onStatus("in")) }),
      text("added_by", 80, "Added by", { ...opt, rules: stamp("user-name", onCreate) }),
    ],
  },
  {
    ref: "waitlist",
    label: l("Waitlist place"),
    labelPlural: l("Waitlists"),
    keyField: "email",
    unique: [["event_id", "email"]],
    states: {
      column: "status",
      initial: "waiting",
      strict: true,
      // Someone who left, was taken off or missed an offer can be put back on the list (at its end).
      moves: { waiting: ["offered", "left", "removed"], offered: ["claimed", "missed"], claimed: ["missed"], missed: ["waiting"], left: ["waiting"], removed: ["waiting"] },
    },
    columns: [
      id,
      fk("event_id", "events", "Show"),
      fk("customer_id", "customers", "Customer account", opt),
      text("email", 254, "Email", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      int("qty", "How many", { default: 1, rules: { validation: { min: 1, max: 4 } } }),
      choice("status", "Status", { waiting: "Waiting", offered: "Offered", claimed: "Claimed", missed: "Missed", left: "Left", removed: "Removed" }, {
        default: "waiting",
        tones: { waiting: "info", offered: "accent", claimed: "pos", missed: "neutral", left: "neutral", removed: "neutral" },
      }),
      fk("order_id", "orders", "Offer", opt),
      at("joined_at", "Joined", { ...opt, rules: stamp("now", [onCreate, onStatus("waiting")]) }),
      at("offered_at", "Offered", { ...opt, rules: stamp("now", onStatus("offered")) }),
      at("offer_until", "Offer runs until", { ...opt, rules: stamp({ addMinutes: { hours: setting("offer_hours"), notAfter: DOORS } }, onStatus("offered")) }),
    ],
  },
  {
    ref: "reminders",
    label: l("Reminder"),
    labelPlural: l("Reminders"),
    keyField: "email",
    // One reminder a person for a show's sale, and one for each presale.
    unique: [["event_id", "email", "target"]],
    columns: [
      id,
      fk("event_id", "events", "Show"),
      fk("customer_id", "customers", "Customer account", opt),
      text("email", 254, "Email", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      fk("ticket_type_id", "ticket_types", "Presale", opt),
      // "sale", or the presale type's number: what makes a reminder a person's one of a kind.
      text("target", 16, "For", { default: "sale", rules: { normalize: "trim" } }),
      at("type_sales_start", "Presale opens", { ...opt, rules: copyOf("ticket_type_id", "sales_start") }),
      at("on_sale_at", "On sale", { ...opt, rules: copyOf("event_id", "on_sale_at", true) }),
      at("created_at", "Asked on", { ...opt, rules: stamp("now", onCreate) }),
      at("sent_at", "Sent", opt),
    ],
  },
  {
    ref: "broadcasts",
    label: l("Message to buyers"),
    labelPlural: l("Messages to buyers"),
    keyField: "subject",
    // Sending claims the message first: a second person pressing Send on it is refused, never sent twice.
    // A send that stops part-way stays "going out" until it is finished.
    states: { column: "status", initial: "waiting", strict: true, moves: { waiting: ["sending", "sent"], sending: ["sent"] } },
    columns: [
      id,
      fk("event_id", "events", "Show"),
      choice("audience", "To", { everyone: "Everyone", type: "One ticket type", not_in: "Not yet checked in" }, { default: "everyone" }),
      fk("ticket_type_id", "ticket_types", "Ticket type", opt),
      choice("template", "About", {
        set_times: "Set times are up",
        doors: "Doors time changed",
        moved: "Postponed",
        cancelled: "Called off",
        other: "Something else",
      }, { default: "other" }),
      text("subject", 200, "Subject"),
      text("body", 1000, "Message"),
      // A postponement's message waits here until the box office sends it.
      choice("status", "Status", { waiting: "Waiting to be sent", sending: "Going out", sent: "Sent" }, { default: "waiting", tones: { waiting: "warn", sending: "info", sent: "pos" } }),
      // Who it reached, counted as it went: one email an order, to each buyer's address.
      int("people", "People", opt),
      int("order_count", "Orders", opt),
      at("sent_at", "Sent", { ...opt, rules: stamp("now", onStatus("sent")) }),
      text("sent_by", 80, "Sent by", { ...opt, rules: stamp("user-name", onStatus("sent")) }),
    ],
  },
  {
    ref: "messages",
    label: l("Email"),
    labelPlural: l("Emails"),
    keyField: "kind",
    columns: [
      id,
      choice("kind", "Kind", EMAIL_KINDS),
      choice("status", "Status", { queued: "Going out", held: "Waiting to be sent", sent: "Sent", failed: "Not sent", skipped: "Skipped" }, {
        default: "queued",
        tones: { queued: "info", held: "warn", sent: "pos", failed: "danger", skipped: "neutral" },
      }),
      text("to_address", 254, "To", { ...opt, semantic: "email" }),
      text("language", 16, "Language", opt),
      fk("order_id", "orders", "Order", opt),
      fk("ticket_id", "tickets", "Ticket", opt),
      fk("customer_id", "customers", "Customer", opt),
      fk("event_id", "events", "Show", opt),
      fk("waitlist_id", "waitlist", "Waitlist place", opt),
      fk("reminder_id", "reminders", "Reminder", opt),
      fk("refund_id", "refunds", "Refund", opt),
      fk("broadcast_id", "broadcasts", "Message to buyers", opt),
      // The cancellation a receipt is for ("Cancel a contract").
      receiptLinkColumn() as Column,
      at("due", "Due", opt),
      at("created_at", "Created", { ...opt, rules: stamp("now", onCreate) }),
      at("sent_at", "Sent", opt),
      text("error", 500, "What went wrong", opt),
      choice("skip_reason", "Why it was skipped", {
        overtaken: "A later email took its place",
        paid: "Paid",
        void: "Void",
        "no-longer-needed": "No longer needed",
        "by-hand": "Skipped by hand",
      }, opt),
      text("subject_override", 200, "Subject as sent", opt),
      text("body_override", 1000, "Message as sent", opt),
      text("approved_by", 80, "Sent by", opt),
      // Which send of a ticket to a friend a message is for: a ticket sent again is emailed again.
      text("repeat_key", 64, "Which send", opt),
    ],
  },
  /*
   * "Cancel a contract" (section 356a BGB): a buyer of a course or training keeps the 14-day right of withdrawal, and
   * the site offers a way to use it while the EU's parts show. What they type is kept as typed (the legal kit's table:
   * the order number at most 8 digits, "which tickets" at most 6), answered alike whether an order of that number
   * exists or not, with a receipt to the address typed. The box office links it to the order and marks it checked.
   */
  withdrawalsTable() as Table,
  {
    ref: "devices",
    label: l("Door"),
    labelPlural: l("Doors"),
    keyField: "name",
    columns: [id, text("name", 40, "Name"), bool("active", "In use", true)],
  },
];

export const TABLE_REFS = TABLES.map((t) => t.ref);
