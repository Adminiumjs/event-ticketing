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
 * the contract button (`--app-contract-*`) follows the owner's brand too.
 * Under a built-in skin (`../view/skins/`) the accent is held to that skin's
 * grounds and tint instead, and still wins over the skin's own accent; a skin
 * package's accent wins over both. The box office and the door are staff:
 * they keep the venue's own.
 */
import { holdOwnerTheme, type HeldTheme } from "@adminiumjs/skin-kit";

import { LOOKS, type SkinId, type SkinLook } from "../view/skins/looks.ts";
import { VENUE_ACCENT } from "./look.ts";

type Owner = { accent: string | null; accentDark: string | null };

/**
 * The owner's accent held over the worn look (the venue's own unless a built-in skin is worn): each theme's accent and
 * its words' colour; null where the look keeps its own. The tint it is kept readable on is the look's own share
 * (`--accent-soft`, as a fraction per theme: the venue's 10% light and 20% dark, a skin's 12%).
 */
export function heldAccent(owner: Owner | null, skin: SkinId = "venue"): { light: { accent: string; fg: string }; dark: { accent: string; fg: string } } | null {
  const look: SkinLook = LOOKS[skin];
  const held: HeldTheme = holdOwnerTheme(look, { accent: owner?.accent ?? null, accentDark: owner?.accentDark ?? null }, { accentSoft: look.accentSoft });
  if (held.accentPair === null) return null;
  const fg = (theme: "light" | "dark") => held.tokens[theme]["--accent-fg"] ?? look.tokens[theme]["--accent-fg"]!;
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
 * but these properties can reach the page. Written four times over so it
 * outweighs `tokens.css` and a built-in skin's own blocks (`:root[data-skin]`,
 * and its dark one with the theme) on the page's root, and on the venue's own
 * root, which carries the theme too.
 */
export function brandCss(owner: Owner | null, skin: SkinId = "venue"): string | null {
  const pair = heldAccent(owner, skin);
  if (pair === null) return null;
  const one = (p: { accent: string; fg: string }) => `--wv-accent: ${p.accent}; --wv-accent-fg: ${p.fg};`;
  return [
    `:root:root:root:root, [data-wv-root][data-wv-root] { ${one(pair.light)} }`,
    `:root:root:root:root[data-theme="dark"], [data-wv-root][data-wv-root][data-theme="dark"] { ${one(pair.dark)} }`,
  ].join("\n");
}

/** Set the venue's look on the page (held over the worn built-in skin's grounds); gives back what puts the page as it was. */
export function applyBrand(owner: Owner | null, skin: SkinId = "venue"): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(owner, skin);
  if (css === null) return () => {};
  const style = document.createElement("style");
  style.dataset["brand"] = "venue";
  style.textContent = css;
  document.head.append(style);
  return () => style.remove();
}
