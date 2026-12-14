/**
 * The three doors the screens go through — one per side of the app, each the
 * calls that side makes and nothing else.
 *
 *   AudiencePort   the audience site: the public API through the venue's
 *                  browser keys (the shows, what is left, a price, buying,
 *                  an order's own link, the confirm link, a friend's ticket,
 *                  the waitlist, reminders);
 *   BoxOfficePort  the box office's screens: the data API as a signed-in
 *                  person (every row, the counts, phone orders, payments,
 *                  refunds, cancels, releases, the waitlist's offers);
 *   DoorPort       the door's screen: tonight's shows, a scan, a door
 *                  payment, a check-in and its undo, a door sale.
 *
 * Every answer is a wire shape (`wire.ts`) and every refusal an `ApiError`
 * carrying Adminium's code, so a screen has one path whoever answers: the
 * real server, or the demo's stand-in, which plays the same rules.
 */
import type { RvHold, RvOpen, RvReason, RvSent, RvSource, RvTaken } from "../reviews-module/index.ts";
import type { LegalNeedsFacts } from "@adminiumjs/legal-kit";
import type { VisitChoiceClient } from "@adminiumjs/skin-kit/visits";

import type { PageEntry, ServedPage } from "../app/pages.ts";

import type { ClaimReply, Config, HistoryEntry, Id, LegalTexts, ListQuery, ListReply, OrderBody, OrderReply, PoolCount, QuoteReply, Row, TypeLeft, Where, WithdrawalBody, WithdrawalReply } from "./wire.ts";

/** The skin package an install wears: its name, and whether the server's admin chose it for every venue. */
export interface SkinPackage {
  name: string;
  server: boolean;
}

/** The venue and its shows, as the audience site reads them. */
export interface Venue {
  settings: Row;
  /** The address of the venue's logo, a picture its settings row serves; null or absent while it has none. */
  logoUrl?: string | null;
  rooms: Row[];
  events: Row[];
  days: Row[];
  acts: Row[];
  types: Row[];
  questions: Row[];
  /** The venue's legal texts, read with the venue (absent from a port that keeps none: none written). */
  legal?: LegalTexts;
}

/** An order with its tickets, as its own page reads it. */
export interface OrderWithTickets {
  order: Row;
  tickets: Row[];
}

/**
 * What a buyer's page changes on their order at "Order and pay". `early_start` is the buyer's ask to start a course
 * within the 14 days: sent only to an install whose own order entry lists it as writable (an install on an older
 * version takes no such column, and its checkout must still go through), so a port drops it there.
 */
export interface OrderChange {
  answers?: Record<string, string> | null;
  access_note?: string | null;
  opt_in?: boolean;
  early_start?: boolean;
  /** The buyer's "Don't ask me to review this order": sent only ticked, and only to an install whose entry takes it. */
  no_review_request?: boolean;
  /**
   * The version of the legal texts the page showed at "Order and pay" (not a column: the door sends it as the order's
   * `legal_version` only where the install's config names the column for its door).
   */
  legalVersion?: number | null;
}

/** Why a review is hidden: Forms & surveys' reasons, the author's own request among them. */
export type HideReason = "abusive" | "names-someone" | "not-about-us" | "looks-fake" | "author-asked";

/** What a manager changes of a review. */
export interface ReviewChange {
  state?: "published" | "hidden";
  hide_reason?: HideReason | null;
  reply?: string | null;
}

export interface AudiencePort {
  config(): Promise<Config>;
  venue(): Promise<Venue>;
  /**
   * The venue's legal texts read again, as published now (after a moved version): never cached. Absent from a port
   * that keeps none. Any refusal reads as none.
   */
  legal?(): Promise<LegalTexts>;
  /**
   * "Cancel a contract": the declaration as typed, answered alike whether an order of that number exists or not.
   * `clientKey` makes a retry land on the same declaration. Absent from a port that takes none.
   */
  withdraw?(body: WithdrawalBody, clientKey: string): Promise<WithdrawalReply>;
  /**
   * The venue's live Landing pages, by address and title, in Adminium's order (the Landing pages add-on attached to
   * this install). Absent from a port that serves none; none is an empty list, whatever went wrong.
   */
  landingPages?(): Promise<PageEntry[]>;
  /** One live Landing page's document by its address; null for a draft, a page switched off and a page nobody made alike. */
  landingPage?(address: string): Promise<ServedPage | null>;
  /**
   * The venue's published reviews and their totals, as the reviews module reads them (the home page's block, a show's,
   * the reviews page): none while Forms & surveys keeps none for the app. Absent from a port that keeps no reviews.
   */
  reviewSource?(): RvSource;
  /** A review e-mail's link (`/review#<token>`): what it reviews, or a refusal for a link that no longer works. */
  readReviewLink?(token: string): Promise<RvOpen>;
  /** The review sent through that link: once. Answers what Adminium said of it: on the site now, or waiting. */
  sendReviewLink?(token: string, review: RvSent): Promise<RvTaken>;
  /** What is left of each type of a show (said only when little is). */
  left(eventId: Id): Promise<TypeLeft[]>;
  /** The same for several shows in one ask (Adminium 0.3.9): each show's types, in one list. Absent from a port that asks one show at a time. */
  leftAll?(eventIds: readonly Id[]): Promise<TypeLeft[]>;
  /** The types a code unlocks on a show. */
  unlock(eventId: Id, code: string): Promise<Row[]>;

  /**
   * The quiet person check: proves this browser to the server ahead of a write that asks for it (a checkout,
   * a sign-in, a reminder). False when it could not be proved.
   */
  prove(): Promise<boolean>;
  /** The order priced by Adminium, written nowhere. */
  quote(body: OrderBody): Promise<QuoteReply>;
  /** The order made, its places held. `clientKey` makes a retry land on the same order. */
  buy(body: OrderBody, clientKey: string): Promise<OrderReply>;

  /** Opens an order behind its own link (the code in the link's fragment). */
  openOrder(token: string): Promise<ClaimReply>;
  /** The order the link opened. */
  order(): Promise<OrderWithTickets>;
  /**
   * How the buyer pays (at the door, by transfer — then confirmed by email —,
   * at no charge), or letting it go. On a waitlist offer, `keep` claims fewer
   * than offered: the rest go back to the waitlist. `orderId` names one of the
   * signed-in person's orders; without it, the order the link opened.
   */
  choose(status: "paying" | "door" | "confirming" | "no_charge" | "let_go", keep?: number, orderId?: Id): Promise<Row>;
  /**
   * Whether the venue takes payments online right now, through Adminium's pay page: `online` shows "Pay now"
   * (otherwise every screen reads as it always has); `test` while someone who manages payments rehearses the
   * checkout on this address (no money moves, and the order is sample data). Absent from a port that cannot.
   */
  payments?(): Promise<{ online: boolean; test: boolean }>;
  /**
   * Where the buyer pays an order now: its pay link on Adminium's pay page, for the order the link opened or one
   * of the signed-in person's (`orderId`). Refused `PUBLIC_PAY_REFUSED` (`params.reason`: off, nothing-due,
   * not-now, not-payable) when it cannot be paid online.
   */
  payLink?(orderId?: Id): Promise<string>;
  /**
   * The demo's pay page, played in place: the order is paid at once and nothing leaves the page (no money
   * moves). Only the demo's port has it; a real one sends the buyer to `payLink`.
   */
  payInPlace?(orderId?: Id): Promise<Row>;
  /**
   * Where the order's newest online payment stands, for the buyer back from the pay page: `none` (none started),
   * `open` (the service has not said yet), `confirming` (a bank is confirming it), `paid`, `failed` or `expired`
   * (nothing taken). Absent from a port that cannot say.
   */
  payState?(orderId?: Id): Promise<{ state: "none" | "open" | "confirming" | "paid" | "failed" | "expired"; test: boolean }>;
  /**
   * The emailed confirm link: the transfer checkout goes on to waiting for the transfer. `legalVersion` is the version
   * of the legal texts the confirm page showed, sent where the install's config names the column for that door.
   */
  confirmTransfer(token: string, legalVersion?: number | null): Promise<Row>;
  /**
   * "Send it again": the confirm email of the order the link opened, made again with a new confirm link (the
   * one in the earlier email opens nothing from then on). Adminium answers a second ask within the minute as
   * the first, sending nothing new; `PUBLIC_LIMIT_REACHED` once as many as it sends in a day went (to this
   * order, or to its address), `PUBLIC_CODE_UNAVAILABLE` while it cannot send one, `PUBLIC_WRITE_REFUSED` once
   * the order no longer waits for its confirm.
   */
  confirmAgain(): Promise<void>;

  /**
   * The venue's bank details, for a transfer: read through the door the page came by (the order's own link,
   * the emailed confirm link, or the signed-in person), each of which only a proved session may read.
   */
  bank(door: BankDoor): Promise<Row>;

  /** A ticket sent to a friend, taken back, a refund asked or withdrawn, or cancelled when nothing was paid. */
  sendTicket(ticketId: Id, email: string, name: string): Promise<Row>;
  takeBack(ticketId: Id): Promise<Row>;
  askRefund(ticketId: Id): Promise<Row>;
  withdrawRefund(ticketId: Id): Promise<Row>;
  /** Cancelled when nothing was paid; on a show that keeps a waitlist (`toWaitlist`) the place goes to it. */
  cancelTicket(ticketId: Id, toWaitlist?: boolean): Promise<Row>;

  /** A friend's ticket, opened by the link emailed to them, and accepted in their name. */
  openTicket(token: string): Promise<Row>;
  acceptTicket(token: string, name: string): Promise<Row>;

  joinWaitlist(eventId: Id, email: string, qty: number): Promise<Row>;
  remindMe(eventId: Id, email: string, ticketTypeId: Id | null): Promise<Row>;

  /** A ticket's name (and its answers) written: the ticket keeps its code. */
  nameTicket(ticketId: Id, name: string, answers?: Record<string, string> | null): Promise<Row>;
  /** The opened order's own details: the answers, the access note, the opt-in. */
  updateOrder(values: OrderChange, orderId?: Id): Promise<Row>;
  /** A moved show: the buyer keeps their tickets for the new date. */
  keep(orderId: Id): Promise<Row>;
  /** A transfer checkout's confirm link: the order it confirms, read before the press. */
  openConfirm(token: string): Promise<Row>;

  /** Sign in by email: a link and a 6-digit code go to the address. */
  signIn(email: string): Promise<void>;
  /** The code typed from that email. */
  verify(email: string, code: string): Promise<Person>;
  /** The link from that email. */
  openSignIn(token: string): Promise<Person>;
  /** The person this browser is signed in as, or null. */
  me(): Promise<Person | null>;
  signOut(): Promise<void>;
  /** Signs out here and on every device this person signed in on. */
  signOutEverywhere(): Promise<void>;
  /** "Delete my details": refused with `PUBLIC_CODE_STEP_UP` when the sign-in is not fresh. */
  forget(): Promise<void>;
  /**
   * The buyer is shown one of the site's screens, by the name the manifest's customer `routes` give it, for the
   * owner's Visitors tab (Adminium 0.3.98). Adminium decides whether it is counted; nothing waits for it, nothing
   * throws. Absent (the demo): nothing is sent.
   */
  seen?(screen: string): void;
  /**
   * The buyer opened an event's page: its one row is read, which is what Adminium counts as a look at it (a list never
   * is). Its answer is not needed; nothing throws. Absent (the demo): nothing is read.
   */
  looked?(eventId: string): void;
  /** The public client the visit banner asks and answers through. Absent (the demo): the banner draws nothing. */
  readonly visits?: VisitChoiceClient;
  /** The signed-in person's orders, each with its tickets, and the tickets they hold from someone else's order. */
  myOrders(): Promise<{ orders: OrderWithTickets[]; held: Row[] }>;
  /** One of the signed-in person's orders (its own page). */
  myOrder(orderId: Id): Promise<OrderWithTickets>;
  /** A paid order's receipt, as a file to save: drawn by the add-on that makes receipts. */
  receipt(orderId: Id): Promise<Blob>;
  /** The signed-in person's places on waitlists (with any live offer's order). */
  myWaitlist(): Promise<Row[]>;
  leaveWaitlist(waitlistId: Id): Promise<Row>;
}

/** The door a page reads the bank details through. */
export type BankDoor = "link" | "confirm" | "me";

/** Who a sign-in names. */
export interface Person {
  email: string;
  name: string | null;
}

/**
 * Whether the app takes payments online, and what this person may do with them, as Adminium says: `on` someone
 * switched the app on; `online` buyers can pay online right now; `test` this person rehearses; `refund` they may
 * send money back online.
 */
export interface StaffPayments {
  on: boolean;
  online: boolean;
  test: boolean;
  refund: boolean;
}

/** Who is signed in to the box office or the door, and what they may do. */
export interface StaffPerson {
  name: string;
  roles: string[];
  /** Where a test of a message goes. */
  email?: string | null;
  /**
   * What the person may do with each of the app's tables (by short name), as Adminium says: a screen leaves
   * out a button whose write would be refused. Absent or null when Adminium does not say (every button shows).
   */
  tables?: Record<string, string[]> | null;
}

/** A show's own rows saved with it: its days, ticket types, acts and questions (a row without an id is new; one left out goes). */
export interface EventChildren {
  event_days: Record<string, unknown>[];
  ticket_types: Record<string, unknown>[];
  acts: Record<string, unknown>[];
  questions: Record<string, unknown>[];
}

export interface BoxOfficePort {
  /**
   * What this install's legal texts still need, as Adminium tells a person who may write them (Studio › Legal
   * texts); null where it tells this person nothing, the install reads none (one still on 0.2.7), or no answer.
   * Absent from a port that cannot ask.
   */
  legalNeeds?(): Promise<LegalNeedsFacts | null>;
  /**
   * Hear when a request waits out the person's rate limit, and until when (null: going again) — a long run
   * says so while it waits. Returns how to stop hearing. A port that never waits need not have it.
   */
  onRateWait?(hear: (until: number | null) => void): () => void;
  me(): Promise<StaffPerson>;
  config(): Promise<Config>;
  /** Every row of a table the person may read. */
  rows(table: string): Promise<Row[]>;
  /** A page of a table's rows, filtered and sorted, with how many match in all. */
  list(table: string, query?: ListQuery): Promise<ListReply>;
  /** How many rows of a table match. */
  count(table: string, where?: Where[]): Promise<number>;
  /** What happened to a row, oldest first — for an order, its tickets', payments', refunds' and door money's too. */
  history(table: string, id: Id): Promise<HistoryEntry[]>;
  /** A show's pools: each type's, and the show's own. */
  counts(eventId: Id): Promise<PoolCount[]>;

  /** A row added, changed or deleted: a guest, a waitlist place, a code, a setting, a room, a door, a note. */
  create(table: string, values: Record<string, unknown>): Promise<Row>;
  /**
   * A row changed. With `from`, only while the row is still in that state (a table that keeps states): a
   * row another screen moved on since is refused (`STATE_MOVE_REFUSED`), never changed from where it is now.
   */
  update(table: string, id: Id, values: Record<string, unknown>, from?: string): Promise<Row>;
  remove(table: string, id: Id): Promise<void>;
  /**
   * A show saved with its days, types, acts and questions in one write; a new one when `id` is null. Each
   * list given is the whole list (a row left out goes); a list not given is left as it is.
   */
  saveEvent(id: Id | null, values: Record<string, unknown>, children: Partial<EventChildren>): Promise<Row>;
  /** Emails the box office writes into the outbox itself, one for each row given (a transfer reminder, tickets sent again). */
  mail(kind: string, rows: Record<string, unknown>[]): Promise<void>;
  /**
   * A message to a show's buyers: kept waiting in Messages, or sent now with its emails, one an order
   * (`to`). Sending claims the message first (waiting → sending, which a second sender is refused), writes
   * each email the message does not have yet, then marks it sent: a send that stops part-way is picked up
   * by sending it again, and nobody gets it twice.
   */
  broadcast(values: Record<string, unknown>, to: Record<string, unknown>[], send: boolean): Promise<Row>;
  /** A waiting message sent as it stands (its words changed first), or one that stopped part-way finished. */
  sendBroadcast(id: Id, values: Record<string, unknown>, to: Record<string, unknown>[]): Promise<Row>;

  /** The file types the box office's exports come in (absent: the screen writes a CSV itself). */
  exportFormats?(): string[];
  /** A poster uploaded as a public picture; its address (the demo keeps it in the browser). */
  uploadPoster?(file: File, eventId: Id | null): Promise<string>;
  /** Ends the box office's session (Adminium's own sign-out); the demo has none. */
  signOut?(): Promise<void>;
  /** The audience site beside the box office, where the Skin pane's Preview opens; absent or null where it can't be told. */
  customerAddress?(): string | null;
  /**
   * A manager's: Forms & surveys' reviews of the venue's shows, newest first. Null while Forms keeps none for the app,
   * or this person reads none (the Reviews screen then says whose they are). Absent from a port that keeps none.
   */
  reviews?(): Promise<Row[] | null>;
  /** A manager's: one review published, hidden with its reason, or answered (`reply`). */
  setReview?(id: Id, values: ReviewChange): Promise<Row>;
  /**
   * Why each of these reviews waits, as Adminium's filter found it (codes only), by id: only those it kept a note of.
   * Empty from an Adminium that keeps none. Absent from a port that keeps no reviews.
   */
  reviewHolds?(ids: readonly Id[]): Promise<Map<string, RvHold>>;
  /** One review deleted for good, with a reason from the fixed list: Adminium lets only its Super Admin and Admin. */
  deleteReview?(id: Id, reason: RvReason): Promise<void>;
  /**
   * The install's own skin package the audience site wears, by its name, and whether the server's admin chose it for
   * every venue (Studio's every-install switch: the served skin entry's `set: "server"`); null for none. Absent from a
   * port that cannot ask.
   */
  skinPackage?(): Promise<SkinPackage | null>;
  /**
   * Whether this person may open Studio's Skins (Adminium's bootstrap lists `manifests.manage` in their system
   * actions); false where it can't be read (a screens-only session). Discovery only: Adminium checks every write.
   */
  mayManageStudio?(): Promise<boolean>;
  /**
   * The venue's live Landing pages as the audience site reads them (its served config's `pages`), for the Skin pane;
   * null while the install serves none (no Landing pages add-on attached). Absent from a port that cannot ask.
   */
  landingPages?(): Promise<PageEntry[] | null>;
  /** A box-office order priced by Adminium, written nowhere. */
  quote(body: OrderBody): Promise<QuoteReply>;
  /** A phone order or comps: made held; `clientKey` makes a retry land on the same order. */
  newOrder(body: OrderBody, clientKey: string): Promise<OrderReply>;
  /** An order moved on by the box office (to the door, to waiting for a transfer, released, paid). */
  move(orderId: Id, status: string, values?: Record<string, unknown>, from?: string): Promise<Row>;
  /** Money recorded; `key` makes a retry of the same press land on the same payment, never a second one. */
  recordPayment(orderId: Id, amount: number, method: "bank_transfer" | "card" | "cash", note?: string | null, key?: string): Promise<Row>;
  recordRefund(orderId: Id, amount: number, method: "bank_transfer" | "card" | "cash", kind: "cancelled_tickets" | "goodwill", key?: string): Promise<Row>;
  /**
   * Payments online: whether the app takes them and what this person may do (null, or absent, from an Adminium
   * that does not say: then no payment control shows and the screens read as they always have).
   */
  payments?(): Promise<StaffPayments | null>;
  /** An order's pay link to copy: the one its buyer already holds while it works, else a new one. */
  payLink?(orderId: Id): Promise<{ url: string; expiresAt: number }>;
  /**
   * Money sent back online: a refund row naming the payment taken online (`paymentId`), which Adminium sends
   * back through the payment service and stamps. Refused unless this person may give refunds.
   */
  refundOnline?(orderId: Id, paymentId: Id, amount: number, kind: "cancelled_tickets" | "goodwill", note: string | null, key?: string): Promise<Row>;
  /** Tickets cancelled (on a show with a waitlist, handed to it). */
  cancelTickets(ticketIds: Id[], cause: "box_office" | "request"): Promise<void>;
  declineRefund(ticketId: Id): Promise<Row>;
  /** The places back for a waitlist offered to the next people, strictly in joining order. */
  offerWaitlist(eventId: Id): Promise<Row[]>;
  /**
   * A show and its live orders cancelled, each order its own write (one moved on meanwhile is left for the
   * next run, which picks up where this one stopped); their cancellation emails are held until sent.
   */
  cancelShow(eventId: Id): Promise<void>;
}

export interface DoorPort {
  me(): Promise<StaffPerson>;
  config(): Promise<Config>;
  /** A code scanned or typed: its ticket, order and any check-in today; null for no such ticket. */
  find(code: string, eventDayId: Id): Promise<{ ticket: Row; order: Row; checkIn: Row | null } | null>;
  /** A ticket's door money taken (and the order paid when nothing is owed any more); a replay from the phone's offline list carries its time. */
  collect(ticketId: Id, method: "card" | "cash", deviceId: Id | null, occurredAt?: number): Promise<Row>;
  checkIn(ticketId: Id, eventDayId: Id, deviceId: Id | null, occurredAt?: number): Promise<Row>;
  undo(checkInId: Id): Promise<void>;
  /**
   * An order the door took money on, paid once nothing is owed: a held door
   * sale or a pay-at-the-door order moved to paid (a lost race is paid
   * either way). Answers the order as it stands after.
   */
  settle(orderId: Id, method: "card" | "cash"): Promise<Row>;
  /** A cheap read: whether Adminium answers at all (the door's check before it says it is back online). */
  ping?(): Promise<void>;
  /** Told when the session ends (signed out here or elsewhere, timed out): nothing is taken until the person signs in again. */
  onSessionEnded?(listener: () => void): void;
  /** To Adminium's sign-in, coming back here after. */
  signInAgain?(): void;
}
