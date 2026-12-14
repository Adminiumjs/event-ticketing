/**
 * Who may do what, enforced by Adminium on every read and write.
 *
 *   box-office   the box office's own screens and the dashboard section:
 *                every show, type, code, order, payment, refund, message,
 *                guest list, waitlist and setting; postpone and cancel; the
 *                door too. Sees buyers' names and emails (to find them and
 *                write to them).
 *   door         the door screen only: reads tonight's shows, their tickets,
 *                orders, check-ins, door money and guest list; lets people in
 *                (a check-in row), takes a ticket's door money, sells at the
 *                door (an order held, each ticket's money taken on it, then
 *                paid), ticks guest-list arrivals. Never a payment of another
 *                kind, a refund, a cancel, a void, a setting, a code or a
 *                message; never marks an order paid while money is owed, and
 *                never changes an order's buyer, channel or note.
 *
 *   box-office-manager  everything the box office does, and gives money
 *                back to buyers who paid online (Adminium sends it back
 *                through the payment service). The box office records
 *                refunds of door and transfer money; it never sends money
 *                back online. The manager alone sets the site's look (its
 *                logo, line, accent, skin and the owner's theme over it: the
 *                box office's Skin pane); the box office never writes it.
 *                The manager alone reads and moderates the buyers' reviews
 *                (Forms & surveys keeps them: publish, hide with a reason,
 *                reply) and turns asking for them, and showing them, on.
 *
 * Neither box-office role writes what Adminium decides of an order's review
 * request (how it was made, when it could first be asked, when it was
 * reviewed), nor the buyer's own "Don't ask me to review this order"; "told
 * them about the review e-mail" is said as an order is made, never after.
 *
 * Adminium's own admins see everything, as ever.
 *
 * The screens show or hide a button by the role, but the grants and the
 * limits below are what refuse the write — a hidden button is not a lock.
 */
import { PAGE_REFS } from "./pages.ts";
import { LOOK_COLUMNS, TABLE_REFS, TABLES } from "./tables.ts";

const grant = (table: string, ...actions: string[]) => actions.map((action) => `table:@${table}:${action}`);
const view = (page: string) => `page:@${page}:view`;
/** Seeing a table's personal columns (a buyer's name and email). */
const pii = (table: string) => `table:@${table}:read_pii`;

/** The records the box office never deletes: money, check-ins and what was sent. */
const KEPT = new Set(["payments", "refunds", "door_collections", "messages", "check_ins", "orders", "tickets", "withdrawals"]);

/** What the door reads to run a night. */
const DOOR_READS = [
  "settings",
  "rooms",
  "events",
  "event_days",
  "ticket_types",
  "orders",
  "tickets",
  "check_ins",
  "door_collections",
  "payments",
  "guest_list",
  "devices",
];

/** What the box office holds: every table, page and buyer's details. */
const BOX_OFFICE = [
  "app:@:staff",
  ...TABLE_REFS.flatMap((table) => (KEPT.has(table) ? grant(table, "read", "create", "update") : grant(table, "read", "create", "update", "delete"))),
  ...PAGE_REFS.flatMap((page) => [view(page), `page:@${page}:edit`]),
  ...["orders", "customers", "tickets", "waitlist", "reminders", "messages", "guest_list", "withdrawals"].map(pii),
];

/** The review settings: asking buyers for a review, showing the reviews, and the venue's page on a review site. */
export const REVIEW_SETTINGS: readonly string[] = ["reviews_on", "reviews_public", "reviews_publish", "reviews_publish_asked", "review_link"];

/**
 * The settings the box office writes: every one but the site's look (its logo, line, accent, skin and the owner's
 * theme over it), which is the box office manager's to set in the Skin pane, and the review settings, the manager's
 * on the Reviews screen. A column Adminium works out itself (a formula, a stamp) is nobody's to write.
 */
export const BOX_OFFICE_SETTINGS = TABLES.find((t) => t.ref === "settings")!
  .columns.filter((c) => c.ref !== "id" && !LOOK_COLUMNS.includes(c.ref) && !REVIEW_SETTINGS.includes(c.ref) && c.ref !== "reviews_public_since" && (c.rules as { formula?: unknown } | undefined)?.formula === undefined)
  .map((c) => c.ref);

/**
 * What Adminium decides of an order's review request: how it was made, when it could first be asked, whether the
 * buyer was known, when it was reviewed. Nobody's to write, so staff can't clear a stamp and ask (or review) an order
 * twice; the formulas and totals beside them no role writes anyway.
 */
const DECIDED_FOR_REVIEWS: ReadonlySet<string> = new Set(["made_via", "review_ask_from", "customer_proved", "reviewed_at"]);
/** Said by the box office as it makes an order, and only then: that they told the buyer about the review e-mail. */
export const SAID_AT_SALE: readonly string[] = ["told_reviews"];
/** What only the buyer gives, on their own order: "Don't ask me to review this order". No role writes it for them. */
export const BUYERS_OWN: readonly string[] = ["no_review_request"];

/** The order columns the box office types: every one but those, and none Adminium works out (a total, a formula). */
const BOX_OFFICE_ORDERS = TABLES.find((t) => t.ref === "orders")!
  .columns.filter((c) => c.ref !== "id" && !DECIDED_FOR_REVIEWS.has(c.ref) && !BUYERS_OWN.includes(c.ref) && c.rules?.["rollup"] === undefined && c.rules?.["formula"] === undefined)
  .map((c) => c.ref);
/** An order as the box office makes it (told them, once) and changes it after (never). */
const ORDERS_LIMIT = { writable: BOX_OFFICE_ORDERS.filter((c) => !SAID_AT_SALE.includes(c)), creatable: BOX_OFFICE_ORDERS };

/**
 * Forms & surveys' reviews of the venue's shows, for the manager's Reviews screen: read them and their totals,
 * publish, hide with a reason and reply. Nobody deletes one.
 */
const REVIEWS = [
  { addOn: "forms", table: "reviews", actions: ["read", "update"], limit: { writable: ["state", "hide_reason", "reply"] } },
  { addOn: "forms", table: "review_totals", actions: ["read"] },
];

export const ROLES = [
  {
    key: "box-office",
    name: "Box office",
    permissions: BOX_OFFICE,
    // The site's look is the manager's (the Skin pane): Adminium refuses the box office's write of it, whatever a
    // screen shows.
    limits: { settings: { writable: BOX_OFFICE_SETTINGS }, orders: ORDERS_LIMIT },
  },
  {
    key: "box-office-manager",
    name: "Box office manager",
    // The right to give back online payments, for this app's own payments only; and the venue's own legal texts and
    // business in Adminium's Studio (this install's, never another's).
    permissions: [...BOX_OFFICE, "payments:@:refund", "legal:@:edit"],
    limits: { orders: ORDERS_LIMIT },
    tables: REVIEWS,
  },
  {
    key: "door",
    name: "Door",
    screensOnly: true,
    permissions: [
      "app:@:staff",
      ...DOOR_READS.flatMap((table) => grant(table, "read")),
      ...grant("check_ins", "create", "delete"),
      // Money taken at the door is recorded, never voided here (the box office does that).
      ...grant("door_collections", "create"),
      // A door sale: the order and its tickets in one write, then paid.
      ...grant("orders", "create", "update"),
      ...grant("tickets", "create"),
      ...grant("guest_list", "update"),
    ],
    limits: {
      // At the door: an order is sold held and paid once nothing is owed (Adminium refuses paid while money is
      // owed). A sale never needs "Pay at the door", which is the buyers' own choice.
      orders: {
        writable: ["status", "paid_method"],
        writableValues: { status: ["paid"], paid_method: ["card", "cash"] },
      },
      guest_list: { writable: ["status", "arrived"] },
    },
  },
];
