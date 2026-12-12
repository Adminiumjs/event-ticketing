/**
 * The legal lines above a contract button (checkout's "Order and pay" and the
 * transfer's confirm page): a priced ticket for an event on a set date says it
 * carries no right of withdrawal; a course or training the venue marked keeps
 * the 14-day right, and its withdrawal information and model form open from
 * here, with the venue's own name, address and e-mail in them. A free order
 * carries neither. The texts are `../../legal/texts.ts`, the same the e-mails
 * carry, in the reader's language.
 */
import { tr, locale } from "../../i18n/tr.ts";
import { MODEL_FORM, noWithdrawal, orderAndPay, shippedOr, traderLine, WITHDRAWAL_INFO, withTrader } from "../../legal/texts.ts";
import { pageName, written } from "../legal.ts";
import type { V } from "./base.ts";
import type { WaveApp } from "../wave.ts";
import type { World } from "../world.ts";
import { orderSteps } from "./legalPages.ts";

/** Whether an order (or, before there is one, its show) keeps the 14-day right: a course or training. */
export function keepsRight(order: Record<string, unknown> | null | undefined, showTraining: boolean): boolean {
  const v = order?.["training"];
  if (v === undefined || v === null) return showTraining;
  return v === true || v === 1 || v === "1";
}

export function legalVals(w: World, training: boolean, priced: boolean): V {
  const loc = locale();
  const trader = traderLine(w.settings.venueName, w.settings.address, w.settings.contactEmail);
  const info = withTrader(WITHDRAWAL_INFO[shippedOr(loc)], trader);
  const form = MODEL_FORM[shippedOr(loc)];
  return {
    on: priced,
    noWdOn: priced && !training,
    noWdTxt: noWithdrawal(),
    wdOn: priced && training,
    wdLead: tr("A course or training: you can withdraw from this order within 14 days."),
    wdOpen: tr("Withdrawal information and form"),
    wdTitle: info.title,
    wdNoteOn: info.translation !== null,
    wdNote: info.translation ?? "",
    sections: info.sections.map((s, i) => ({ k: i, heading: s.heading, paras: s.paras.map((text, j) => ({ k: j, text })) })),
    formTitle: form.title,
    formLines: [form.translation === null ? form.intro : `${form.translation} ${form.intro}`, form.to.replace("{to}", trader), ...form.lines, form.note].map((text, k) => ({ k, text })),
  };
}

/**
 * What stands just above the total and a contract button (checkout's "Order and pay", the confirm page's): "How your
 * contract is made", folded to its title (owner 2026-12-04); the venue's terms and privacy notice to read, each only
 * once written; and, after Adminium said the texts the page showed have moved on, the line that says so (nothing is
 * ordered yet) with the same pages linked. `from` is where a page opened from here leads back to; `button` the words
 * of the press that was refused.
 */
export function beforeContract(app: WaveApp, w: World, from: "checkout" | "confirm", moved: boolean, button = orderAndPay()): V {
  const read = (["terms", "privacy"] as const).filter((page) => written(w.legal, page)).map((page) => ({ k: page, label: pageName(page), path: `legal/${page}`, go: () => app.openLegal(page, from) }));
  return {
    steps: orderSteps(w),
    readOn: read.length > 0,
    readTxt: tr("Before you order, read:"),
    read,
    movedOn: moved,
    // The press Adminium refused: the hold (a create judges the version the page showed), or "Order and pay".
    movedTxt: tr("Our legal texts changed while you were ordering. Nothing is ordered yet: read them as they are now, then press “{button}” again.", { button }),
  };
}
