/**
 * The law's fixed lines are the legal kit's, locked per contract kind: the "no right of withdrawal" line of an event on a set date, the
 * early-start request and the contract button's words, in every language, never a translation file's. The model
 * withdrawal form stays the app's own (the Annex's French title, no 示範). Product research, not legal advice.
 */
import { BUTTON_WORDS, EARLY_START_REQUEST, MODEL_FORM as KIT_MODEL_FORM, NO_WITHDRAWAL as KIT_NO_WITHDRAWAL } from "@adminiumjs/legal-kit";
import { describe, expect, it } from "vitest";

import { LOCALES } from "../manifest/labels.ts";
import { EARLY_START, MODEL_FORM, NO_WITHDRAWAL } from "./texts.ts";

describe("the law's fixed lines", () => {
  it("say there is no right of withdrawal in the legal kit's words, ended as 0.2.7 ended them", () => {
    for (const tag of LOCALES) expect(NO_WITHDRAWAL[tag].startsWith(KIT_NO_WITHDRAWAL[tag].eventSetDate)).toBe(true);
    // The words 0.2.7 showed, held literally.
    expect(NO_WITHDRAWAL["en-US"]).toBe("No right of withdrawal: an event on a set date.");
    expect(NO_WITHDRAWAL["de-DE"]).toBe("Kein Widerrufsrecht: eine Veranstaltung an einem festen Termin.");
    expect(NO_WITHDRAWAL["zh-CN"]).toBe("不享有撤销权：指定日期的活动。");
  });

  it("ask for the early start in the legal kit's words", () => {
    for (const tag of LOCALES) expect(EARLY_START[tag]).toBe(EARLY_START_REQUEST[tag]);
  });

  it("keep the app's own model form, which differs from the kit's only in its French and Traditional Chinese titles", () => {
    for (const tag of LOCALES) {
      const { title, translation, ...rest } = MODEL_FORM[tag];
      const { title: kitTitle, translation: kitTranslation, ...kit } = KIT_MODEL_FORM[tag];
      expect(rest).toEqual(kit);
      if (tag !== "fr-FR" && tag !== "zh-TW") expect([title, translation]).toEqual([kitTitle, kitTranslation]);
    }
    expect(MODEL_FORM["fr-FR"].title).toBe("Modèle de formulaire de rétractation");
    expect(JSON.stringify(MODEL_FORM["zh-TW"])).not.toContain("示範");
  });

  it("never put an amount in the contract button's words", () => {
    for (const tag of LOCALES) expect(BUTTON_WORDS[tag].order).not.toMatch(/\d|\{/);
  });
});
