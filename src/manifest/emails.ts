/**
 * The venue's emails, one template per outbox kind, in the languages the app
 * ships.
 *
 * Each email's words are a small record of sentences (`Words`), and the layout
 * that holds them is written once below, so a translation is only the words —
 * nobody re-builds a block list per language, and no language can lose a block
 * the others have. They are written without counts: Adminium's templates have
 * no plural forms, so "your tickets" reads right for one and for six.
 *
 * `{{…}}` are the outbox's variables, filled by Adminium when it sends:
 * `order.*`, `ticket.*`, `reminder.*`, `refund.*`, `broadcast.*` through the message's links
 * (and one link on from there, `order.event.*`); `practice.*` the venue's
 * settings row; `recipient.name` the person; `appName` the venue's name;
 * `manage_url` the audience site's order page and `booking_url` its front
 * page. A time reads in the person's language and on the venue's clock; money
 * in the connection's currency.
 *
 * A code is sent only to the person it opens a page for: the order's link to
 * its buyer, the confirm link only in "Confirm your order", a ticket's own
 * link only to the friend it is sent to or held by.
 */
import { LEGAL_EMAIL_WORDS } from "@adminiumjs/legal-kit";
import { receiptTemplate, RECEIPT_KIND, versionSource, type IdentityVars } from "@adminiumjs/legal-kit/manifest";

import { EARLY_START, MODEL_FORM, NO_WITHDRAWAL, WITHDRAWAL_INFO, withTrader } from "../legal/texts.ts";
import { EMAIL_AR, EMAIL_CS, EMAIL_DA, EMAIL_DE, EMAIL_FR, EMAIL_ZH_CN, EMAIL_ZH_TW } from "./email-words.ts";
import type { Tag } from "./labels.ts";
import type { Kind } from "./outbox.ts";

/** One email's sentences. */
export interface Words {
  name: string;
  subject: string;
  preheader: string;
  heading: string;
  paras: string[];
  button?: string;
  foot: string;
}

/**
 * Kinds sent with another kind's template: the friend's reminder the evening before shares the one at noon on the day,
 * which writes the date out (Adminium took 32 templates at most before 0.3.99, which takes 64).
 */
export const SHARED_TEMPLATE: Partial<Record<Kind, Kind>> = { "tomorrow-holder": "tonight-holder" };
/** The kinds with a template of their own. */
export type TemplateKind = Exclude<Kind, "tomorrow-holder">;
/** A kind's template key. */
export const templateOf = (kind: Kind): string => `events-${SHARED_TEMPLATE[kind] ?? kind}`;

export type EmailWords = Record<TemplateKind, Words> & {
  order: string;
  address: string;
  bankTitle: string;
  bankName: string;
  bankBank: string;
  bankNumber: string;
  bankRouting: string;
  bankReference: string;
  /** Said only when the email carries the receipt (Invoices & Receipts draws it). */
  receiptAttached: string;
  /** The review e-mails' own lines: under the stars, the button, the stop link. */
  review: ReviewLines;
};

/** What the two review e-mails say beside their own heading and words. */
export interface ReviewLines {
  /** "Tap a star to open the review page." */
  starsHint: string;
  button: string;
  /** "We publish good and bad reviews alike.": only while the site shows reviews. */
  alike: string;
  /** Adminium's stop link, and the line under it. */
  stop: string;
  stopNote: string;
  /** In their place where no stop link could be made: a way to say no all the same. */
  noStop: string;
}

const KEEP = "Order {{order.number}}. The button opens your order — keep this email.";
const HAVE = "You have tickets for this show · order {{order.number}}.";
const HOLDER = "{{ticket.order.buyer_name}} sent you this ticket. Any money back goes to them.";

export const EMAIL_EN: EmailWords = {
  order: "Order",
  address: "{{appName}} · {{legal.business.address|}} · {{legal.business.email|}}",
  bankTitle: "Pay by bank transfer",
  bankName: "Account name",
  bankBank: "Bank",
  bankNumber: "Account number",
  bankRouting: "Sort code or routing number",
  bankReference: "Reference",
  receiptAttached: "Your receipt is attached.",
  review: {
    starsHint: "Tap a star to open the review page.",
    button: "Write a review",
    alike: "We publish good and bad reviews alike.",
    stop: "Stop review requests",
    stopNote: "One click. You don't need to sign in.",
    noStop: "Don't want these? Write to {{practice.contact_email}} and we won't ask again."
  },
  tickets: {
    name: "Your tickets",
    subject: "Your tickets for {{order.event.name}} · {{order.number}}",
    preheader: "{{order.event.doors_at.date}} · doors {{order.event.doors_at.time}}",
    heading: "You're going to {{order.event.name}}",
    paras: [
      "{{order.event.doors_at.date}} · Doors {{order.event.doors_at.time}} · on stage {{order.event.starts_at.time}} · {{order.room.name}}. {{order.event.age_note}}",
      "Show each ticket's code at the door. Anything owed is paid there, by card or cash.",
    ],
    button: "See my order",
    foot: KEEP,
  },
  "tickets-paid": {
    name: "Your tickets (paid at the box office)",
    subject: "Your tickets for {{order.event.name}} · {{order.number}}",
    preheader: "Paid · {{order.total}}",
    heading: "You're going to {{order.event.name}}",
    paras: [
      "{{order.event.doors_at.date}} · Doors {{order.event.doors_at.time}} · on stage {{order.event.starts_at.time}} · {{order.room.name}}. {{order.event.age_note}}",
      "Paid in full: {{order.total}}. Show each ticket's code at the door.",
    ],
    button: "See my order",
    foot: KEEP,
  },
  "tickets-online": {
    name: "Your tickets (paid online)",
    subject: "Your tickets for {{order.event.name}} · {{order.number}}",
    preheader: "Paid online · {{order.total}}",
    heading: "You're going to {{order.event.name}}",
    paras: [
      "{{order.event.doors_at.date}} · Doors {{order.event.doors_at.time}} · on stage {{order.event.starts_at.time}} · {{order.room.name}}. {{order.event.age_note}}",
      "Paid online: {{order.total}}. Your tickets work now. Show each ticket's code at the door.",
    ],
    button: "See my order",
    foot: KEEP,
  },
  "transfer-confirm": {
    name: "Confirm your order",
    subject: "Confirm your order for {{order.event.name}} · {{order.number}}",
    preheader: "Confirm by {{order.held_until.time}} to keep your tickets",
    heading: "Confirm your order",
    paras: [
      "You chose to pay for your {{order.event.name}} tickets by bank transfer. Press the button by {{order.held_until.time}} to confirm the order, and we will send the bank details.",
      "Until then your tickets are held for you.",
    ],
    button: "Confirm and pay",
    foot: "You're getting this because this address was used to order tickets at {{appName}}. Didn't order? Ignore it.",
  },
  "transfer-confirm-offer": {
    name: "Confirm your waitlist tickets",
    subject: "Confirm your order for {{order.event.name}} · {{order.number}}",
    preheader: "Confirm by {{order.offer_until.date}}, {{order.offer_until.time}} to keep your tickets",
    heading: "Confirm your order",
    paras: [
      "You chose to pay for your {{order.event.name}} tickets from the waitlist by bank transfer. Press the button by {{order.offer_until.date}}, {{order.offer_until.time}} to confirm the order, and we will send the bank details.",
      "Until then your tickets are held for you.",
    ],
    button: "Confirm and pay",
    foot: "You're getting this because this address was used to claim tickets from the waitlist at {{appName}}. Didn't? Ignore it.",
  },
  "transfer-waiting": {
    name: "Waiting for your transfer",
    subject: "Pay by {{order.pay_by.date}} to keep your {{order.event.name}} tickets · {{order.number}}",
    preheader: "{{order.balance}} by {{order.pay_by.date}}, {{order.pay_by.time}}",
    heading: "One step left: the bank transfer",
    paras: [
      "Send {{order.balance}} by {{order.pay_by.date}}, {{order.pay_by.time}}, with the reference {{order.number}}. Your tickets arrive by email once it is in.",
      "Unpaid tickets go back on sale {{practice.release_after_hours}} hours after that.",
    ],
    button: "See my order",
    foot: KEEP,
  },
  "transfer-reminder": {
    name: "Reminder: your transfer",
    subject: "Reminder: your transfer for {{order.event.name}} · {{order.number}}",
    preheader: "{{order.balance}} was due {{order.pay_by.date}}",
    heading: "Your transfer hasn't arrived yet",
    paras: [
      "We haven't received {{order.balance}} for order {{order.number}}. It was due {{order.pay_by.date}}, {{order.pay_by.time}}.",
      "Unpaid tickets go back on sale soon. If you have already sent it, you don't need to do anything.",
    ],
    button: "See my order",
    foot: KEEP,
  },
  "transfer-released": {
    name: "Your tickets went back on sale",
    subject: "Your {{order.event.name}} tickets went back on sale · {{order.number}}",
    preheader: "The transfer didn't arrive in time",
    heading: "Your tickets went back on sale",
    paras: ["The transfer for order {{order.number}} didn't arrive in time, so its tickets went back on sale. If you sent it after all, write to {{practice.contact_email}}."],
    button: "See what's on",
    foot: "Order {{order.number}}.",
  },
  "payment-received": {
    name: "Payment received",
    subject: "Payment received · {{order.event.name}} · {{order.number}}",
    preheader: "{{order.paid_in}} received · your tickets",
    heading: "Payment received",
    paras: [
      "Thank you — we received {{order.paid_in}} for order {{order.number}}. Here are your tickets.",
      "{{order.event.doors_at.date}} · Doors {{order.event.doors_at.time}} · {{order.room.name}}.",
    ],
    button: "See my order",
    foot: KEEP,
  },
  "friend-offer": {
    name: "A ticket from a friend",
    subject: "{{ticket.order.buyer_name}} sent you a ticket for {{ticket.event.name}}",
    preheader: "Accept it by {{ticket.offer_until.date}}, {{ticket.offer_until.time}}",
    heading: "{{ticket.order.buyer_name}} sent you a ticket for {{ticket.event.name}}",
    paras: [
      "{{ticket.name}} · {{ticket.event.doors_at.date}} · doors {{ticket.event.doors_at.time}}.",
      "Accept it by {{ticket.offer_until.date}}, {{ticket.offer_until.time}} and it becomes yours, with its own code. Accept it before doors, or ask {{ticket.order.buyer_name}} for the ticket at the door.",
    ],
    button: "Accept ticket",
    foot: "{{ticket.order.buyer_name}} sent this from their {{appName}} order. Ignore it and the ticket stays with them.",
  },
  "friend-ready": {
    name: "Your ticket is ready",
    subject: "Your ticket for {{ticket.event.name}}",
    preheader: "{{ticket.event.doors_at.date}} · doors {{ticket.event.doors_at.time}}",
    heading: "Your ticket is ready",
    paras: [
      "{{ticket.holder_name}} · {{ticket.name}} · {{ticket.code.grouped}}",
      "{{ticket.event.doors_at.date}} · Doors {{ticket.event.doors_at.time}}. Show this code at the door.",
    ],
    button: "See my ticket",
    foot: "Accepted from {{ticket.order.buyer_name}}. The button opens your ticket — keep this email.",
  },
  "friend-returned": {
    name: "Your ticket came back",
    subject: "Your {{ticket.event.name}} ticket came back",
    preheader: "It wasn't accepted in time",
    heading: "Your ticket came back",
    paras: ["The ticket you sent to {{ticket.pending_name}} wasn't accepted in time, so it is yours again. Its code still works."],
    button: "See my order",
    foot: "You sent this ticket from your {{appName}} order.",
  },
  "holder-set": {
    name: "A ticket in your name",
    subject: "A ticket for {{ticket.event.name}} in your name",
    preheader: "{{ticket.event.doors_at.date}} · doors {{ticket.event.doors_at.time}}",
    heading: "A ticket for {{ticket.event.name}} is yours",
    paras: ["The box office put this ticket in your name: {{ticket.name}} · {{ticket.code.grouped}}. Show the code at the door."],
    button: "See my ticket",
    foot: "The button opens your ticket — keep this email.",
  },
  "waitlist-offer": {
    name: "Tickets are back",
    subject: "Tickets for {{order.event.name}} are yours if you want them",
    preheader: "Claim them by {{order.offer_until.date}}, {{order.offer_until.time}}",
    heading: "Tickets came back for {{order.event.name}}",
    paras: [
      "You're next on the waitlist. Claim them by {{order.offer_until.date}}, {{order.offer_until.time}} — after that they go to the next person.",
      "You may take fewer than we offer.",
    ],
    button: "Claim my tickets",
    foot: "You joined the waitlist for this show.",
  },
  "on-sale": {
    name: "On sale soon",
    subject: "{{reminder.event.name}} goes on sale at {{reminder.on_sale_at.time}}",
    preheader: "{{reminder.on_sale_at.date}}, {{reminder.on_sale_at.time}}",
    heading: "{{reminder.event.name}} goes on sale at {{reminder.on_sale_at.time}}",
    paras: ["Tickets go on sale {{reminder.on_sale_at.date}} at {{reminder.on_sale_at.time}}."],
    button: "Get tickets",
    foot: "You asked us to remind you once, before tickets go on sale.",
  },
  "on-sale-presale": {
    name: "Presale soon",
    subject: "The {{reminder.event.name}} presale opens at {{reminder.type_sales_start.time}}",
    preheader: "{{reminder.type_sales_start.date}}, {{reminder.type_sales_start.time}}",
    heading: "The {{reminder.event.name}} presale opens at {{reminder.type_sales_start.time}}",
    paras: ["{{reminder.ticket_type.name}} goes on sale {{reminder.type_sales_start.date}} at {{reminder.type_sales_start.time}}."],
    button: "Get tickets",
    foot: "You asked us to remind you once, before the presale opens.",
  },
  moved: {
    name: "Your show has moved",
    subject: "{{order.event.name}} has moved to {{order.event.doors_at.date}}",
    preheader: "Your tickets work on the new date",
    heading: "{{order.event.name}} has moved",
    paras: [
      "{{order.event.name}} is now on {{order.event.doors_at.date}}, doors {{order.event.doors_at.time}}. Your tickets work on the new date.",
      "If you can't make it, cancel your tickets from your order's page.",
    ],
    button: "Keep or refund my tickets",
    foot: HAVE,
  },
  "moved-holder": {
    name: "Your show has moved (a friend's ticket)",
    subject: "{{ticket.event.name}} has moved to {{ticket.event.doors_at.date}}",
    preheader: "Your ticket works on the new date",
    heading: "{{ticket.event.name}} has moved",
    paras: ["{{ticket.event.name}} is now on {{ticket.event.doors_at.date}}, doors {{ticket.event.doors_at.time}}. Your ticket works on the new date.", HOLDER],
    button: "See my ticket",
    foot: "You hold a ticket for this show.",
  },
  "cancelled-paid": {
    name: "Your show is cancelled (paid)",
    subject: "{{order.event.name}} on {{order.event.doors_at.date}} is cancelled",
    preheader: "Your money comes back",
    heading: "{{order.event.name}} is cancelled",
    paras: [
      "We're sorry — {{order.event.name}} on {{order.event.doors_at.date}} is cancelled.",
      "You paid {{order.received}}. We will give it back {{practice.refund_payback_text}}, the way you paid.",
    ],
    button: "See my order",
    foot: HAVE,
  },
  "cancelled-unpaid": {
    name: "Your show is cancelled (nothing paid)",
    subject: "{{order.event.name}} on {{order.event.doors_at.date}} is cancelled",
    preheader: "Nothing to pay",
    heading: "{{order.event.name}} is cancelled",
    paras: ["We're sorry — {{order.event.name}} on {{order.event.doors_at.date}} is cancelled.", "You paid nothing, so there's nothing to give back."],
    button: "See my order",
    foot: HAVE,
  },
  "cancelled-online": {
    name: "Your show is cancelled (paid online)",
    subject: "{{order.event.name}} on {{order.event.doors_at.date}} is cancelled",
    preheader: "Your money goes back to you",
    heading: "{{order.event.name}} is cancelled",
    paras: [
      "We're sorry — {{order.event.name}} on {{order.event.doors_at.date}} is cancelled.",
      "You paid {{order.online_in}} online. It goes back to the card or PayPal account you paid with.",
    ],
    button: "See my order",
    foot: HAVE,
  },
  "cancelled-holder": {
    name: "Your show is cancelled (a friend's ticket)",
    subject: "{{ticket.event.name}} on {{ticket.event.doors_at.date}} is cancelled",
    preheader: "Your ticket won't be needed",
    heading: "{{ticket.event.name}} is cancelled",
    paras: ["We're sorry — {{ticket.event.name}} on {{ticket.event.doors_at.date}} is cancelled.", HOLDER],
    foot: "You hold a ticket for this show.",
  },
  tonight: {
    name: "See you tonight",
    subject: "Tonight: {{order.event.name}}, doors {{order.event.doors_at.time}}",
    preheader: "Doors {{order.event.doors_at.time}} · {{order.room.name}}",
    heading: "See you tonight",
    paras: ["Doors {{order.event.doors_at.time}} · curfew {{order.event.curfew_at.time}} · {{order.room.name}}. Anything owed is paid at the door, by card or cash."],
    button: "Show my tickets",
    foot: HAVE,
  },
  tomorrow: {
    name: "See you tomorrow",
    subject: "Tomorrow: {{order.event.name}}, doors {{order.event.doors_at.time}}",
    preheader: "Doors {{order.event.doors_at.time}} · {{order.room.name}}",
    heading: "See you tomorrow",
    paras: ["Doors {{order.event.doors_at.time}} · {{order.room.name}}. Anything owed is paid at the door, by card or cash."],
    button: "Show my tickets",
    foot: HAVE,
  },
  // Before the show, to a friend holding a ticket: one template for the reminder at noon on the day and the one the
  // evening before ("tomorrow-holder" is sent with it), so the date is written out.
  "tonight-holder": {
    name: "Before the show (a friend's ticket)",
    subject: "{{ticket.event.name}}: doors {{ticket.event.doors_at.date}}, {{ticket.event.doors_at.time}}",
    preheader: "Doors {{ticket.event.doors_at.date}}, {{ticket.event.doors_at.time}}",
    heading: "See you at the show",
    paras: ["Doors {{ticket.event.doors_at.date}}, {{ticket.event.doors_at.time}}. Show your ticket's code at the door.", HOLDER],
    button: "See my ticket",
    foot: "You hold a ticket for this show.",
  },
  "refund-recorded": {
    name: "Refund recorded",
    subject: "Your refund for {{order.event.name}} · {{order.number}}",
    preheader: "{{refund.amount}} back to you",
    heading: "Refund recorded",
    paras: ["We've recorded {{refund.amount}} back to you for order {{order.number}}. It reaches you {{practice.refund_payback_text}}."],
    button: "See my order",
    foot: "Order {{order.number}} · {{order.event.name}}.",
  },
  "refund-sent": {
    name: "Refund sent",
    subject: "Your refund for {{order.event.name}} · {{order.number}}",
    preheader: "{{refund.amount}} back to you",
    heading: "Refund sent",
    paras: ["We've sent {{refund.amount}} back to the card or PayPal account you paid with, for order {{order.number}}. It can take a few days to show."],
    button: "See my order",
    foot: "Order {{order.number}} · {{order.event.name}}.",
  },
  "tickets-cancelled": {
    name: "Tickets cancelled",
    subject: "Tickets on your {{order.event.name}} order are cancelled · {{order.number}}",
    preheader: "Order {{order.number}}",
    heading: "Ticket cancelled",
    paras: ["Tickets on order {{order.number}} are cancelled. Its page shows what is left, and any money to come back."],
    button: "See my order",
    foot: "Order {{order.number}} · {{order.event.name}}.",
  },
  "refund-declined": {
    name: "Refund request declined",
    subject: "Your refund request for {{ticket.event.name}}",
    preheader: "Your ticket still works",
    heading: "We can't refund this ticket",
    paras: ["We looked at your request and can't refund this ticket. It still works — see you at the show. Questions? Write to {{practice.contact_email}}."],
    button: "See my order",
    foot: "You have a ticket for this show.",
  },
  broadcast: {
    name: "A message about your show",
    // The box office's own words, as written on the message.
    subject: "{{broadcast.subject}}",
    preheader: "About your tickets for {{order.event.name}}",
    heading: "About {{order.event.name}}",
    paras: ["{{broadcast.body}}"],
    button: "See my order",
    foot: HAVE,
  },
  "broadcast-holder": {
    name: "A message about your show (a friend's ticket)",
    // The box office's own words, as written on the message.
    subject: "{{broadcast.subject}}",
    preheader: "About your ticket for {{ticket.event.name}}",
    heading: "About {{ticket.event.name}}",
    paras: ["{{broadcast.body}}", HOLDER],
    button: "See my ticket",
    foot: "You hold a ticket for this show.",
  },
  "review-request": {
    name: "Review request",
    subject: "How was {{order.event.name}}?",
    preheader: "Tap a star and tell us how it was.",
    heading: "How was {{order.event.name}}?",
    paras: [
      "You came to {{order.event.name}} with order {{order.number}}. Tell others who come to our shows how it was: it takes a minute."
    ],
    foot: "You're getting this because a ticket of your order was scanned at our door. We ask once, with one reminder."
  },
  "review-reminder": {
    name: "Review reminder",
    subject: "One last question about {{order.event.name}}",
    preheader: "Just this once more, then we won't ask about this order again.",
    heading: "How was {{order.event.name}}?",
    paras: [
      "Just this once more, then we won't ask about order {{order.number}} again."
    ],
    foot: "You're getting this because a ticket of your order was scanned at our door. We ask once, with one reminder."
  }
};

/** A block of an email; `showWhen` sends it only while that value is there (else its `otherwise` words, where given). */
type Block = { block: string; id: string; data: Record<string, unknown>; showWhen?: { var: string }; otherwise?: string };

/** An order's live tickets, each with its holder, type, code and QR, and what is owed on it. */
const TICKET_ROWS: Block = {
  block: "email.rows",
  id: "tickets",
  data: {
    from: { link: "order", table: "tickets", via: "order_id", orderBy: "position", where: { column: "status", in: ["valid", "offered", "refund_asked"] }, limit: 12 },
    row: { title: "{{row.holder_name}}", meta: "{{row.name}} · {{row.code.grouped}}", image: "{{row.code.qr}}" },
  },
};

/**
 * The emails that confirm a priced order (to pay at the door, paid at the box office or online, or waiting for its
 * transfer):
 * each carries, below the order, the "no right of withdrawal" line of an event on a set date, or, for a course or
 * training, the withdrawal information and the model form; and the buyer's ask to start early, where they made it.
 * A block shows only while the order's own column says it applies (`onlyWith`), so a free order carries neither.
 */
const CONFIRMS_ORDER: ReadonlySet<Kind> = new Set(["tickets", "tickets-paid", "tickets-online", "transfer-waiting"]);
/**
 * The venue as the withdrawal information and the form name it: its name, address and e-mail, as Adminium keeps the
 * business for this install (Studio's, else the venue's own settings, never another install's).
 */
const TRADER = "{{appName}}, {{legal.business.address|}}, {{legal.business.email|}}";

/** Where a confirmation reads the legal texts its order was placed under: that version's, never one published since. */
const ORDER_TEXTS = versionSource("order.legal");

/** The version of the venue's legal texts that applies, and when the buyer accepted them: each said only while the order holds it. */
const VERSION_LINE: Record<Tag, [version: string, accepted: string]> = {
  "en-US": ["The legal texts that apply are version {{order.legal.version}}.", "You accepted them on {{order.legal.accepted_at}}."],
  "de-DE": ["Es gilt Version {{order.legal.version}} unserer Rechtstexte.", "Sie haben sie am {{order.legal.accepted_at}} angenommen."],
  "fr-FR": ["La version {{order.legal.version}} de nos textes juridiques s'applique.", "Vous les avez acceptés le {{order.legal.accepted_at}}."],
  "da-DK": ["Version {{order.legal.version}} af vores juridiske tekster gælder.", "Du accepterede dem den {{order.legal.accepted_at}}."],
  "cs-CZ": ["Platí verze {{order.legal.version}} našich právních textů.", "Přijali jste je dne {{order.legal.accepted_at}}."],
  "ar-EG": ["يسري الإصدار {{order.legal.version}} من نصوصنا القانونية.", "قبلتها في {{order.legal.accepted_at}}."],
  "zh-CN": ["适用我们法律文本的第 {{order.legal.version}} 版。", "您于 {{order.legal.accepted_at}} 接受了这些文本。"],
  "zh-TW": ["適用我們法律文本的第 {{order.legal.version}} 版。", "您於 {{order.legal.accepted_at}} 接受了這些文本。"],
};

/**
 * The legal blocks every edited copy of an order's confirmation must keep (`mustCarry`): Adminium adds the app's own
 * back to a copy that dropped one. The "keep this e-mail" line, the terms the order was placed under, the
 * no-withdrawal line or the withdrawal information and the form, the buyer's early-start request, the version and
 * its acceptance.
 */
export function mustCarry(tag: Tag): string[] {
  return legalBlocks(tag).map((b) => b.id);
}
/** "Your request of …:" before the early-start ask the buyer ticked, quoted. */
const EARLY_RECORD: Record<Tag, string> = {
  "en-US": "Your request of {{order.early_start_at.date}}, {{order.early_start_at.time}}:",
  "de-DE": "Ihr Verlangen vom {{order.early_start_at.date}}, {{order.early_start_at.time}}:",
  "fr-FR": "Votre demande du {{order.early_start_at.date}}, {{order.early_start_at.time}} :",
  "da-DK": "Din anmodning af {{order.early_start_at.date}}, {{order.early_start_at.time}}:",
  "cs-CZ": "Vaše žádost ze dne {{order.early_start_at.date}}, {{order.early_start_at.time}}:",
  "ar-EG": "طلبك بتاريخ {{order.early_start_at.date}}، {{order.early_start_at.time}}:",
  "zh-CN": "您于{{order.early_start_at.date}} {{order.early_start_at.time}}提出的要求：",
  "zh-TW": "您於{{order.early_start_at.date}} {{order.early_start_at.time}}提出的要求：",
};

const only = (block: Block, onlyWith: string): Block => ({ ...block, data: { ...block.data, onlyWith } });
const text = (id: string, ...paras: string[]): Block => ({ block: "email.text", id, data: { paras } });
const heading = (id: string, words: string): Block => ({ block: "email.heading", id, data: { text: words, level: 2 } });

/** Under a confirmation's heading: keep this e-mail, it holds what was agreed and the terms (and how to withdraw, for a course). */
function keepIt(tag: Tag): Block[] {
  const w = LEGAL_EMAIL_WORDS[tag];
  return [only(text("keep-it", w.keepIt), "order.withdrawal_right"), only(text("keep-it-no-withdrawal", w.keepItNoWithdrawal), "order.no_withdrawal")];
}

function legalBlocks(tag: Tag): Block[] {
  const info = withTrader(WITHDRAWAL_INFO[tag], TRADER);
  const form = MODEL_FORM[tag];
  const right = "order.withdrawal_right";
  const w = LEGAL_EMAIL_WORDS[tag];
  const [version, accepted] = VERSION_LINE[tag];
  return [
    ...keepIt(tag),
    // The venue's terms as published in the version the order was placed under (left out while there are none).
    only({ block: "email.heading", id: "terms-title", data: { text: w.termsTitle, level: 2 } }, ORDER_TEXTS.terms),
    only(text("terms", `{{${ORDER_TEXTS.terms}}}`), ORDER_TEXTS.terms),
    only(text("no-withdrawal", NO_WITHDRAWAL[tag]), "order.no_withdrawal"),
    only(heading("withdraw-title", info.title), right),
    ...(info.translation === null ? [] : [only(text("withdraw-translation", info.translation), right)]),
    ...info.sections.map((section, i) => only(text(`withdraw-${String(i + 1)}`, section.heading, ...section.paras), right)),
    only(heading("form-title", form.title), right),
    only(text("form", form.translation === null ? form.intro : `${form.translation} ${form.intro}`, form.to.replace("{to}", TRADER), ...form.lines, form.note), right),
    only(text("early-start", EARLY_RECORD[tag], `“${EARLY_START[tag]}”`), "order.early_start_record"),
    { ...text("legal-version", version), showWhen: { var: ORDER_TEXTS.version! } },
    { ...text("legal-accepted", accepted), showWhen: { var: "order.legal.accepted_at" } },
  ];
}

/** The emails that carry the order's tickets. */
const WITH_TICKETS: ReadonlySet<Kind> = new Set(["tickets", "tickets-paid", "tickets-online", "payment-received", "tonight", "tomorrow"]);
/** The emails that carry the receipt, when an add-on draws one: without it they go as they are, minus the line saying so. */
const WITH_RECEIPT: ReadonlySet<Kind> = new Set(["payment-received"]);
/** The receipt each of those carries. */
const RECEIPT = { kind: "receipt", link: "order", optional: true };
/** The emails that carry the venue's bank details. */
const WITH_BANK: ReadonlySet<Kind> = new Set(["transfer-waiting", "transfer-reminder"]);
/** Where each email's button leads. */
const BUTTON_URL: Partial<Record<Kind, string>> = {
  "transfer-confirm": "{{booking_url}}confirm#{{order.confirm_token}}",
  "transfer-confirm-offer": "{{booking_url}}confirm#{{order.confirm_token}}",
  "friend-offer": "{{booking_url}}t#{{ticket.link_token}}",
  "friend-ready": "{{booking_url}}t#{{ticket.link_token}}",
  "holder-set": "{{booking_url}}t#{{ticket.link_token}}",
  "moved-holder": "{{booking_url}}t#{{ticket.link_token}}",
  "broadcast-holder": "{{booking_url}}t#{{ticket.link_token}}",
  "tonight-holder": "{{booking_url}}t#{{ticket.link_token}}",
  "tomorrow-holder": "{{booking_url}}t#{{ticket.link_token}}",
  "friend-returned": "{{manage_url}}#{{ticket.order.link_token}}",
  "refund-declined": "{{manage_url}}#{{ticket.order.link_token}}",
  "transfer-released": "{{booking_url}}",
  "on-sale": "{{booking_url}}",
  "on-sale-presale": "{{booking_url}}",
};

/** The review e-mails, from their kinds. */
const REVIEW_MAILS: ReadonlySet<Kind> = new Set(["review-request", "review-reminder"]);

/**
 * "How was the show?": the stars, each opening the review page with it chosen (nothing is saved until the buyer sends
 * it: mail scanners follow links), the button, the line that good and bad reviews are published alike (only while the
 * site shows reviews), and the way to say no: Adminium's stop link where it could make one, else the venue's address.
 * The footer names the venue's postal address and why the e-mail came.
 */
function reviewLayout(kind: TemplateKind, all: EmailWords) {
  const w = all[kind];
  const r = all.review;
  const blocks: Block[] = [
    { block: "email.heading", id: "heading", data: { text: w.heading } },
    { block: "email.text", id: "body", data: { paras: w.paras } },
    { block: "email.social", id: "stars", data: { links: [1, 2, 3, 4, 5].map((n) => ({ label: `${"★".repeat(n)} ${String(n)}/5`, url: `{{reviewLink}}&star=${String(n)}` })) } },
    { block: "email.text", id: "hint", data: { paras: [r.starsHint] } },
    { block: "email.button", id: "write", data: { label: r.button, url: "{{reviewLink}}" } },
    only({ block: "email.text", id: "alike", data: { paras: [r.alike] } }, "practice.reviews_shown"),
    { block: "email.social", id: "stop", showWhen: { var: "stopLink" }, data: { links: [{ label: r.stop, url: "{{stopLink}}" }] } },
    { block: "email.text", id: "stop-note", showWhen: { var: "stopLink" }, otherwise: r.noStop, data: { paras: [r.stopNote] } },
  ];
  return { subject: w.subject, preheader: w.preheader, blocks, footer: `${w.foot} ${all.address}` };
}

function layout(kind: TemplateKind, all: EmailWords, tag: Tag) {
  if (REVIEW_MAILS.has(kind)) return reviewLayout(kind, all);
  const w = all[kind];
  const blocks: Block[] = [{ block: "email.heading", id: "heading", data: { text: w.heading } }];
  // Under a confirmation's heading: keep this e-mail, it confirms the contract.
  if (CONFIRMS_ORDER.has(kind)) blocks.push(...keepIt(tag));
  blocks.push({ block: "email.text", id: "body", data: { paras: w.paras } });
  if (WITH_TICKETS.has(kind)) blocks.push(TICKET_ROWS);
  if (WITH_RECEIPT.has(kind)) blocks.push({ block: "email.text", id: "receipt", data: { paras: [all.receiptAttached], withAttachment: true } });
  // Below the order: the terms it was placed under, the law's lines and the version (the "keep it" line is under the heading).
  if (CONFIRMS_ORDER.has(kind)) blocks.push(...legalBlocks(tag).filter((b) => !b.id.startsWith("keep-it")));
  if (WITH_BANK.has(kind)) {
    blocks.push({
      block: "email.stats",
      id: "bank",
      data: {
        items: [
          { label: all.bankName, value: "{{practice.bank_account_name}}" },
          { label: all.bankBank, value: "{{practice.bank_name}}" },
          { label: all.bankNumber, value: "{{practice.bank_account_number}}" },
          { label: all.bankRouting, value: "{{practice.bank_routing}}" },
          { label: all.bankReference, value: "{{order.number}}" },
        ],
      },
    });
  }
  if (w.button !== undefined) {
    blocks.push({ block: "email.button", id: "open", data: { label: w.button, url: BUTTON_URL[kind] ?? "{{manage_url}}#{{order.link_token}}" } });
  }
  return { subject: w.subject, preheader: w.preheader, blocks, footer: `${w.foot} ${all.address}` };
}

/** Every language's words: English here, the other seven (drafts until reviewed) in `email-words.ts`. */
export function emailWords(): Record<Tag, EmailWords> {
  return {
    "en-US": EMAIL_EN,
    "de-DE": EMAIL_DE,
    "fr-FR": EMAIL_FR,
    "da-DK": EMAIL_DA,
    "cs-CZ": EMAIL_CS,
    "ar-EG": EMAIL_AR,
    "zh-CN": EMAIL_ZH_CN,
    "zh-TW": EMAIL_ZH_TW,
  };
}

/** The links Adminium makes for a mail as it sends it: `{{reviewLink}}` and `{{stopLink}}`. */
const ENGINE_LINKS: ReadonlySet<string> = new Set(["reviewLink", "stopLink"]);

/** The variables each template reads, for the template editor's list. */
function varsOf(kind: TemplateKind): string[] {
  const text = JSON.stringify(layout(kind, EMAIL_EN, "en-US"));
  const found = new Set<string>();
  for (const [, name] of text.matchAll(/\{\{([A-Za-z_.]+)\}\}/g)) found.add(name!);
  // The review link and the stop link are Adminium's own, made as it sends: never a variable to list.
  return [...found].filter((name) => /^[a-z_]+(\.[a-z_]+)*$/.test(name) && !name.startsWith("row.") && !ENGINE_LINKS.has(name)).sort();
}

/**
 * The venue behind an e-mail about no order (a cancellation's receipt), as Adminium keeps it for this install
 * (Studio's business, else the venue's own settings, never another install's): its name is `appName`.
 */
export const BUSINESS: IdentityVars = { name: "{{appName}}", address: "{{legal.business.address|}}", email: "{{legal.business.email|}}" };

/**
 * "Cancel a contract": the receipt, the legal kit's template (what was sent, as typed, and when it came in; no link at
 * all), naming the venue as Adminium keeps it, with each language's footer.
 */
function receipt(): unknown {
  const words = emailWords();
  return receiptTemplate({
    key: `events-${RECEIPT_KIND}`,
    identity: BUSINESS,
    footer: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, w.address])),
  });
}

/** The manifest's `emailTemplates`: one per kind, in every language the words are in, and the cancellation's receipt. */
export function emailTemplates(kinds: readonly Kind[]): unknown[] {
  return [...orderTemplates(kinds), receipt()];
}

function orderTemplates(kinds: readonly Kind[]): unknown[] {
  const words = emailWords();
  return kinds.filter((kind): kind is TemplateKind => SHARED_TEMPLATE[kind] === undefined).map((kind) => ({
    key: `events-${kind}`,
    name: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, w[kind].name])),
    vars: varsOf(kind),
    ...(WITH_RECEIPT.has(kind) ? { attach: RECEIPT } : {}),
    ...(CONFIRMS_ORDER.has(kind) ? { mustCarry: mustCarry("en-US") } : {}),
    locales: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, layout(kind, w, tag as Tag)])),
  }));
}
