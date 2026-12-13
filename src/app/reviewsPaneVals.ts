/**
 * What the box office hands its Reviews pane (`../view/ReviewsPane.tsx`): the venue's settings row as Adminium
 * answered it, whether this person moderates (a box office manager, as for the Skin pane), how the reviews are read
 * and changed through Forms & surveys, and how the venue's three review settings are saved. Staff only.
 */
import type { ReviewChange } from "../data/ports.ts";
import type { Id, Row } from "../data/wire.ts";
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
    toast: (msg) => box.app.toast(msg, "check"),
  };
}
