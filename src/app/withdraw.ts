/**
 * "Cancel a contract" (section 356a BGB; product research, not legal advice): a buyer of a course or training keeps
 * the 14-day right of withdrawal, and uses it here without signing in. Two steps, as the law asks: the declaration
 * typed (name, order number, the whole order or some tickets, an address for the receipt), then shown back with the
 * locked "Confirm the cancellation" press. Adminium keeps it as typed and answers alike whether an order of that
 * number exists or not, with a receipt to the address typed; the box office checks it against the order.
 *
 * The browser's check is the legal kit's (`checkWithdrawal`: the order number at most 8 digits, "which tickets" at most
 * 6, no address in either); Adminium holds the stored row to the same rules and its answer wins.
 */
import { checkWithdrawal, type FieldProblem, type WithdrawField } from "@adminiumjs/legal-kit";

import { isApiError, type WithdrawalReply } from "../data/wire.ts";
import { tr } from "../i18n/tr.ts";
import { focusLater } from "./focus.ts";
import type { WaveApp } from "./wave.ts";

/** What the form holds. */
export interface WdValues {
  name: string;
  order_ref: string;
  scope: "all" | "some";
  which: string;
  email: string;
}

export interface Wd {
  step: "form" | "check" | "done";
  values: WdValues;
  /** Each field's problem, in the reader's words; `send` for a refusal of the whole. */
  errs: Partial<Record<WithdrawField | "send", string>>;
  busy: boolean;
  /** Adminium's answer: the reference and when it came in. */
  done: WithdrawalReply | null;
  /** The retry key: a press sent again lands on the same declaration. */
  key: string;
}

const newKey = (): string => {
  try {
    return crypto.randomUUID();
  } catch {
    return `wd-${String(Date.now())}-${String(Math.random()).slice(2, 10)}`;
  }
};

export const blankWd = (): Wd => ({ step: "form", values: { name: "", order_ref: "", scope: "all", which: "", email: "" }, errs: {}, busy: false, done: null, key: newKey() });

/** A field's problem, in the reader's words. */
export function problemWords(field: WithdrawField, problem: FieldProblem): string {
  switch (problem) {
    case "missing":
      return field === "name" ? tr("Add your name") : field === "order_ref" ? tr("Add the order number from your e-mail") : field === "which" ? tr("Say which tickets you cancel") : tr("Add the address for your receipt");
    case "too-long":
      return tr("That's longer than this field takes");
    case "digits":
      return field === "order_ref" ? tr("An order number has at most 8 digits") : field === "which" ? tr("Name the tickets in words: at most 6 digits") : tr("A name has no digits");
    case "plain":
      return tr("Use letters, digits and ordinary punctuation only: no web or e-mail address");
    case "email":
      return tr("Check the email address — it needs an @ and a domain, like name@example.com");
  }
}

/** The fields in the form's order, for the focus after an error. */
const ORDER: WithdrawField[] = ["name", "order_ref", "which", "email"];

export class Withdraw {
  private readonly app: WaveApp;

  constructor(app: WaveApp) {
    this.app = app;
  }

  private get s(): Wd {
    return this.app.state.wd;
  }
  private set(p: Partial<Wd>): void {
    this.app.setState({ wd: { ...this.s, ...p } });
  }

  /** The page, at its first step (a declaration sent stays answered until the page is opened afresh). */
  open(): void {
    this.app.go("cancel", { wd: blankWd() });
  }

  setValue(field: keyof WdValues, value: string): void {
    const values = { ...this.s.values, [field]: value } as WdValues;
    const errs = { ...this.s.errs };
    delete errs[field as WithdrawField];
    delete errs.send;
    this.set({ values, errs });
  }

  /** Step one done: every field held to the kit's rules, then shown back. */
  next(e?: { preventDefault: () => void }): void {
    e?.preventDefault();
    const v = this.s.values;
    const found = checkWithdrawal({ name: v.name, order_ref: v.order_ref, scope: v.scope, which: v.scope === "some" ? v.which : null, email: v.email });
    const errs: Wd["errs"] = {};
    for (const field of ORDER) {
      const problem = found[field];
      if (problem !== undefined) errs[field] = problemWords(field, problem);
    }
    if (Object.keys(errs).length > 0) {
      this.set({ errs });
      const first = ORDER.find((f) => errs[f] !== undefined)!;
      focusLater(`wd-${first}`, 40);
      return;
    }
    this.set({ step: "check", errs: {} });
    focusLater("wd-check", 40);
  }

  /** Back to the form, everything typed kept. */
  change(): void {
    this.set({ step: "form", errs: {} });
    focusLater("wd-name", 40);
  }

  /** "Confirm the cancellation": the declaration sent, as typed. */
  async send(): Promise<void> {
    const port = this.app.ports.audience;
    if (this.s.busy || this.s.step !== "check" || port?.withdraw === undefined) return;
    const v = this.s.values;
    this.set({ busy: true, errs: {} });
    try {
      const done = await port.withdraw(
        { name: v.name.trim(), order_ref: v.order_ref.trim(), scope: v.scope, which: v.scope === "some" ? v.which.trim() : null, email: v.email.trim().toLowerCase(), language: this.app.state.lang },
        this.s.key,
      );
      this.set({ busy: false, step: "done", done });
      focusLater("wd-done", 60);
    } catch (error) {
      const code = isApiError(error) ? error.code : null;
      const column = isApiError(error) ? error.params["column"] : undefined;
      // A field Adminium refused (its rules are the kit's, and more): said on that field, back on the form.
      if (code === "PUBLIC_WRITE_REFUSED" && typeof column === "string" && (ORDER as string[]).includes(column)) {
        this.set({ busy: false, step: "form", errs: { [column]: problemWords(column as WithdrawField, column === "email" ? "email" : "plain") } });
        focusLater(`wd-${column}`, 40);
        return;
      }
      const words =
        code === "PUBLIC_LIMIT_REACHED" || code === "PUBLIC_RATE_LIMITED" || code === "RATE_LIMITED"
          ? tr("That's as many cancellations as we take from one place or address for now. Try again later, or write to {email}.", { email: this.app.world()?.settings.contactEmail ?? "" })
          : tr("We couldn't send that just now. Try again.");
      this.set({ busy: false, errs: { send: words } });
      focusLater("wd-send-err", 40);
    }
  }
}
