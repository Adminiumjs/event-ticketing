/**
 * THE OWNER'S THEME OVER THE SKIN THE AUDIENCE SITE WEARS, FROM ITS SETTINGS
 * ROW: the accent and the second accent, the page and card grounds (each a
 * light and an optional dark value), the heading and text faces, the corners
 * (`theme.ts` reads them; the box office's Skin pane writes them). The logo
 * and the line under the name are drawn by the header slot
 * (`../view/skin/venue.tsx`). Whatever the owner leaves empty stays as the
 * worn skin draws it (the venue's own: the waveform, no line, the magenta).
 *
 * EVERY COLOUR IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin
 * kit's own hold (`holdOwnerTheme`), the one every app's theme layer uses,
 * over the worn skin's colours (`../view/skins/looks.ts`), not the venue's:
 * the accent darkened or lightened until its words read on it and it reads as
 * words on every ground and on its own tint (the skin's own share: the
 * venue's 10% light and 20% dark, a built-in skin's 12%); a ground moved
 * toward the skin's own until every text and control edge reads on it. A
 * colour that already reads is kept as it is; anything that is no colour is
 * ignored. A face is one of the worn skin's list (`allowedFace`), the corners
 * one of the kit's three shapes (`SHAPE_RADII`).
 *
 * WRITTEN AS ONE SHEET OF ITS OWN, never a `style`: the accent as the venue
 * names it (`--wv-accent`, `--wv-accent-fg`, so `--accent`, its tint and the
 * contract button follow), every other colour by its token, per theme (with
 * the bars' glass, `--hdr`, from a moved page ground); the faces and corners
 * whatever the theme. On four `:root`s, so it outweighs `tokens.css` and a
 * worn skin's blocks (`:root[data-skin=…]` and its dark one) whatever order
 * the sheets load in; and on the venue's own root, which carries the theme
 * too. Every value is one the hold wrote, never what was typed. The box office
 * and the door are staff: no theme reaches them.
 *
 * Over an install's own skin package (the kit's, `../view/skin/kit.tsx`; it is
 * worn instead of any built-in skin), the colours and corners are held to the
 * package's own colours (`packageLook`); its faces and its accent stand.
 */
import { holdOwnerTheme, parseHex, type HeldTheme, type HoldLook, type OwnerTheme, type ResolvedTokens } from "@adminiumjs/skin-kit";

import { FACE_CATALOGUE, LOOKS, VENUE_SKIN_LOOK, type SkinId, type SkinLook } from "../view/skins/looks.ts";
import { VENUE_ACCENT } from "./look.ts";

/** The accent pair alone, as the settings row's first look columns name it (a `Settings` reads as one). */
type Owner = { accent?: string | null; accentDark?: string | null };

/** The share of the accent in its tint per theme, as each skin draws it (`--accent-soft`). */
const softOf = (look: HoldLook): Readonly<Record<"light" | "dark", number>> => (look as Partial<SkinLook>).accentSoft ?? { light: 0.1, dark: 0.2 };

/** The owner's theme held over a look: the kit's hold, with the look's faces and its tint's share. */
export function holdTheme(theme: OwnerTheme | Owner | null, look: HoldLook = VENUE_SKIN_LOOK): HeldTheme {
  return holdOwnerTheme(look, theme ?? {}, { faces: FACE_CATALOGUE, accentSoft: softOf(look) });
}

/**
 * The owner's accent held over the look the site wears (the venue's own unless a built-in skin is worn): each theme's
 * accent and its words' colour; null where the look keeps its own.
 */
export function heldAccent(owner: Owner | null, skin: SkinId = "venue"): { light: { accent: string; fg: string }; dark: { accent: string; fg: string } } | null {
  const look = LOOKS[skin];
  const held = holdTheme({ accent: owner?.accent ?? null, accentDark: owner?.accentDark ?? null }, look);
  if (held.accentPair === null) return null;
  const fg = (theme: "light" | "dark") => held.tokens[theme]["--accent-fg"] ?? look.tokens[theme]["--accent-fg"]!;
  return { light: { accent: held.accentPair.light, fg: fg("light") }, dark: { accent: held.accentPair.dark, fg: fg("dark") } };
}

/** The accent a drawing made in script is coloured with (the waveform under the name, a show's pace line): the owner's, held, else the venue's. */
export function accentFor(owner: OwnerTheme | Owner | null, light: boolean): string {
  const pair = holdTheme(owner).accentPair;
  return pair === null ? VENUE_ACCENT(light) : pair[light ? "light" : "dark"];
}

/**
 * A worn skin package's own colours over the look beneath it, as the hold reads them: each of the look's tokens the
 * package sets as `#rrggbb` (its `ResolvedTokens`), and its accent. The owner's colours are then held to what a buyer
 * really sees under the package.
 */
export function packageLook(look: HoldLook, tokens: ResolvedTokens | null): HoldLook {
  if (tokens === null) return look;
  const over = (theme: "light" | "dark") => Object.fromEntries(Object.entries(look.tokens[theme]).map(([name, own]) => [name, parseHex(tokens[theme][name]) ?? own]));
  return {
    ...look,
    tokens: { light: over("light"), dark: over("dark") },
    accent: { light: parseHex(tokens.light["--accent"]) ?? look.accent.light, dark: parseHex(tokens.dark["--accent"]) ?? look.accent.dark },
  };
}

const rule = (selector: string, vars: Readonly<Record<string, string>>) => `${selector} { ${Object.entries(vars).map(([name, value]) => `${name}: ${value};`).join(" ")} }`;

/** Four `:root`s, and the venue's own root twice: outweighs `tokens.css` and a worn skin's blocks. */
const ROOT = ":root:root:root:root";
const VENUE_ROOT = "[data-wv-root][data-wv-root]";

/** The bars' glass over a page ground, as the venue draws it (`--hdr`: the ground at 86% light, 84% dark). */
function glassOf(bg: string, theme: "light" | "dark"): string {
  const n = Number.parseInt(bg.slice(1), 16);
  return `rgba(${String((n >> 16) & 255)}, ${String((n >> 8) & 255)}, ${String(n & 255)}, ${theme === "light" ? "0.86" : "0.84"})`;
}

/**
 * The rules the owner's theme sets on the page, or null when it sets none. Every value is one the hold wrote, never
 * what was typed, so nothing but these properties can reach the page. `packageWorn`: a skin package's faces and its
 * accent stand (it sets `--accent` itself).
 */
export function brandCss(theme: OwnerTheme | Owner | null, look: HoldLook = VENUE_SKIN_LOOK, options: { packageWorn?: boolean } = {}): string | null {
  const owner: OwnerTheme = theme ?? {};
  const held = holdTheme(options.packageWorn === true ? { ...owner, headingFace: null, textFace: null } : owner, look);
  const rules: string[] = [];
  for (const t of ["light", "dark"] as const) {
    const vars: Record<string, string> = {};
    // The accent as the venue names it: `--accent`, its tint and the contract button read it.
    if (held.accentPair !== null) {
      vars["--wv-accent"] = held.accentPair[t];
      vars["--wv-accent-fg"] = held.tokens[t]["--accent-fg"] ?? look.tokens[t]["--accent-fg"]!;
    }
    for (const [name, value] of Object.entries(held.vars[t])) if (name !== "--accent" && name !== "--accent-fg") vars[name] = value;
    // A moved page ground: the bars' glass over it too.
    if (vars["--bg"] !== undefined) vars["--hdr"] = glassOf(vars["--bg"], t);
    if (Object.keys(vars).length === 0) continue;
    // Each theme on its own word: the site always names the theme on the page's root (`WaveRoot`), never leaves it to the device.
    rules.push(rule(`${ROOT}[data-theme="${t}"], ${VENUE_ROOT}[data-theme="${t}"]`, vars));
  }
  if (Object.keys(held.common).length > 0) rules.push(rule(ROOT, held.common));
  return rules.length === 0 ? null : rules.join("\n");
}

/** A sheet of its own on the page (no inline style): adopted where the browser can, a `<style>` element otherwise. */
function putCss(css: string): () => void {
  const doc = document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
  try {
    if (Array.isArray(doc.adoptedStyleSheets) && typeof CSSStyleSheet === "function" && "replaceSync" in CSSStyleSheet.prototype) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      return () => {
        doc.adoptedStyleSheets = (doc.adoptedStyleSheets ?? []).filter((s) => s !== sheet);
      };
    }
  } catch {
    // an older browser: the element below
  }
  const el = document.createElement("style");
  el.dataset["brand"] = "venue";
  el.textContent = css;
  document.head.append(el);
  return () => el.remove();
}

/** Set the owner's theme on the page, held over the look it wears; gives back what puts the page as it was. */
export function applyBrand(theme: OwnerTheme | Owner | null, look: HoldLook = VENUE_SKIN_LOOK, options: { packageWorn?: boolean } = {}): () => void {
  return applyBrandCss(brandCss(theme, look, options));
}

/** Set rules `brandCss` wrote on the page (none for null); gives back what takes them off. */
export function applyBrandCss(css: string | null): () => void {
  if (typeof document === "undefined" || css === null) return () => {};
  return putCss(css);
}
