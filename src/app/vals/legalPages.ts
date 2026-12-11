/**
 * The values of the venue's legal parts that stand on their own (product research, not legal advice): the band after
 * the footer, a legal page (`legal/<page>`), and "Cancel a contract" (`cancel`). The lines above a contract button
 * are `legal.ts`'s.
 */
import { contractSteps, type Block } from "@adminiumjs/legal-kit";

import { NO_LEGAL } from "../../data/wire.ts";
import { tr } from "../../i18n/tr.ts";
import { MODEL_FORM, traderLine, WITHDRAWAL_INFO, withTrader } from "../../legal/texts.ts";
import { fD, fT } from "../fmt.ts";
import { bandLinks, blocksOf, cancelName, confirmCancelName, isLegalPage, KIND_OF, kitLocale, pageName, stepsFor, siteHref, written, type LegalPage } from "../legal.ts";
import type { WaveApp } from "../wave.ts";
import type { World } from "../world.ts";
import type { V } from "./base.ts";

/** "How your contract is made" from the venue's facts: My tickets as the page a buyer sees their orders on, with accounts. */
export function orderSteps(w: World | null): ReturnType<typeof contractSteps> {
  const accounts = w?.settings.accountsOn === true;
  const href = accounts ? siteHref("my-tickets") : undefined;
  return stepsFor({ page: accounts ? { name: tr("My tickets"), ...(href === undefined ? {} : { href }) } : null });
}

export function legalPageVals(app: WaveApp, w: World | null): V {
  const s = app.state;
  const legal = w?.legal ?? NO_LEGAL;
  const venue = w?.settings.venueName ?? "";
  const cur = s.scr === "legal" ? s.page : s.scr === "cancel" ? "cancel" : null;
  const links = bandLinks(w);
  const out: V = {};

  // ── the band: after the footer, above the phone's tab bar, never in a slot ──
  out["band"] = {
    on: links.length > 0,
    label: tr("Legal"),
    links: links.map((link) => ({
      k: link.to,
      label: link.label,
      path: link.to === "cancel" ? "cancel" : `legal/${link.to}`,
      cur: cur === link.to,
      go: () => (link.to === "cancel" ? app.withdraw.open() : app.openLegal(link.to)),
    })),
    // The public client "Visit counting" asks through (Adminium 0.3.98), and the language it is said in; none in the demo.
    visits: app.ports.audience?.visits ?? null,
    language: s.lang,
  };

  // ── a legal page ──
  const page: LegalPage | null = s.scr === "legal" && isLegalPage(s.page) ? s.page : null;
  const lg: V = { on: page !== null };
  if (page !== null) {
    const kind = KIND_OF[page];
    const text = kind === null ? undefined : legal.texts[kind];
    lg["title"] = pageName(page);
    lg["textOn"] = kind !== null && written(legal, page);
    lg["blocks"] = (kind === null ? [] : blocksOf(text)) satisfies Block[];
    lg["missingOn"] = kind !== null && !written(legal, page);
    lg["missing"] = tr("{venue} has not written this page yet.", { venue: venue === "" ? tr("The venue") : venue });
    // The terms page ends with how the contract is made, open (owner 2026-12-04).
    lg["stepsOn"] = page === "terms";
    lg["steps"] = page === "terms" ? orderSteps(w) : null;
    // The law's withdrawal information for a course, with the venue's own name, address and e-mail, and the model form
    // after it as the app's own block.
    lg["wdOn"] = page === "withdrawal";
    if (page === "withdrawal") {
      const loc = kitLocale();
      const trader = traderLine(legal.business?.name ?? venue, legal.business?.address ?? w?.settings.address ?? null, legal.business?.email ?? w?.settings.contactEmail ?? null);
      const info = withTrader(WITHDRAWAL_INFO[loc], trader);
      const form = MODEL_FORM[loc];
      lg["wdLead"] = tr("A course or training: you can withdraw from this order within 14 days.");
      lg["wdNoteOn"] = info.translation !== null;
      lg["wdNote"] = info.translation ?? "";
      lg["sections"] = info.sections.map((sec, i) => ({ k: i, heading: sec.heading, paras: sec.paras.map((t, j) => ({ k: j, text: t })) }));
      lg["formTitle"] = form.title;
      lg["formLines"] = [form.translation === null ? form.intro : `${form.translation} ${form.intro}`, form.to.replace("{to}", trader), ...form.lines, form.note].map((t, k) => ({ k, text: t }));
    }
    lg["backOn"] = s.legalFrom !== null;
    lg["backTxt"] = tr("Back to checkout");
    lg["back"] = () => app.backFromLegal();
  }
  out["lg"] = lg;

  // ── "Cancel a contract" ──
  const wd = s.wd;
  const cx: V = { on: s.scr === "cancel" };
  if (s.scr === "cancel") {
    const errs = wd.errs;
    const n = (["name", "order_ref", "which", "email"] as const).filter((f) => errs[f] !== undefined).length;
    cx["title"] = cancelName();
    cx["labels"] = {
      name: tr("Your name"),
      orderRef: tr("Order number"),
      scope: tr("What you cancel"),
      all: tr("The whole order"),
      some: tr("Some tickets"),
      which: tr("Which tickets"),
      email: tr("E-mail for the receipt"),
      next: tr("Continue"),
      check: tr("Check what you send"),
      change: tr("Change"),
      home: tr("Back to what's on"),
    };
    cx["intro"] = tr("Bought a course or training here? You can withdraw from it within 14 days. Tell us which order: we send you a receipt by e-mail, and {venue} checks it against the order and answers you.", { venue: venue === "" ? tr("the venue") : venue });
    cx["formOn"] = wd.step === "form";
    cx["checkOn"] = wd.step === "check";
    cx["doneOn"] = wd.step === "done";
    cx["values"] = wd.values;
    cx["set"] = (field: string, value: string) => app.withdraw.setValue(field as never, value);
    cx["someOn"] = wd.values.scope === "some";
    cx["errs"] = errs;
    cx["errSum"] = n > 0;
    cx["errSumTxt"] = tr("One thing needs fixing above.|{n} things need fixing above.", { n });
    cx["next"] = (e?: { preventDefault: () => void }) => app.withdraw.next(e);
    cx["change"] = () => app.withdraw.change();
    cx["send"] = () => void app.withdraw.send();
    cx["busy"] = wd.busy;
    cx["sendErr"] = errs.send ?? null;
    cx["confirmTxt"] = confirmCancelName();
    cx["rows"] = [
      { k: "name", label: tr("Your name"), value: wd.values.name.trim() },
      { k: "order_ref", label: tr("Order number"), value: wd.values.order_ref.trim() },
      { k: "scope", label: tr("What you cancel"), value: wd.values.scope === "all" ? tr("The whole order") : tr("Some tickets") },
      ...(wd.values.scope === "some" ? [{ k: "which", label: tr("Which tickets"), value: wd.values.which.trim() }] : []),
      { k: "email", label: tr("E-mail for the receipt"), value: wd.values.email.trim().toLowerCase() },
    ];
    const at = wd.done?.receivedAt === null || wd.done?.receivedAt === undefined ? null : Date.parse(wd.done.receivedAt);
    cx["doneHead"] = tr("We received your cancellation");
    cx["doneTxt"] =
      wd.done === null
        ? ""
        : tr("Reference {number}, received {date} at {time}. A receipt is on its way to {email}: it repeats what you sent.", {
            number: wd.done.number,
            date: at === null || Number.isNaN(at) ? "" : fD(at),
            time: at === null || Number.isNaN(at) ? "" : fT(at),
            email: wd.values.email.trim().toLowerCase(),
          });
    cx["doneNext"] = tr("{venue} checks it against the order and answers you.", { venue: venue === "" ? tr("The venue") : venue });
    cx["goHome"] = () => app.go("home");
  }
  out["cx"] = cx;
  return out;
}
