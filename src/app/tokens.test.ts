/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON THE VENUE'S OWN TOKENS.
 *
 * The audience side is on the shared token set the skin kit uses, and the
 * kit refuses a skin whose pairs read under AA. The venue's look ("Venue") is
 * the built-in one, so it is held to the same pairs, here, in both themes:
 *
 *   - the text tokens on the four grounds, 4.5:1 (the accent among them: it
 *     is drawn as words, in links, the chosen filter and "Show ticket");
 *   - a control's own edge and the focus ring on the four grounds, 3:1;
 *   - the accents' own words on them, 4.5:1;
 *   - each status tone on the venue's own chip (`--*-soft`), 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1;
 *   - the accent on its own tint over each ground, 4.5:1 (the venue's own
 *     pair: the chosen day, an accent chip);
 *   - the danger button's words, and the words on the ticket paper shown at
 *     the door (white in both themes);
 *   - the contract button's words on it and its ring on every ground.
 *
 * It resolves the token chain from `tokens.css` itself (var, color-mix,
 * rgba), flattens any transparency onto the ground it sits on, and computes
 * the WCAG ratio: what it asserts is the number a person would see. Then it
 * hands the same values to the skin kit's own checks (`aaFailures`,
 * `holdAccent`, `appFaceProblem`), so the venue passes what a skin must.
 *
 * One kit pair is left out on purpose: the status tone on the kit's DERIVED
 * chip (the tone at 12% over --surface). The kit derives that chip from a
 * worn skin's own tones; the venue draws its own fixed chips (today's look
 * kept 1:1), which are measured instead. The words drawn on a show's poster
 * art sit on the photo scrim's pills, measured here as the scrim.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { aaFailures, appFaceProblem, holdAccent, rgbToHex, type ResolvedTokens } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { VENUE_LOOK } from "./look.ts";

const SOURCE = readFileSync(join(process.cwd(), "src/app/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

/** Light: the `:root` block. Dark: that, then the `:root[data-theme="dark"]` block, as the cascade resolves them. */
function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const table = new Map<string, string>();
  for (const m of SOURCE.matchAll(/(^|\n):root\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[2]!)) table.set(k, v);
  if (theme === "dark") for (const m of SOURCE.matchAll(/(^|\n):root\[data-theme="dark"\]\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[2]!)) table.set(k, v);
  return table;
}

type Rgba = { r: number; g: number; b: number; a: number };

function resolve(expr: string, tokens: Map<string, string>, seen = new Set<string>()): Rgba {
  const value = expr.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex !== null) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join("") : hex[1]!;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(value);
  if (rgba !== null) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  const mix = /^color-mix\(\s*in\s+srgb\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/i.exec(value);
  if (mix !== null) {
    // Premultiplied, as CSS mixes: the hue of a colour mixed toward transparent stays.
    const a = resolve(mix[1]!, tokens, seen);
    const p = Number(mix[2]) / 100;
    const b = resolve(mix[3]!, tokens, seen);
    const alpha = a.a * p + b.a * (1 - p);
    if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const ch = (x: number, y: number) => (x * a.a * p + y * b.a * (1 - p)) / alpha;
    return { r: ch(a.r, b.r), g: ch(a.g, b.g), b: ch(a.b, b.b), a: alpha };
  }
  const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(value);
  if (ref !== null) {
    const name = ref[1]!;
    if (seen.has(name)) throw new Error(`${name} refers to itself`);
    const next = tokens.get(name);
    if (next !== undefined) return resolve(next, tokens, new Set([...seen, name]));
    if (ref[2] !== undefined) return resolve(ref[2], tokens, seen);
    throw new Error(`no value for ${name}`);
  }
  throw new Error(`this test cannot resolve the colour “${value}”`);
}

function flatten(over: Rgba, under: Rgba): Rgba {
  return { r: over.r * over.a + under.r * (1 - over.a), g: over.g * over.a + under.g * (1 - over.a), b: over.b * over.a + under.b * (1 - over.a), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const hexOf = ({ r, g, b }: Rgba) => rgbToHex([r, g, b]);

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

/** The venue's colours in one theme, every one flattened onto the page as a person sees it, as the kit reads them. */
function asKit(theme: "light" | "dark"): Record<string, string> {
  const tokens = tokensFor(theme);
  const page = flatten(resolve("var(--bg)", tokens), WHITE);
  const out: Record<string, string> = {};
  for (const name of [...GROUNDS, ...TEXTS, "--border-control", "--accent-fg", "--accent-2", "--accent-2-fg"]) out[name] = hexOf(flatten(resolve(`var(${name})`, tokens), page));
  out["--scrim-photo"] = tokens.get("--scrim-photo")!;
  return out;
}

for (const theme of ["light", "dark"] as const) {
  describe(`the venue's tokens, ${theme}`, () => {
    const tokens = tokensFor(theme);
    const color = (name: string) => resolve(`var(${name})`, tokens);
    /** A colour as drawn on a ground: its transparency flattened onto the ground. */
    const on = (fg: string, ground: Rgba) => ratio(flatten(color(fg), ground), ground);
    const ground = (name: string) => flatten(color(name), flatten(color("--bg"), WHITE));

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, on(t, ground(g))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's edge and the focus ring on ${g} at 3:1`, () => {
        expect(on("--border-control", ground(g))).toBeGreaterThanOrEqual(3);
        expect(on("--focus-ring", ground(g))).toBeGreaterThanOrEqual(3);
      });
      it(`reads the accent on its own tint over ${g} at 4.5:1`, () => {
        expect(on("--accent", flatten(color("--accent-soft"), ground(g)))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads each accent's own words on it at 4.5:1", () => {
      expect(on("--accent-fg", ground("--accent"))).toBeGreaterThanOrEqual(4.5);
      expect(on("--accent-2-fg", ground("--accent-2"))).toBeGreaterThanOrEqual(4.5);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on the venue's own ${s}-soft chip over --surface at 4.5:1`, () => {
        expect(on(s, flatten(color(`${s}-soft`), ground("--surface")))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads the danger button's own words at 4.5:1", () => {
      expect(on("--wv-on-danger", ground("--danger"))).toBeGreaterThanOrEqual(4.5);
    });

    it("reads the words on the ticket paper (always white, for the door's scanner) at 4.5:1", () => {
      const paper = color("--wv-paper");
      for (const fg of ["--wv-paper-fg", "--wv-paper-muted", "--wv-paper-subtle", "--wv-paper-info"]) expect(ratio(flatten(color(fg), paper), paper), fg).toBeGreaterThanOrEqual(4.5);
      const chip = flatten(color("--wv-paper-info-soft"), paper);
      expect(ratio(flatten(color("--wv-paper-info"), chip), chip)).toBeGreaterThanOrEqual(4.5);
    });

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      expect(ratio(color("--scrim-fg"), flatten(scrim, WHITE))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the shadow colour at .6 or under", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
    });

    it("draws the contract button's words on its own colour at 4.5:1, and its ring on every ground at 3:1", () => {
      expect(on("--app-contract-fg", ground("--app-contract-bg"))).toBeGreaterThanOrEqual(4.5);
      for (const g of GROUNDS) expect(on("--app-contract-ring", ground(g)), g).toBeGreaterThanOrEqual(3);
    });

    it("keeps the contract button's colours out of every skin token's reach", () => {
      // Each resolves through the venue's own tokens only: never a token a skin may set.
      const SKIN = new Set(["--accent", "--accent-fg", "--focus-ring", "--bg", "--surface", "--surface-2", "--surface-3", "--fg", "--fg-muted", "--border-control", "--radius-card", "--radius-chip", "--radius-pill"]);
      for (const name of ["--app-contract-bg", "--app-contract-fg", "--app-contract-edge", "--app-contract-ring"]) {
        const refs = [...(tokens.get(name) ?? "").matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]!);
        expect(refs.filter((r) => SKIN.has(r)), name).toEqual([]);
      }
    });

    it("writes the colours a skin may set as #rrggbb where they are new to the set", () => {
      for (const t of ["--border-control", "--accent-2", "--accent-2-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
      expect(tokensFor("light").get("--scrim-fg")).toBe("#ffffff");
    });

    it("leaves the accent where the kit's hold would leave an owner's", () => {
      const kit = asKit(theme);
      const held = holdAccent(kit["--accent"]!, theme, [kit["--accent-fg"]!], ["--surface", "--bg", "--surface-2", "--surface-3"].map((g) => kit[g]!));
      expect(held).toBe(kit["--accent"]);
    });
  });
}

describe("the skin kit's own checks", () => {
  it("find no pair under AA in the venue, but the derived chip the venue does not draw", () => {
    const tokens: ResolvedTokens = { light: asKit("light"), dark: asKit("dark") };
    const failures = aaFailures(tokens).filter((p) => !/-soft$/.test(p.on));
    expect(failures.map((p) => `${p.theme} ${p.fg} on ${p.on} ${p.ratio.toFixed(2)}`)).toEqual([]);
  });

  it("hold an owner's accent over the venue's own colours, as this file sets them", () => {
    for (const theme of ["light", "dark"] as const) {
      const kit = asKit(theme);
      for (const [name, value] of Object.entries(VENUE_LOOK.tokens[theme])) expect(value, `${theme} ${name}`).toBe(kit[name]);
      expect(VENUE_LOOK.accent[theme], `${theme} accent`).toBe(kit["--accent"]);
    }
  });

  it("take the venue's own faces as literal family lists", () => {
    const light = tokensFor("light");
    expect(appFaceProblem(light.get("--app-font-text"))).toBeNull();
    expect(appFaceProblem(light.get("--app-font-mono"))).toBeNull();
  });
});

describe("the default look's AA fixes", () => {
  // The default look's AA failures, ruled fixed with the skin seam: each value as it was and as it is.
  it("draws a control's edge in #84848f (light) and #8b8b96 (dark), not --border-strong's 1.1–1.5:1", () => {
    expect(tokensFor("light").get("--border-strong")).toBe("#e2e2e8");
    expect(tokensFor("light").get("--border-control")).toBe("#84848f");
    expect(tokensFor("dark").get("--border-control")).toBe("#8b8b96");
  });
  it("keeps the accent as it is: the magenta reads as words on every ground and on its tint in both themes", () => {
    expect(tokensFor("light").get("--wv-accent")).toBe("#a21caf");
    expect(tokensFor("dark").get("--wv-accent")).toBe("#e08bea");
  });
  it("words a danger button in near-black on the dark theme's red, not white (3.0:1)", () => {
    expect(tokensFor("light").get("--wv-on-danger")).toBe("#fff");
    expect(tokensFor("dark").get("--wv-on-danger")).toBe("#0f0f14");
  });
});

describe("the shared names", () => {
  const light = tokensFor("light");
  it("defines every name the kit's token set lists", () => {
    const names = [
      ...["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"],
      ...["--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--font-display", "--font-heading", "--font-text", "--font-mono", "--scrim-photo", "--scrim-fg"],
      ...["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"],
      ...["--weight-normal", "--weight-medium", "--weight-semibold", "--weight-bold", "--weight-heavy", "--app-font-text", "--app-font-mono"],
      ...["--app-contract-bg", "--app-contract-fg", "--app-contract-edge", "--app-contract-ring", "--app-contract-radius", "--focus-ring"],
    ];
    expect(names.filter((n) => !light.has(n))).toEqual([]);
  });

  it("keeps the type scale rising and the radii in the kit's grammar", () => {
    const px = (n: string) => Number(/^(\d+(?:\.\d+)?)px$/.exec(light.get(n)!)?.[1]);
    const scale = ["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"].map(px);
    expect(scale.every((v, i) => i === 0 || v > scale[i - 1]!)).toBe(true);
    for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(light.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
  });

  it("gives the dark theme a value for every colour that changes with it, and the accent's names read again there", () => {
    const dark = new Map<string, string>();
    for (const m of SOURCE.matchAll(/(^|\n):root\[data-theme="dark"\]\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[2]!)) dark.set(k, v);
    for (const n of ["--bg", "--surface", "--surface-2", "--surface-3", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--wv-accent", "--wv-accent-fg", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--wv-on-danger", "--app-contract-bg", "--app-contract-fg", "--app-contract-ring", "--focus-ring"]) {
      expect(dark.has(n), n).toBe(true);
    }
  });
});
