/**
 * The add-ons this app works better with. It needs none: a show sells, its
 * money is kept straight and its door runs without any.
 *
 * Invoices & Receipts draws the receipt an order paid in full may be sent and
 * opened: it is offered ticked, and the receipt is the feature `receipts`.
 * Without it there is no receipt, and everything else is the same.
 *
 * Forms & surveys keeps the reviews buyers send after a show they came to
 * (`reviews`): offered ticked, and the review e-mails go only while it is
 * there.
 *
 * The range names the add-ons' release that first prints each ticket's holder
 * under its line.
 */
import { l } from "./labels.ts";

export const ADD_ONS_RANGE = ">=1.0.6";

/** Forms & surveys keeps the buyers' reviews, from the release that hides one its author asked to take down. */
export const FORMS_RANGE = "^1.0.34";

export const ADD_ONS = {
  suggests: [
    {
      key: "invoices",
      range: ADD_ONS_RANGE,
      checked: true,
      reason: l("Send a receipt with an order paid in full, and let the buyer open it from their order."),
    },
    {
      key: "forms",
      range: FORMS_RANGE,
      checked: true,
      reason: l("Ask buyers for a review after a show they came to, and show the reviews on the site."),
    },
  ],
  features: [
    { id: "receipts", label: l("Receipts"), requires: ["invoices"] },
    // The review e-mails and the reviews on the site, while Forms & surveys keeps them.
    { id: "reviews", label: l("Reviews"), requires: ["forms"] },
  ],
};
