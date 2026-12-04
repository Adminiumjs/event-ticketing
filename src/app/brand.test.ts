/**
 * The venue's own accent, held to AA whatever the owner types, written as the
 * venue's own name (`--wv-accent`) so the contract button follows it and no
 * skin reaches it; nothing written while the owner sets nothing.
 */
import { contrast } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { accentFor, brandCss, heldAccent } from "./brand.ts";
import { settingsOf } from "./world.ts";
import { VENUE_LOOK } from "./look.ts";

const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"] as const;

describe("the venue's accent, held", () => {
  it("writes nothing while the owner sets no accent: the site is the venue's own", () => {
    expect(heldAccent(null)).toBeNull();
    expect(heldAccent({ accent: null, accentDark: null })).toBeNull();
    expect(brandCss({ accent: null, accentDark: null })).toBeNull();
    expect(accentFor(null, true)).toBe(VENUE_LOOK.accent.light);
    expect(accentFor(null, false)).toBe(VENUE_LOOK.accent.dark);
  });

  it("ignores what is no colour", () => {
    expect(brandCss({ accent: "red; } body { display:none", accentDark: "url(x)" })).toBeNull();
  });

  it("holds a pale accent until it reads as words on every ground and its words read on it, in both themes", () => {
    const pair = heldAccent({ accent: "#ffd400", accentDark: null })!;
    for (const theme of ["light", "dark"] as const) {
      for (const g of GROUNDS) expect(contrast(pair[theme].accent, VENUE_LOOK.tokens[theme][g]!), `${theme} ${g}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(pair[theme].fg, pair[theme].accent), `${theme} words`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps a colour that already reads as it is, and writes it as the venue's own name in both themes", () => {
    const css = brandCss({ accent: "#0b5e8a", accentDark: "#7cc4ef" })!;
    expect(css).toContain("--wv-accent: #0b5e8a;");
    expect(css).toContain("--wv-accent: #7cc4ef;");
    expect(css).toContain('[data-wv-root][data-wv-root][data-theme="dark"]');
    expect(css).not.toMatch(/--accent:/);
    expect(accentFor({ accent: "#0b5e8a", accentDark: "#7cc4ef" }, true)).toBe("#0b5e8a");
  });
});

describe("the settings row's look", () => {
  it("reads the logo's address only when the row names a logo, and the line and accents as typed", () => {
    const s = settingsOf({ id: 1, venue_name: "The Loft", logo: "ref-1", tagline: "  Live music  ", accent: "#0b5e8a", accent_dark: "" }, "https://example.test/logo.png");
    expect([s.logo, s.tagline, s.accent, s.accentDark]).toEqual(["https://example.test/logo.png", "Live music", "#0b5e8a", null]);
    expect(settingsOf({ id: 1, venue_name: "The Loft" }, "https://example.test/logo.png").logo).toBeNull();
  });

  it("reads an install that serves none of them (one from before) as the site's own", () => {
    const s = settingsOf({ id: 1, venue_name: "The Loft", address: "2 Mill Street", contact_email: "hello@loft.example" });
    expect([s.logo, s.tagline, s.accent, s.accentDark]).toEqual([null, null, null, null]);
  });
});
