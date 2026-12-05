/**
 * The owner's theme layer as the settings row keeps it: read the same way for a
 * saved row, a preview's values and a row a release behind (no column at all).
 */
import { describe, expect, it } from "vitest";

import { buildManifest } from "../manifest/build.ts";
import { SETTINGS_SELECT } from "../manifest/public.ts";
import { announcementOf, announcementTarget, contactLinesOf, footerLinksOf, footerLinksText, HOME_SECTIONS, ownerThemeOf, PREVIEW_COLUMNS, sectionsOf, sectionsText, shownSections, socialTarget, THEME_COLUMNS } from "./theme.ts";

describe("the theme layer's columns", () => {
  it("are settings columns, every one empty by default and served to the audience site", () => {
    const manifest = buildManifest() as { requiredSchema: { tables: { ref: string; columns: { ref: string; nullable?: boolean; default?: unknown; label?: Record<string, string> }[] }[] } };
    const settings = manifest.requiredSchema.tables.find((t) => t.ref === "settings")!.columns;
    for (const column of THEME_COLUMNS) {
      const col = settings.find((c) => c.ref === column);
      expect(col, column).toBeDefined();
      expect([col!.nullable, col!.default], column).toEqual([true, undefined]);
      // Readable in all eight languages.
      expect(Object.keys(col!.label ?? {}).sort(), column).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
      expect(SETTINGS_SELECT, column).toContain(column);
    }
    // A preview carries the skin, the line under the name and every column of the theme layer, and nothing else.
    expect([...PREVIEW_COLUMNS].sort()).toEqual(["skin", "tagline", ...THEME_COLUMNS].sort());
  });
});

describe("a row a release behind", () => {
  it("reads as no theme at all", () => {
    expect(Object.values(ownerThemeOf({})).every((v) => v === null)).toBe(true);
    expect(shownSections(undefined)).toEqual([...HOME_SECTIONS]);
    expect(announcementOf({})).toBeNull();
    expect([contactLinesOf(undefined), footerLinksOf(undefined)]).toEqual([[], []]);
  });
});

describe("What's on's sections", () => {
  it("are every section once, in the owner's order, the rest after in the venue's", () => {
    expect(sectionsOf("soon,-festival,hero")).toEqual([
      { section: "soon", shown: true },
      { section: "festival", shown: false },
      { section: "hero", shown: true },
      { section: "week", shown: true },
      { section: "coming", shown: true },
      { section: "announced", shown: true },
    ]);
    expect(shownSections("soon,-festival,hero")).toEqual(["soon", "hero", "week", "coming", "announced"]);
    // Junk, repeats and unknown sections are left out.
    expect(shownSections(" hero , hero, -nope, <b>, -coming,,")).toEqual(["hero", "week", "festival", "soon", "announced"]);
  });

  it("are kept as a short line, or nothing while they are the venue's own", () => {
    expect(sectionsText(sectionsOf(""))).toBeNull();
    expect(sectionsText(sectionsOf("hero,week,festival,soon,coming,announced"))).toBeNull();
    expect(sectionsText(sectionsOf("soon,-festival"))).toBe("soon,-festival,hero,week,coming,announced");
    expect(sectionsOf(sectionsText(sectionsOf("coming,-hero"))!)).toEqual(sectionsOf("coming,-hero"));
  });
});

describe("the announcement", () => {
  it("is one line of the owner's words while written and not switched off", () => {
    expect(announcementOf({ announcement_text: "  Passes for\nthe summer  " })).toEqual({ text: "Passes for the summer", link: null });
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: false })).toBeNull();
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: 0 })).toBeNull();
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: 1 })).toEqual({ text: "Closed Monday", link: null });
    expect(announcementOf({ announcement_text: "   ", announcement_on: true })).toBeNull();
  });

  it("links one of the venue's pages, or an https: or mailto: address, with words, and nothing else", () => {
    const with_ = (link: string, label = "The festival") => announcementOf({ announcement_text: "Summer passes", announcement_link: link, announcement_link_label: label })?.link ?? null;
    expect(with_("festival")).toEqual({ label: "The festival", to: "festival" });
    expect(with_("https://venue.example/summer")).toEqual({ label: "The festival", to: "https://venue.example/summer" });
    expect(with_("mailto:box@venue.example")).toEqual({ label: "The festival", to: "mailto:box@venue.example" });
    // Never a rules screen's own step, a legal page, a show by its id, or anything that is no address.
    for (const bad of ["javascript:alert(1)", "//evil.example", "http://venue.example", "terms", "checkout", "confirm", "cancel", "show:12", "/festival", "data:text/html,x"]) expect(with_(bad), bad).toBeNull();
    expect(with_("festival", "  ")).toBeNull();
    for (const route of ["tickets", "getting-there", "accessibility", "policies"]) expect(announcementTarget(route)).toBe(route);
  });
});

describe("the footer's own lines", () => {
  it("keeps four contact lines, plain words each", () => {
    expect(contactLinesOf("14 Foundry Lane\n\n  Box office from noon   \nA\nB\nC")).toEqual(["14 Foundry Lane", "Box office from noon", "A", "B"]);
  });

  it("keeps a known network and an https: address per line, and nothing else", () => {
    const typed = ["Instagram https://instagram.com/venue", "Mastodon https://mastodon.social/@venue", "Facebook http://facebook.com/venue", "MySpace https://myspace.com/venue", "Pinterest javascript:alert(1)", "LinkedIn", "Instagram   https://instagram.com/second"].join("\n");
    expect(footerLinksOf(typed)).toEqual([
      { network: "Instagram", to: "https://instagram.com/venue" },
      { network: "Mastodon", to: "https://mastodon.social/@venue" },
      { network: "Instagram", to: "https://instagram.com/second" },
    ]);
    expect(socialTarget("mailto:a@b.example")).toBeNull();
    expect(footerLinksText([{ network: "Instagram", url: " https://instagram.com/venue " }, { network: "Facebook", url: "" }])).toBe("Instagram https://instagram.com/venue");
    expect(footerLinksText([])).toBeNull();
  });
});
