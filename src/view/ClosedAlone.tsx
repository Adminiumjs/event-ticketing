/**
 * A customer surface Adminium closed with nothing to serve (its key taken
 * back, or its host's surface gone: the config answered `503
 * SURFACE_CLOSED`): the title and one line, in the visitor's language and
 * theme, and nothing else: no header, footer, band or skin, since there is no
 * venue to read them from.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { dirFor, isLocaleTag } from "../i18n/locales.ts";
import { setLocale, tr } from "../i18n/tr.ts";
import { loadWave } from "../i18n/strings/wave.ts";

import "../app/tokens.css";
import "./audience.css";

function ClosedAlone() {
  return (
    <main className="wv-closed" data-wv-closed="">
      <h1>{tr("This site is closed")}</h1>
      <p>{tr("There's nothing to show here just now. Please try again later.")}</p>
    </main>
  );
}

/** Draw the closed site on the page, in the visitor's language and theme. */
export async function showClosedAlone(mount: HTMLElement, lang: string, theme: "light" | "dark"): Promise<void> {
  await loadWave(lang);
  setLocale(lang);
  const tag = isLocaleTag(lang) ? lang : "en-US";
  document.documentElement.lang = tag;
  document.documentElement.dir = dirFor(tag);
  document.documentElement.dataset["theme"] = theme;
  document.title = tr("This site is closed");
  createRoot(mount).render(
    <StrictMode>
      <ClosedAlone />
    </StrictMode>,
  );
}
