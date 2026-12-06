/**
 * THE BUILT-IN SKINS: which one the audience site wears, what each draws, and
 * what none of them may reach.
 *
 *   - the venue's choice, its own when it chose none or something unknown;
 *     the demo's `?skin=` only in the demo build;
 *   - the venue's own keeps its id and its drawings; each other skin draws
 *     every slot of the venue's;
 *   - every rule of a skin's sheet is scoped to it, on its own classes (drawn
 *     by its slots and by What's on's own blocks and the tab bar as a skin
 *     draws them), and the legal band's top rule in Poster only;
 *   - no skin rule touches the contract button, the legal pages, steps and
 *     cancellation, the lines above the button or a rules screen's main;
 *   - Afterhours keeps the hero's date and times for a reader (hidden from
 *     sight, never `display: none`), and its chosen kind of night keeps an
 *     edge in the words' colour (3:1 and more on every ground);
 *   - the same controls, words and order under every skin: the filters, the
 *     switches, the festival band, the tab bar;
 *   - the settings offer exactly these skins, the venue's own first.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { contrast } from "@adminiumjs/skin-kit";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { renderVals } from "../../app/vals/base.ts";
import { WaveApp } from "../../app/wave.ts";
import { DemoAdminium } from "../../demo/adminium.ts";
import { SETTINGS_SELECT } from "../../manifest/public.ts";
import { TABLES } from "../../manifest/tables.ts";
import { DEMO } from "../../surface.ts";
import { AudienceView } from "../AudienceView.tsx";
import { SLOT_PROPS } from "../skin/props.ts";
import { skinOf } from "./choose.ts";
import { isSkinId, SKIN_IDS, skinFor, WornSkin, type SkinId } from "./index.ts";
import { LOOKS } from "./looks.ts";

vi.setConfig({ testTimeout: 60_000 });

const BUILT_IN = ["poster", "editorial", "afterhours"] as const;
const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const sheet = (id: string) => read(`src/view/skins/${id}/${id}.css`);

/** Every rule's selectors in a sheet, `@font-face`, `@import` and `@media` heads aside, each selector of a list apart. */
function selectors(css: string): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    const head = m[1]!.trim().split("\n").at(-1)!.trim();
    if (head.startsWith("@") || head === "") continue;
    for (const one of head.split(/,(?![^(]*\))/)) out.push(one.trim());
  }
  return out;
}

/** A rule's declarations, by its exact selector. */
function rule(css: string, selector: string): string {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const heads = m[1]!.trim().split("\n").at(-1)!.split(/,(?![^(]*\))/).map((s) => s.trim());
    if (heads.includes(selector)) return m[2]!;
  }
  return "";
}

/** The venue's own classes a built-in skin may name: the slot's wrapper (to find a list's first card) and the legal band (its rule). */
const PAGE_CLASSES = ["wv-slot", "wv-band"];

/** What no skin rule may name (a `:not(…)` leaving one out aside). */
const LOCKED = /kit-contract|data-kit-contract|wv-contract|wv-legal|wv-steps|wv-before|wv-terms-moved|wv-cx|data-legal|kit-rules-main|wv-rules-layer|#wv-main/;

describe("the skin the audience site wears", () => {
  it("is the venue's choice, or its own", () => {
    expect(skinOf("poster", "")).toBe("poster");
    expect(skinOf("afterhours", "")).toBe("afterhours");
    expect(skinOf(null, "")).toBe("venue");
    expect(skinOf("postcard", "")).toBe("venue");
    expect(skinOf(42, "")).toBe("venue");
  });

  it("takes the address's skin only in the demo, and only one the page has", () => {
    expect(skinOf("editorial", "?skin=afterhours")).toBe(DEMO ? "afterhours" : "editorial");
    expect(skinOf("editorial", "?skin=off")).toBe("editorial");
    expect(skinOf(null, "?skin=soft")).toBe("venue");
  });

  it("knows its ids, the venue's own first", () => {
    expect(SKIN_IDS).toEqual(["venue", "poster", "editorial", "afterhours"]);
    expect(isSkinId("afterhours")).toBe(true);
    expect(isSkinId("look")).toBe(false);
  });
});

describe("what each skin draws", () => {
  it("leaves the venue's own drawings and sheet as they are", () => {
    expect(skinFor("venue").drawings).toEqual({});
    expect(skinFor("venue").sheet).toBeUndefined();
    expect(skinFor("venue").look).toBe(LOOKS.venue);
  });

  for (const id of BUILT_IN) {
    it(`${id} draws every slot of the venue's and loads its own sheet`, () => {
      expect(Object.keys(skinFor(id).drawings).sort()).toEqual(Object.keys(SLOT_PROPS).sort());
      expect(skinFor(id).sheet).toBeTypeOf("function");
      expect(skinFor(id).look).toBe(LOOKS[id]);
    });
  }
});

describe("the skins' sheets", () => {
  it("base.css scopes every rule to a built-in skin and styles only the skins' own classes", () => {
    const all = selectors(read("src/view/skins/base.css"));
    expect(all.length).toBeGreaterThan(80);
    const scoped = (s: string) => /^:root\[data-skin\](\[data-narrow="true"\]|\[dir="rtl"\]|:lang\(ar\))? /.test(s);
    expect(all.filter((s) => !scoped(s))).toEqual([]);
    expect(all.filter((s) => !/\.sk-|\[class[*^]="( )?sk-"\]/.test(s))).toEqual([]);
    expect(all.filter((s) => /\.wv-|\.kit-/.test(s))).toEqual([]);
  });

  for (const id of BUILT_IN) {
    const all = selectors(sheet(id));

    it(`${id}: scopes every rule to the skin`, () => {
      expect(all.length).toBeGreaterThan(30);
      const scoped = (s: string) => new RegExp(`^:root\\[data-skin="${id}"\\](\\[data-narrow="true"\\]|\\[dir="rtl"\\]|\\[data-theme="dark"\\])? `).test(s);
      expect(all.filter((s) => !scoped(s))).toEqual([]);
    });

    it(`${id}: styles only its own classes, and of the venue's the slot's wrapper and (Poster) the band's rule`, () => {
      const page = all.flatMap((s) => [...s.matchAll(/\.((?:wv|kit)-[\w-]+)/g)].map((m) => m[1]!));
      expect([...new Set(page)].filter((c) => !PAGE_CLASSES.includes(c))).toEqual([]);
      expect(all.filter((s) => !/\.sk-/.test(s) && s !== `:root[data-skin="${id}"] .wv-band`)).toEqual([]);
      // The band: only its top rule, only in Poster (the comp's 2 px); its links, words and order are the venue's.
      const band = all.filter((s) => s.includes(".wv-band"));
      expect(band).toEqual(id === "poster" ? [':root[data-skin="poster"] .wv-band'] : []);
      if (id === "poster") expect(rule(sheet(id), ':root[data-skin="poster"] .wv-band').trim()).toBe("border-block-start: 2px solid var(--border);");
    });

    it(`${id}: never touches the contract button, the legal pages and steps, the lines above the button or a rules screen`, () => {
      expect(all.filter((s) => LOCKED.test(s.replace(/:not\([^)]*\)/g, "")))).toEqual([]);
    });

    it(`${id}: sets no token outside its tokens.css`, () => {
      expect(sheet(id).replace(/@font-face\s*\{[^}]*\}/g, "")).not.toMatch(/(^|[\s;{])--[\w-]+\s*:/);
    });
  }

  it("Afterhours keeps the hero's date and times for a reader, hidden from sight and never from a screen reader", () => {
    const css = sheet("afterhours");
    const when = rule(css, ':root[data-skin="afterhours"] .sk-hero-when');
    expect(when).toMatch(/clip: rect\(0 0 0 0\)/);
    expect(when).not.toMatch(/display:\s*none/);
    expect(css).not.toMatch(/\.sk-hero-when[^{]*\{[^}]*display:\s*none/);
  });

  it("Afterhours' chosen kind of night keeps an edge in the words' colour, at 3:1 and more on every ground", () => {
    const pressed = rule(sheet("afterhours"), ':root[data-skin="afterhours"] .sk-kindf[aria-pressed="true"]');
    expect(pressed).toMatch(/border-color: var\(--fg\)/);
    const look = LOOKS.afterhours;
    for (const theme of ["light", "dark"] as const) {
      const t = look.tokens[theme];
      for (const g of ["--bg", "--surface", "--surface-2", "--surface-3"]) expect(contrast(t["--fg"]!, t[g]!), `${theme} ${g}`).toBeGreaterThanOrEqual(3);
    }
    // The lime alone against the light page is not enough (1.05:1): the edge carries the state there.
    expect(contrast(look.tokens.light["--accent-2"]!, look.tokens.light["--bg"]!)).toBeLessThan(3);
  });

  it("Poster's stickers lie flat under reduced motion", () => {
    const reduced = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\}\s*$/.exec(sheet("poster"))![1]!;
    expect(reduced).toMatch(/\.sk-hero-sticker,[\s\S]*\.sk-sticker \{ transform: none; \}/);
  });
});

/** The demo's audience site, after the venue has answered. */
async function site(width = 1280): Promise<WaveApp> {
  const demo = new DemoAdminium();
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  app.setState({ width });
  app.world();
  await app.idle();
  return app;
}

async function page(app: WaveApp, skin: SkinId): Promise<string> {
  for (let i = 0; i < 5; i += 1) {
    renderVals(app);
    await app.idle();
  }
  return renderToStaticMarkup(
    <WornSkin.Provider value={skin}>
      <AudienceView v={renderVals(app)} />
    </WornSkin.Provider>,
  );
}

/** The page's controls, in order: what a keyboard reaches, by role and name. */
const controls = (html: string) => [...html.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/g)].map((m) => `${m[1]}:${m[3]!.replace(/<[^>]+>/g, "").trim()}`);

describe("What's on in each skin (server-drawn from the demo's venue)", () => {
  it("draws the venue's own when it chose none", async () => {
    const html = await page(await site(), "venue");
    expect(html).not.toContain("sk-hdr");
  });

  for (const id of BUILT_IN) {
    it(`${id}: draws its own header, hero, lists, cards and footer, with the page's anchors and the hero's date for a reader`, async () => {
      const html = await page(await site(), id);
      for (const part of ["sk-hdr", "sk-hero", "sk-sec", "sk-show", "sk-foot", "sk-kindf", "sk-seg", "sk-fest"]) expect(html, part).toContain(part);
      for (const anchor of ['id="hero-h"', 'id="wk-h"', 'id="soon-h"', 'id="cu-h"', 'id="ja-h"']) expect(html, anchor).toContain(anchor);
      expect(html).toMatch(/class="sk-mono sk-hero-when">[^<]*Tue 28 Jul[^<]*Doors[^<]*on stage[^<]*</);
      // The date block is decoration; a show card's date is said in its own words.
      expect(html).toMatch(/class="sk-mono sk-hero-date" aria-hidden="true"/);
      expect(html).toMatch(/class="sk-mono sk-show-when">/);
    });
  }

  it("keeps the same controls, words and order under every skin: the filters, the switches, the festival band, the cards' presses", async () => {
    const app = await site();
    const NAMES = new Set(["All", "Gigs", "Club nights", "Comedy", "Talks & workshops", "All ages", "No charge", "All rooms", "Main Hall", "The Annex", "List", "Calendar", "Remind me", "Get tickets", "About the night"]);
    const pick = (html: string) => controls(html).map((c) => (/See the timetable$/.test(c) ? "button:festival band" : c)).filter((c) => c === "button:festival band" || NAMES.has(c.slice(c.indexOf(":") + 1).replace("&amp;", "&")));
    const venue = pick(await page(app, "venue"));
    expect(venue.length).toBeGreaterThan(14);
    for (const id of BUILT_IN) expect(pick(await page(app, id)), id).toEqual(venue);
  });

  it("draws the phone's tab bar with the skin's classes, the same tabs", async () => {
    const app = await site(390);
    const venue = await page(app, "venue");
    const skinned = await page(app, "afterhours");
    const tabs = (html: string) => /<nav aria-label="Main"[^>]*>[\s\S]*?<\/nav>(?![\s\S]*<nav aria-label="Main")/.exec(html)?.[0].replace(/<[^>]+>/g, "|").split("|").filter((x) => x.trim() !== "") ?? [];
    expect(skinned).toContain('class="sk-tabs"');
    expect(tabs(skinned)).toEqual(tabs(venue));
  });

  it("draws a few-left show's own words on Poster's sticker, and only there", async () => {
    const app = await site();
    const html = await page(app, "poster");
    const stickers = [...html.matchAll(/<span class="sk-sticker" aria-hidden="true">([^<]*)<\/span>/g)].map((m) => m[1]);
    const few = [...html.matchAll(/data-word="few-left"/g)].length;
    expect(stickers.length).toBe(few);
  });
});

describe("the settings' choice", () => {
  it("offers the venue's own and the three skins, each named, empty being the venue's", () => {
    const settings = TABLES.find((t) => t.ref === "settings")!;
    const column = settings.columns.find((c) => c.ref === "skin")!;
    expect(column.type).toBe("enum");
    expect(column.enum).toEqual([...SKIN_IDS]);
    expect(column.nullable).toBe(true);
    expect(SETTINGS_SELECT).toContain("skin");
  });
});
