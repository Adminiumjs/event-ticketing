/**
 * The demo venue's legal texts, kept the way Adminium keeps a venue's (0.3.86+): numbered versions, the newest shown,
 * the one it replaced still taken for two hours after a publish, anything older refused with the newest number. The
 * texts are samples in English and say so: a venue writes its own in Adminium's Studio.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import { ApiError, type LegalTexts, type WithdrawalReply } from "../data/wire.ts";

/** How long the version a publish replaced is still taken from a page that showed it (Adminium's two hours). */
export const GRACE_MS = 2 * 3_600_000;

const SAMPLE = "This is a sample text for the demo: a venue writes its own in Adminium, under Studio › Legal texts.";

/** Waveform's sample texts, the first version. */
const V1: LegalTexts["texts"] = {
  legal_notice: `${SAMPLE}\n\n## Who runs the venue\n\nThe venue named at the foot of every page, at the address there. Write to us at the e-mail address there too.`,
  terms: `${SAMPLE}\n\n## Tickets\n\nA ticket is for the show, date and room it names. Doors and curfew are on the ticket.\n\n## Paying\n\n- Online, at the door or by bank transfer, as the show allows.\n- An unpaid transfer goes back on sale after the grace hours.\n\n## Refunds\n\nIf a show is cancelled, the money goes back. Ask for a refund from your order's own page while its window is open.`,
  privacy: `${SAMPLE}\n\n## What we keep\n\nYour name, your e-mail address and your orders, to sell you tickets and let you in.\n\n## Reviews\n\nAfter a show you came to we may e-mail you to ask for a review, with one reminder (our legitimate interest). You can say no at checkout, with the link in that e-mail, or by writing to us. A review you send shows your first name and initial if we publish it.\n\n## Your rights\n\nAsk us for a copy of your details, or to delete them. Signed in, "Delete my details" does it at once.`,
};

export interface DemoVersion {
  number: number;
  publishedAt: number;
  texts: LegalTexts["texts"];
}

export class DemoLegal {
  readonly versions: DemoVersion[];
  /** "Cancel a contract": the declarations taken, numbered from WD-1001. */
  private withdrawals = new Map<string, WithdrawalReply>();
  private next = 1001;

  constructor(now: number) {
    // Published a week before the demo's afternoon.
    this.versions = [{ number: 1, publishedAt: now - 7 * 86_400_000, texts: V1 }];
  }

  /** The newest version as the site reads it, naming the venue as its settings do. */
  read(business: LegalTexts["business"]): LegalTexts {
    const v = this.versions.at(-1)!;
    return { version: v.number, texts: { ...v.texts }, business };
  }

  /**
   * A new version, as Studio's publish makes one: the same texts with the terms' first line dated, `at` (the demo's
   * card publishes it three hours back, past the grace, so a page left open shows the moved line on its next press).
   */
  publish(at: number): void {
    const last = this.versions.at(-1)!;
    this.versions.push({ number: last.number + 1, publishedAt: at, texts: { ...last.texts, terms: `${last.texts.terms ?? ""}\n\n## Changes\n\nThese terms were updated.` } });
  }

  /**
   * The version an order takes for the number a page sent, judged as Adminium judges it: none sent, the newest
   * (assumed); the newest, or the one before it within two hours of the newest's publish; anything else refused,
   * `LEGAL_VERSION_MOVED` with the newest number. Null while nothing is published.
   */
  judge(sent: number | null | undefined, now: number): { version: number; assumed: boolean } | null {
    const newest = this.versions.at(-1);
    if (newest === undefined) return null;
    if (sent === null || sent === undefined) return { version: newest.number, assumed: true };
    if (sent === newest.number) return { version: sent, assumed: false };
    const before = this.versions.at(-2);
    if (before !== undefined && sent === before.number && now - newest.publishedAt < GRACE_MS) return { version: sent, assumed: false };
    throw new ApiError(409, "LEGAL_VERSION_MOVED", { latest: newest.number }, "The legal texts have moved on.");
  }

  /** A declaration taken: the same answer whatever was typed, the retry key landing on the first. */
  withdraw(key: string, now: number): WithdrawalReply {
    const again = this.withdrawals.get(key);
    if (again !== undefined) return again;
    const reply = { number: `WD-${String(this.next)}`, receivedAt: new Date(now).toISOString() };
    this.next += 1;
    this.withdrawals.set(key, reply);
    return reply;
  }
}
