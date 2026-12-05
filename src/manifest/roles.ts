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
 *                back online.
 *
 * Adminium's own admins see everything, as ever.
 *
 * The screens show or hide a button by the role, but the grants and the
 * limits below are what refuse the write — a hidden button is not a lock.
 */
import { PAGE_REFS } from "./pages.ts";
import { TABLE_REFS } from "./tables.ts";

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

export const ROLES = [
  {
    key: "box-office",
    name: "Box office",
    permissions: BOX_OFFICE,
  },
  {
    key: "box-office-manager",
    name: "Box office manager",
    // The right to give back online payments, for this app's own payments only; and the venue's own legal texts and
    // business in Adminium's Studio (this install's, never another's).
    permissions: [...BOX_OFFICE, "payments:@:refund", "legal:@:edit"],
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
