/**
 * What the box office hands its Reviews pane (`../view/ReviewsPane.tsx`): the venue's settings row as Adminium
 * answered it, whether this person moderates (a box office manager, as for the Skin pane), how the reviews are read
 * and changed through Forms & surveys, why each waits (Adminium's filter), Delete for Adminium's own Super Admin and
 * Admin, and how the venue's review settings are saved. Staff only.
 */
import type { ReviewChange } from "../data/ports.ts";
import { ApiError, type Id, type Row } from "../data/wire.ts";
import { locale } from "../i18n/tr.ts";
import type { RvHold } from "../reviews-module/index.ts";
import { tr } from "../i18n/tr.ts";
import type { ReviewsPaneProps } from "../view/ReviewsPane.tsx";
import type { Box } from "./box.ts";

const none = (): Promise<Row[] | null> => Promise.resolve(null);

export function reviewsPaneVals(box: Box): ReviewsPaneProps {
  const port = box.app.ports.boxOffice;
  const w = box.world();
  const reviews = port?.reviews === undefined ? none : () => port.reviews!();
  return {
    settings: w === null ? null : w.settingsRow,
    mayEdit: box.mayStyle(),
    reviews,
    setReview: async (id: Id, values: ReviewChange) => {
      if (port?.setReview === undefined) return false;
      try {
        await port.setReview(id, values);
        return true;
      } catch {
        box.app.toast(tr("That didn't save. Try again."), "circle-alert");
        return false;
      }
    },
    save: async (values) => {
      if (w === null || w.settingsRow.id === 0) return false;
      return box.write(() => box.app.ports.boxOffice!.update("settings", w.settingsRow.id, values), tr("Saved."), "check", { tables: ["settings"] });
    },
    holds: async (ids) => (port?.reviewHolds === undefined ? new Map<string, RvHold>() : port.reviewHolds(ids)),
    ...(port?.deleteReview === undefined || !box.mayDeleteReviews()
      ? {}
      : {
          deleteReview: async (id: Id, reason) => {
            try {
              await port.deleteReview!(id, reason);
              return "done" as const;
            } catch (error) {
              return error instanceof ApiError && error.status === 403 ? ("refused" as const) : ("failed" as const);
            }
          },
        }),
    locale: locale(),
    toast: (msg) => box.app.toast(msg, "check"),
  };
}
