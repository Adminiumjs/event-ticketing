/**
 * The band across the top of a Skin preview tab (`../app/skinPreview.ts`): what it is, "Make it live", and back to the
 * box office. Drawn only while the tab is a preview the box office's Skin pane opened; never on the live site, never
 * in a slot.
 */
import { askMakeLive, closePreview, usePreview } from "../app/skinPreview.ts";
import { tr } from "../i18n/tr.ts";
import { Icon } from "./dom.tsx";

export function PreviewBand() {
  const preview = usePreview();
  if (preview === null) return null;
  const line =
    preview.state === "live"
      ? tr("It is live. Buyers see it now.")
      : preview.state === "failed"
        ? tr("It could not be made live. Try again from the box office.")
        : tr("Your unsaved skin, in this tab only. Buyers still see the live one.");
  return (
    <div className="wv-preview" role="region" aria-label={tr("Preview: not live")}>
      <div className="wv-preview-in">
        <span className="wv-preview-badge">
          <Icon name="info" className="wv-preview-icon" />
          {tr("Preview: not live")}
        </span>
        <span className="wv-preview-line" role="status">
          {line}
        </span>
        <span className="wv-preview-acts">
          {preview.state === "live" ? null : (
            <button type="button" className="wv-preview-btn" data-primary="" disabled={preview.state === "saving"} onClick={askMakeLive}>
              {preview.state === "saving" ? tr("Making it live…") : tr("Make it live")}
            </button>
          )}
          <button type="button" className="wv-preview-btn" onClick={closePreview}>
            {tr("Close preview")}
          </button>
        </span>
      </div>
    </div>
  );
}
