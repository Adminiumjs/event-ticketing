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
import { MODEL_FORM, NO_WITHDRAWAL, traderLine, WITHDRAWAL_INFO, withTrader } from "../../legal/texts.ts";
import type { V } from "./base.ts";
import type { World } from "../world.ts";

/** Whether an order (or, before there is one, its show) keeps the 14-day right: a course or training. */
export function keepsRight(order: Record<string, unknown> | null | undefined, showTraining: boolean): boolean {
  const v = order?.["training"];
  if (v === undefined || v === null) return showTraining;
  return v === true || v === 1 || v === "1";
}

export function legalVals(w: World, training: boolean, priced: boolean): V {
  const loc = locale();
  const trader = traderLine(w.settings.venueName, w.settings.address, w.settings.contactEmail);
  const info = withTrader(WITHDRAWAL_INFO[loc], trader);
  const form = MODEL_FORM[loc];
  return {
    on: priced,
    noWdOn: priced && !training,
    noWdTxt: NO_WITHDRAWAL[loc],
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
