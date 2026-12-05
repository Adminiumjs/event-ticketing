/**
 * The Skin pane's draft, without drawing: read from the row, every field a
 * change, what can't be saved named, what "Make it live" writes (only what
 * changed, only what the install's row has), what Preview hands an audience
 * tab.
 */
import { describe, expect, it } from "vitest";

import { changedParts, columnsOf, draftOf, hasProblems, previewOf, problemsOf, saveOf, takes, withSkin, type SkinDraft } from "./skinDraft.ts";
import { THEME_COLUMNS } from "./theme.ts";

/** A settings row as an updated install has it: every column there, empty. */
const ROW: Record<string, unknown> = { id: 1, venue_name: "Waveform", skin: null, tagline: null, ...Object.fromEntries(THEME_COLUMNS.map((c) => [c, null])) };
const ALL = takes(ROW);

const edit = (patch: Partial<SkinDraft>, from = draftOf(ROW)): SkinDraft => ({ ...from, ...patch });

describe("the draft", () => {
  it("reads an empty row as the skin's own, nothing changed and nothing to fix", () => {
    const d = draftOf(ROW);
    expect([d.skin, d.tagline, d.shape, d.headingFace, d.annOn, d.annLinkKind, d.contact, d.links]).toEqual(["venue", "", "", "", true, "", [], []]);
    expect(d.sections.map((s) => s.section)).toEqual(["hero", "week", "festival", "soon", "coming", "announced"]);
    expect(changedParts(d, d)).toEqual([]);
    expect(hasProblems(problemsOf(d))).toBe(false);
    expect(saveOf(d, d, ALL)).toEqual({});
  });

  it("reads what was saved back as it was typed", () => {
    const row = { ...ROW, skin: "afterhours", tagline: "Live under the old mill", accent: "#7a2e1f", shape: "round", heading_face: "unbounded", home_sections: "soon,-festival", announcement_on: false, announcement_text: "Closed for a private night Saturday", announcement_link: "https://venue.example/x", announcement_link_label: "Why", footer_contact: "A\nB", footer_links: "Instagram https://instagram.com/waveform" };
    const d = draftOf(row);
    expect([d.skin, d.tagline, d.colours.accent.light, d.shape, d.headingFace, d.annOn, d.annLinkKind, d.annAddress, d.contact, d.links]).toEqual(["afterhours", "Live under the old mill", "#7a2e1f", "round", "unbounded", false, "address", "https://venue.example/x", ["A", "B"], [{ network: "Instagram", url: "https://instagram.com/waveform" }]]);
    expect(d.sections.filter((s) => !s.shown).map((s) => s.section)).toEqual(["festival"]);
    expect(draftOf({ ...ROW, announcement_link: "getting-there" }).annLinkKind).toBe("getting-there");
    // The draft writes back exactly what was saved: nothing changes on a save of nothing.
    expect(saveOf(d, draftOf(row), ALL)).toEqual({});
  });
});

describe("every field marks the pane changed", () => {
  const base = draftOf(ROW);
  const cases: [string, Partial<SkinDraft>][] = [
    ["skin", { skin: "editorial" }],
    ["tagline", { tagline: "Live music" }],
    ["colours", { colours: { ...base.colours, bg: { light: "#fff8e6", dark: "" } } }],
    ["colours", { colours: { ...base.colours, accent: { light: "not a colour", dark: "" } } }],
    ["faces", { headingFace: "serif" }],
    ["shape", { shape: "square" }],
    ["sections", { sections: [...base.sections].reverse() }],
    ["sections", { sections: base.sections.map((s) => (s.section === "festival" ? { ...s, shown: false } : s)) }],
    ["announcement", { annOn: false }],
    ["announcement", { annText: "Hello" }],
    ["announcement", { annLinkKind: "address", annAddress: "javascript:x" }],
    ["announcement", { annLabel: "Words" }],
    ["footer", { contact: ["Ring the bell"] }],
    ["footer", { links: [{ network: "Instagram", url: "" }] }],
  ];
  for (const [part, patch] of cases) it(`${part}: ${JSON.stringify(patch).slice(0, 60)}`, () => expect(changedParts(edit(patch), base)).toEqual([part]));
});

describe("what can't be saved", () => {
  it("names a colour that is no hex, an announcement address or words that are missing, a footer link that is no https:", () => {
    const base = draftOf(ROW);
    const p = problemsOf(edit({ colours: { ...base.colours, surface: { light: "#ffffff", dark: "blue" } }, annLinkKind: "address", annAddress: "http://venue.example", links: [{ network: "Instagram", url: "instagram.com/waveform" }, { network: "Facebook", url: "https://facebook.com/waveform" }] }));
    expect(p).toEqual({ colours: [{ colour: "surface", theme: "dark" }], annAddress: true, annLabel: false, links: [0] });
    expect(problemsOf(edit({ annLinkKind: "festival" })).annLabel).toBe(true);
    expect(problemsOf(edit({ annLinkKind: "festival", annLabel: "The festival" })).annLabel).toBe(false);
    expect(problemsOf(edit({ annLinkKind: "address", annAddress: "mailto:box@venue.example", annLabel: "Write" }))).toEqual({ colours: [], annAddress: false, annLabel: false, links: [] });
    // A short hex is a colour; an empty dark value is the skin's own.
    expect(problemsOf(edit({ colours: { ...base.colours, accent: { light: "#0a0", dark: "" } } })).colours).toEqual([]);
  });
});

describe("Make it live", () => {
  it("writes only what changed, as the columns keep it", () => {
    const base = draftOf(ROW);
    const d = edit({ skin: "poster", tagline: "  Live  music ", colours: { ...base.colours, accent: { light: "#0D9488", dark: "" } }, shape: "round", sections: [...base.sections].reverse(), annText: " Summer  passes ", annLinkKind: "festival", annLabel: "The festival", contact: ["  +1 555 0142 ", ""], links: [{ network: "Instagram", url: "https://instagram.com/waveform" }] });
    expect(saveOf(d, base, ALL)).toEqual({
      skin: "poster",
      tagline: "Live music",
      accent: "#0d9488",
      shape: "round",
      home_sections: "announced,coming,soon,festival,week,hero",
      announcement_text: "Summer passes",
      announcement_link: "festival",
      announcement_link_label: "The festival",
      footer_contact: "+1 555 0142",
      footer_links: "Instagram https://instagram.com/waveform",
    });
  });

  it("writes nothing the install's row does not have", () => {
    // An install on 0.2.7: none of the look's columns (the tagline, the accent pair and the skin came after).
    const old = { id: 1, venue_name: "Waveform" };
    expect(takes(old).size).toBe(0);
    // One that has the line, the accent pair and the skin but not the theme: only those are written.
    const mid = { ...old, skin: null, tagline: null, accent: null, accent_dark: null };
    const cols = takes(mid);
    expect([...cols].sort()).toEqual(["accent", "accent_dark", "skin", "tagline"]);
    const base = draftOf(mid);
    expect(saveOf(edit({ skin: "afterhours", shape: "round", annText: "Hi", colours: { ...base.colours, accent: { light: "#ff6600", dark: "" } } }, base), base, cols)).toEqual({ skin: "afterhours", accent: "#ff6600" });
  });

  it("switches a face the new skin doesn't offer back to its own", () => {
    const d = withSkin(edit({ skin: "afterhours", headingFace: "unbounded", textFace: "inter-tight" }), "editorial");
    expect([d.headingFace, d.textFace]).toEqual(["", ""]);
    expect(withSkin(edit({ headingFace: "serif" }), "poster").headingFace).toBe("serif");
    // A heading-only face is never the text.
    expect(columnsOf(edit({ skin: "afterhours", textFace: "unbounded" }))["text_face"]).toBeNull();
  });
});

describe("Preview", () => {
  it("hands the audience tab every column the install has, as the draft stands", () => {
    const base = draftOf(ROW);
    const values = previewOf(edit({ skin: "afterhours", annText: "Open late Thursday" }), ALL);
    expect(Object.keys(values.settings).sort()).toEqual(["skin", "tagline", ...THEME_COLUMNS].sort());
    expect(values.settings["skin"]).toBe("afterhours");
    expect(values.settings["announcement_text"]).toBe("Open late Thursday");
    expect(values.lists).toEqual({});
    expect(Object.keys(previewOf(base, takes({ skin: null })).settings)).toEqual(["skin"]);
    expect(columnsOf(base)["skin"]).toBeNull();
  });
});
