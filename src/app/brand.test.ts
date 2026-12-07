/**
 * THE OWNER'S THEME OVER EVERY SKIN, HELD.
 *
 * Whatever the owner types, over the venue's own look and each built-in skin
 * (Poster, Editorial, Afterhours) and over an install's own skin package, in
 * both themes, the audience site draws what reads: every text token at 4.5:1
 * and every control edge at 3:1 on every ground, the accent as words on every
 * ground and on its own tint (at the skin's own share), its own words on it
 * (the contract button's: its colour is the accent in force), the second
 * accent under its own words. Measured as the page applies the sheet
 * `brandCss` writes, over the skin's own colours (`../view/skins/looks.ts`,
 * held equal to each `tokens.css` elsewhere). Faces come from the worn skin's
 * own list only, never a heading-only face as text; the corners are the kit's.
 * The line under the name and the rest reach the page from the settings row.
 */
import { contrast, HOLD_GROUNDS, HOLD_TEXTS, mix, SHAPE_RADII, type HoldLook, type OwnerTheme, type ResolvedTokens } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { FACES, LOOKS, SKIN_IDS, type SkinId } from "../view/skins/looks.ts";
import { accentFor, brandCss, heldAccent, packageLook } from "./brand.ts";
import { VENUE_LOOK } from "./look.ts";
import { ownerThemeOf } from "./theme.ts";
import { settingsOf } from "./world.ts";

type Theme = "light" | "dark";
const THEMES = ["light", "dark"] as const;
const ROOT = ":root:root:root:root";
const LIGHT = `${ROOT}[data-theme="light"], [data-wv-root][data-wv-root][data-theme="light"]`;
const DARK = `${ROOT}[data-theme="dark"], [data-wv-root][data-wv-root][data-theme="dark"]`;
const NO_THEME: OwnerTheme = ownerThemeOf({});

/** The values a rule sheet sets, by selector. */
function rules(css: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const m of css.matchAll(/([^{}]+?)\s*\{\s*([^{}]*?)\s*\}/g)) {
    const selector = m[1]!.trim();
    out[selector] = { ...out[selector], ...Object.fromEntries([...m[2]!.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((d) => [d[1]!, d[2]!.trim()])) };
  }
  return out;
}

/** A theme's colours as the page draws them: the look's, then that theme's rule (the accent under the venue's own names). */
function drawn(css: string | null, look: HoldLook, theme: Theme): Record<string, string> {
  const r = rules(css ?? "");
  const t: Record<string, string> = { ...look.tokens[theme], "--accent": look.accent[theme] };
  for (const [name, value] of Object.entries(r[theme === "light" ? LIGHT : DARK] ?? {})) t[name === "--wv-accent" ? "--accent" : name === "--wv-accent-fg" ? "--accent-fg" : name] = value;
  return t;
}

/** The accent's share in its tint, as each skin draws it, in percent. */
const soft = (look: HoldLook, theme: Theme) => ((look as { accentSoft?: Record<Theme, number> }).accentSoft?.[theme] ?? (theme === "light" ? 0.1 : 0.2)) * 100;

/** Every pair the page draws, held: what fails, as `pair: ratio`. */
function failures(t: Record<string, string>, look: HoldLook, theme: Theme): string[] {
  const out: string[] = [];
  const need = (what: string, ratio: number, min: number) => {
    if (ratio < min) out.push(`${what} ${ratio.toFixed(2)}`);
  };
  for (const ground of HOLD_GROUNDS) {
    for (const text of HOLD_TEXTS) need(`${text} on ${ground}`, contrast(t[text]!, t[ground]!), 4.5);
    need(`--border-control on ${ground}`, contrast(t["--border-control"]!, t[ground]!), 3);
    need(`--accent on ${ground}`, contrast(t["--accent"]!, t[ground]!), 4.5);
  }
  // The contract button: the accent with its own words on it, and its ring (the accent) on every ground, above.
  need("--accent-fg on --accent (the contract button)", contrast(t["--accent-fg"]!, t["--accent"]!), 4.5);
  // Its tint over the card ground, as the page draws it.
  need("--accent on its tint", contrast(t["--accent"]!, mix(t["--accent"]!, t["--surface"]!, soft(look, theme))), 4.5);
  if (t["--accent-2"] !== undefined) need("--accent-2-fg on --accent-2", contrast(t["--accent-2-fg"]!, t["--accent-2"]!), 4.5);
  return out;
}

/** What owners type: nothing, light and dark extremes, mid tones, colours close to each skin's own text. */
const TYPED: [string, OwnerTheme][] = [
  ["nothing", NO_THEME],
  ["a white page", { ...NO_THEME, bg: "#ffffff", bgDark: "#ffffff", surface: "#ffffff", surfaceDark: "#ffffff" }],
  ["a black page", { ...NO_THEME, bg: "#000000", bgDark: "#000000", surface: "#000000", surfaceDark: "#000000" }],
  ["a grey page", { ...NO_THEME, bg: "#777777", surface: "#888888" }],
  ["a yellow accent", { ...NO_THEME, accent: "#ffe14d" }],
  ["a black accent and second accent", { ...NO_THEME, accent: "#000000", accent2: "#000000" }],
  ["a white accent and second accent", { ...NO_THEME, accent: "#ffffff", accentDark: "#ffffff", accent2: "#ffffff", accent2Dark: "#ffffff" }],
  ["a teal accent with its own dark", { ...NO_THEME, accent: "#0d9488", accentDark: "#5eead4" }],
  ["a purple accent on a cream page", { ...NO_THEME, accent: "#7c3aed", bg: "#fff8e6", surface: "#fffdf5", accent2: "#f59e0b" }],
  ["a lime second accent on a navy dark page", { ...NO_THEME, accent2: "#c3f53c", accent2Dark: "#c3f53c", bgDark: "#0b1530", surfaceDark: "#13204a" }],
  ["everything at once", { accent: "#ff6600", accentDark: "#ffaa66", accent2: "#123456", accent2Dark: "#abcdef", bg: "#fafafa", bgDark: "#1a1a1a", surface: "#ffffff", surfaceDark: "#262626", headingFace: "serif", textFace: "system", shape: "round" }],
];

describe("the owner's theme over the venue's own look and every built-in skin, in both themes", () => {
  for (const skin of SKIN_IDS) {
    for (const [what, owner] of TYPED) {
      it(`${skin}: ${what} reads everywhere`, () => {
        const look = LOOKS[skin];
        const css = brandCss(owner, look);
        if (what === "nothing") expect(css).toBeNull();
        for (const theme of THEMES) expect(failures(drawn(css, look, theme), look, theme), `${skin} ${theme}`).toEqual([]);
      });
    }
  }

  it("never writes what was typed where it would not read", () => {
    const r = rules(brandCss({ ...NO_THEME, bg: "#333333", accent: "#ffe14d" }, LOOKS.editorial)!);
    // A dark grey page under Editorial's dark words, a yellow accent on a light page: both moved until they read.
    expect(r[LIGHT]!["--bg"]).not.toBe("#333333");
    expect(r[LIGHT]!["--wv-accent"]).not.toBe("#ffe14d");
    // In the dark the same yellow reads as it is.
    expect(r[DARK]!["--wv-accent"]).toBe("#ffe14d");
  });

  it("writes only the theme's own custom properties, the accent as the venue names it, never anyone else's", () => {
    const css = brandCss(TYPED.at(-1)![1], LOOKS.poster)!;
    const declared = [...css.matchAll(/\{([^{}]*)\}/g)].flatMap((b) => [...b[1]!.matchAll(/([\w-]+)\s*:/g)].map((d) => d[1]!));
    expect(declared.length).toBeGreaterThan(0);
    for (const name of declared) expect(name).toMatch(/^--(wv-accent(-fg)?|accent-(2|2-fg)|bg|surface(-2|-3)?|hdr|font-(display|heading|text)|radius-(card|control|chip|pill|block))$/);
    expect(css).not.toMatch(/url\(|expression|javascript|@import|--app-/i);
    // The contract button's own corners are the venue's lock, which no theme writes.
    expect(css).not.toMatch(/--wv-contract-radius|--app-contract/);
    expect(brandCss({ ...NO_THEME, accent: "#0f5132; } body { display: none" }, LOOKS.venue)).toBeNull();
  });

  it("draws the bars' glass from a moved page ground, as the venue draws it from its own", () => {
    const r = rules(brandCss({ ...NO_THEME, bg: "#eef4ff" }, LOOKS.venue)!);
    expect(r[LIGHT]!["--bg"]).toBe("#eef4ff");
    expect(r[LIGHT]!["--hdr"]).toBe("rgba(238, 244, 255, 0.86)");
    expect(r[DARK]).toBeUndefined();
    // A ground moved until the venue's words read on it: the glass is the ground as shown, never as typed.
    const moved = rules(brandCss({ ...NO_THEME, bgDark: "#5a5a5a" }, LOOKS.venue)!)[DARK]!;
    expect(moved["--bg"]).not.toBe("#5a5a5a");
    expect(moved["--hdr"]).toMatch(/^rgba\(\d+, \d+, \d+, 0\.84\)$/);
  });
});

describe("the faces and the corners", () => {
  it("takes a face only from the worn skin's own list, never a heading-only face as text", () => {
    const head = (skin: SkinId, face: string) => rules(brandCss({ ...NO_THEME, headingFace: face, textFace: face }, LOOKS[skin]) ?? "")[ROOT] ?? {};
    expect(head("afterhours", "unbounded")["--font-heading"]).toBe(FACES.unbounded.stack);
    expect(head("afterhours", "unbounded")["--font-text"]).toBeUndefined();
    expect(head("venue", "fraunces")).toEqual({});
    expect(head("poster", "bricolage")["--font-text"]).toBe(FACES.bricolage.stack);
    expect(head("editorial", "libre-franklin")["--font-heading"]).toBe(FACES["libre-franklin"].stack);
    expect(head("venue", "serif")["--font-heading"]).toBe(FACES.serif.stack);
    expect(head("venue", "not-a-face")).toEqual({});
    for (const skin of SKIN_IDS) for (const use of ["heading", "text"] as const) expect(LOOKS[skin].faces[use].every((f) => f in FACES), `${skin} ${use}`).toBe(true);
  });

  it("sets the corners as the kit's four radii", () => {
    for (const shape of ["square", "soft", "round"] as const) expect(rules(brandCss({ ...NO_THEME, shape }, LOOKS.venue)!)[ROOT]).toEqual(SHAPE_RADII[shape]);
    expect(brandCss({ ...NO_THEME, shape: "wobbly" as never }, LOOKS.venue)).toBeNull();
  });
});

describe("over an install's own skin package", () => {
  /** A package's tokens as the kit applied them: a green page, its own accent. */
  const tokens: ResolvedTokens = {
    light: { "--bg": "#eef5ee", "--surface": "#ffffff", "--fg": "#10251a", "--accent": "#1b5e20", "--accent-fg": "#ffffff" },
    dark: { "--bg": "#0c1a10", "--surface": "#12241a", "--fg": "#e6f2e8", "--accent": "#81c784", "--accent-fg": "#0c1a10" },
  };
  const look = packageLook(LOOKS.venue, tokens);

  it("holds the owner's colours to the package's own, its faces standing", () => {
    expect(look.accent).toEqual({ light: "#1b5e20", dark: "#81c784" });
    expect(look.tokens.light["--bg"]).toBe("#eef5ee");
    for (const [, owner] of TYPED) {
      const css = brandCss(owner, look, { packageWorn: true });
      for (const theme of THEMES) expect(failures(drawn(css, look, theme), look, theme), theme).toEqual([]);
      expect(css ?? "").not.toMatch(/--font-/);
    }
    expect(packageLook(LOOKS.venue, null)).toBe(LOOKS.venue);
  });
});

describe("the venue's accent alone (an install that sets nothing else)", () => {
  it("is the look's own while the owner sets none, or sets something that is no colour", () => {
    expect(heldAccent(null)).toBeNull();
    expect(heldAccent({ accent: null, accentDark: null })).toBeNull();
    expect(brandCss(null)).toBeNull();
    expect(brandCss({ accent: null, accentDark: null })).toBeNull();
    expect(brandCss({ accent: "red; } body { display:none", accentDark: "url(x)" })).toBeNull();
    expect(accentFor(null, true)).toBe(VENUE_LOOK.accent.light);
    expect(accentFor(null, false)).toBe(VENUE_LOOK.accent.dark);
  });

  it("holds a pale accent until it reads as words on every ground and its words read on it, in both themes", () => {
    const pair = heldAccent({ accent: "#ffd400", accentDark: null })!;
    for (const theme of THEMES) {
      for (const g of HOLD_GROUNDS) expect(contrast(pair[theme].accent, VENUE_LOOK.tokens[theme][g]!), `${theme} ${g}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(pair[theme].fg, pair[theme].accent), `${theme} words`).toBeGreaterThanOrEqual(4.5);
    }
    expect(pair.light.accent).not.toBe("#ffd400");
  });

  it("keeps a colour that already reads as it is, and writes it as the venue's own name in both themes", () => {
    const css = brandCss({ accent: "#0b5e8a", accentDark: "#7cc4ef" })!;
    expect(css).toContain("--wv-accent: #0b5e8a;");
    expect(css).toContain("--wv-accent: #7cc4ef;");
    expect(css).toContain('[data-wv-root][data-wv-root][data-theme="dark"]');
    expect(css).not.toMatch(/--accent:/);
    expect(accentFor({ accent: "#0b5e8a", accentDark: "#7cc4ef" }, true)).toBe("#0b5e8a");
    const names = [...new Set([...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1]))].sort();
    expect(names).toEqual(["--wv-accent", "--wv-accent-fg"]);
  });

  for (const skin of ["poster", "editorial", "afterhours"] as const) {
    it(`${skin}: holds it to the skin's own grounds in both themes, and writes it over the skin's own blocks`, () => {
      const look = LOOKS[skin];
      for (const typed of ["#ffd400", "#3366ff", "#f0f0f0", "#111111"]) {
        const pair = heldAccent({ accent: typed, accentDark: null }, skin)!;
        for (const theme of THEMES) {
          for (const g of HOLD_GROUNDS) expect(contrast(pair[theme].accent, look.tokens[theme][g]!), `${typed} ${theme} ${g}`).toBeGreaterThanOrEqual(4.5);
          expect(contrast(pair[theme].fg, pair[theme].accent), `${typed} ${theme} words`).toBeGreaterThanOrEqual(4.5);
        }
      }
      // One more step than a skin's dark block (`:root[data-skin][data-theme="dark"]`, three) in each theme.
      const css = brandCss({ accent: "#0b5e8a", accentDark: null }, look)!;
      expect(css).toContain(`${ROOT}[data-theme="light"], `);
      expect(css).toContain(`${ROOT}[data-theme="dark"], `);
    });
  }
});

describe("the settings row's look", () => {
  it("reads the logo's address only when the row names a logo, and the line and accents as typed", () => {
    const s = settingsOf({ id: 1, venue_name: "The Loft", logo: "ref-1", tagline: "  Live music  ", accent: "#0b5e8a", accent_dark: "" }, "https://example.test/logo.png");
    expect([s.logo, s.tagline, s.accent, s.accentDark]).toEqual(["https://example.test/logo.png", "Live music", "#0b5e8a", null]);
    expect(settingsOf({ id: 1, venue_name: "The Loft" }, "https://example.test/logo.png").logo).toBeNull();
  });

  it("reads an install that serves none of them (one from before) as the site's own", () => {
    const s = settingsOf({ id: 1, venue_name: "The Loft", address: "2 Mill Street", contact_email: "hello@loft.example" });
    expect([s.logo, s.tagline, s.accent, s.accentDark, s.skin]).toEqual([null, null, null, null, null]);
    expect(ownerThemeOf(s.look)).toEqual(NO_THEME);
    expect(brandCss(ownerThemeOf(s.look))).toBeNull();
  });

  it("reads the built-in skin the venue chose as stored, and the owner's theme from the same row", () => {
    const s = settingsOf({ id: 1, venue_name: "The Loft", skin: "afterhours", page_bg: "#F3EFE6", heading_face: "unbounded", shape: "round" });
    expect(s.skin).toBe("afterhours");
    expect(ownerThemeOf(s.look)).toMatchObject({ bg: "#f3efe6", headingFace: "unbounded", shape: "round" });
  });
});
