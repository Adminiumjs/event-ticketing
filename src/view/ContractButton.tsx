/**
 * The contract button: every press that makes an order with a duty to pay —
 * checkout's press for a priced order (paid online now, at the door or by
 * transfer, and the press again after a price, a code or the last tickets
 * moved) and the confirm page's press that makes a bank-transfer order — says
 * so in the law's words, the legal kit's own (`orderAndPay()`, its
 * `buttonWords("order", …)`: "Order and pay" / "Zahlungspflichtig
 * bestellen"), in the page's language,
 * and never carries the amount: the total stands in mono directly above it.
 * A free order makes no duty to pay: its press keeps the app's own words and
 * button.
 *
 * It is the skin kit's own locked button (`ContractButton`, class
 * `kit-contract`, mark `data-kit-contract`): drawn in the venue's own text
 * face and words, which no skin, no slot and no translation file reaches, in
 * the accent worn (`--app-contract-*`, `../app/tokens.css`: a skin's colour
 * too, never its face or shape). It is never natively disabled: while a press runs
 * it keeps focus, says so (`aria-busy`, `aria-disabled`) and swallows another
 * press; while a payment is being checked or confirmed it is `unavailable`
 * (`aria-disabled`), the same without the busy. Its layout and
 * states are the venue's classes (`audience.css`): `full` under checkout's
 * total, `start` on the confirm page.
 */
import { ContractButton as KitContractButton } from "@adminiumjs/skin-kit/react";
import type { ReactNode } from "react";

import { orderAndPay } from "../legal/texts.ts";

export function ContractButton(props: { onClick?: () => void; type?: "submit" | "button"; busy?: boolean; unavailable?: boolean; size: "full" | "start"; icon?: ReactNode }) {
  return (
    <KitContractButton
      type={props.type ?? "button"}
      {...(props.onClick === undefined ? {} : { onClick: props.onClick })}
      busy={props.busy === true}
      unavailable={props.unavailable === true}
      className={`wv-contract wv-contract--${props.size}`}
      {...(props.icon === undefined ? {} : { icon: props.icon })}
    >
      {orderAndPay()}
    </KitContractButton>
  );
}
