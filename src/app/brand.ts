/**
 * THE VENUE'S OWN LOOK ON ITS SITE, FROM ITS SETTINGS ROW: its logo and the
 * line under its name (drawn by the header slot, `../view/skin/venue.tsx`)
 * and its accent colour in each theme (here). An owner restyles the site in
 * Adminium (Event Ticketing › Settings) with no build of their own; whatever
 * they leave empty stays as the site ships (the waveform, no line, the
 * venue's magenta).
 *
 * THE ACCENT IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin
 * kit's own hold (`holdOwnerTheme`), the one every app's theme layer uses,
 * over the venue's own colours (`VENUE_LOOK`, `look.ts`): the light accent is
 * darkened until its words read on it and it reads as words on every ground
 * and on its own tint (10% light, 20% dark, as `--accent-soft` draws it), the
 * dark one (the owner's, or else the light one) lightened until it does on
 * the dark grounds. A colour that already reads is kept as it is; anything
 * that is no colour is ignored. The pair is written as `--wv-accent` (and its
 * words' colour, `--wv-accent-fg`), the venue's own name under `--accent`, so
 * the contract button (`--app-contract-*`) follows the owner's brand too (a
 * worn skin's accent wins over both). The box office and the door are staff:
 * they keep the venue's own.
 */
import { holdOwnerTheme, type HeldTheme } from "@adminiumjs/skin-kit";

import { VENUE_ACCENT, VENUE_LOOK } from "./look.ts";

type Owner = { accent: string | null; accentDark: string | null };

/** The accent's share in its tint (`--accent-soft`), as a fraction per theme: what the hold keeps the accent readable on. */
const ACCENT_SOFT = { light: 0.1, dark: 0.2 } as const;

/** The owner's accent held over the venue: each theme's accent and its words' colour; null where the venue keeps its own. */
export function heldAccent(owner: Owner | null): { light: { accent: string; fg: string }; dark: { accent: string; fg: string } } | null {
  const held: HeldTheme = holdOwnerTheme(VENUE_LOOK, { accent: owner?.accent ?? null, accentDark: owner?.accentDark ?? null }, { accentSoft: ACCENT_SOFT });
  if (held.accentPair === null) return null;
  const fg = (theme: "light" | "dark") => held.tokens[theme]["--accent-fg"] ?? VENUE_LOOK.tokens[theme]["--accent-fg"]!;
  return { light: { accent: held.accentPair.light, fg: fg("light") }, dark: { accent: held.accentPair.dark, fg: fg("dark") } };
}

/** The accent a drawing made in script is coloured with (the waveform under the name, a show's pace line): the owner's, held, else the venue's. */
export function accentFor(owner: Owner | null, light: boolean): string {
  const pair = heldAccent(owner);
  return pair === null ? VENUE_ACCENT(light) : pair[light ? "light" : "dark"].accent;
}

/**
 * The rule the venue's look sets on the page, or null when it has none of its
 * own. Every value is a colour the hold wrote, never what was typed, so nothing
 * but these properties can reach the page. Doubled so it outweighs
 * `tokens.css` on the page's root and on the venue's own root, which carries
 * the theme too.
 */
export function brandCss(owner: Owner | null): string | null {
  const pair = heldAccent(owner);
  if (pair === null) return null;
  const one = (p: { accent: string; fg: string }) => `--wv-accent: ${p.accent}; --wv-accent-fg: ${p.fg};`;
  return [
    `:root:root, [data-wv-root][data-wv-root] { ${one(pair.light)} }`,
    `:root:root[data-theme="dark"], [data-wv-root][data-wv-root][data-theme="dark"] { ${one(pair.dark)} }`,
  ].join("\n");
}

/** Set the venue's look on the page; gives back what puts the page as it was. */
export function applyBrand(owner: Owner | null): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(owner);
  if (css === null) return () => {};
  const style = document.createElement("style");
  style.dataset["brand"] = "venue";
  style.textContent = css;
  document.head.append(style);
  return () => style.remove();
}
