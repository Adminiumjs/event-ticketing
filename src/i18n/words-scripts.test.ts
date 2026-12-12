/**
 * THE SCRIPTS THAT MOVE AN APP'S WORDS INTO ITS `translations/` FOLDER.
 *
 * `scripts/words/` reads each way an app has kept its words (area modules,
 * screens keyed by their English sentence, manifest labels keyed by English)
 * and writes the folder. What they must never
 * do is decide a word: two sources disagreeing stops them, a `|` word shows
 * the same form for every number it showed before, and a second run changes
 * nothing, before and after the old modules are gone. Each is held here on a
 * small app written for the test, so the scripts are trusted before they touch
 * a real one.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

// @ts-expect-error — build scripts, plain JavaScript with no types of their own.
import { drift, plan, write } from "../../scripts/words/convert.mjs";
// @ts-expect-error — as above.
import { inLanguageForms, pipeForms } from "../../scripts/words/pipe.mjs";
// @ts-expect-error — as above.
import { keyStarts, partsOf, sideOf } from "../../scripts/words/parts.mjs";
// @ts-expect-error — as above.
import { read as readStatus, statusFiles } from "../../scripts/words/status.mjs";
// @ts-expect-error — as above.
import { read as readAreas } from "../../scripts/words/area-modules.mjs";
// @ts-expect-error — as above.
import { read as readLabels } from "../../scripts/words/manifest-labels.mjs";
// @ts-expect-error — as above.
import { assignIds, idFor } from "../../scripts/words/sentence-keyed.mjs";
// @ts-expect-error — as above.
import { compare } from "../../scripts/words/compare.mjs";

const scratch = mkdtempSync(join(tmpdir(), "words-scripts-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function app(name: string, files: Record<string, string>): string {
  const dir = join(scratch, name);
  for (const [path, text] of Object.entries(files)) {
    const file = join(dir, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  }
  return dir;
}

const SIDES = { customer: ["src/diner/"], staff: ["src/kitchen/"] };

const CONFIG = {
  plural: "pipe",
  pluralOrder: { "en-US": ["one", "other"], "fr-FR": ["one", "other"], "cs-CZ": ["one", "few", "other"] },
  screens: { layout: "areas", dir: "src/i18n/strings", areas: ["shell", "shop"] },
  manifest: { layout: "english-keyed", modules: [{ file: "src/manifest/words.ts", name: "WORDS" }] },
  scan: { root: "src", skip: ["src/i18n", "src/manifest"] },
  sides: SIDES,
  status: { from: "src/i18n/review-status.json", what: { screens: "translations/ — the screens" } },
  locked: [],
  sensitive: [],
  accessibleNames: [],
};

const SHOP = {
  "src/i18n/strings/shell.ts": `export const shell = {
  "en-US": { "shell.title": "Shop", "shell.home": "Home" },
  "fr-FR": { "shell.title": "Boutique", "shell.home": "Accueil" },
  "cs-CZ": { "shell.home": "Domů", "shell.title": "Obchod" },
};\n`,
  "src/i18n/strings/shop.ts": `const EN = { "cart.items": "{count} item|{count} items", "cart.left": "{count} left|{count} left", "board.col.new": "New", "board.col.done": "Done", "unused.word": "Nobody" };
export const shop = {
  "en-US": EN,
  "fr-FR": { "cart.items": "{count} article|{count} articles", "cart.left": "Plus que {count}", "board.col.new": "Nouveau", "board.col.done": "Fait", "unused.word": "Personne" },
  "cs-CZ": { "cart.items": "{count} položka|{count} položky|{count} položek", "cart.left": "Zbývá {count}", "board.col.new": "Nové", "board.col.done": "Hotovo" },
};\n`,
  "src/manifest/words.ts": `export const WORDS = { "Orders": { "fr-FR": "Commandes", "cs-CZ": "Objednávky" } };\n`,
  "src/i18n/review-status.json": JSON.stringify({ note: "Drafts.", surfaces: { screens: "old place", emails: "emails.ts" }, languages: { "fr-FR": { screens: { reviewed: true, by: "Anne" }, emails: { reviewed: false, by: null } }, "cs-CZ": { screens: { reviewed: false, by: null }, emails: { reviewed: false, by: null } } } }),
  "src/diner/Cart.tsx": `t("cart.items"); t("cart.left"); t("shell.home");\n`,
  "src/kitchen/Board.tsx": 't(`board.col.${column}`); t("shell.home");\n',
  "src/app/Shell.tsx": `t("shell.title");\n`,
  "src/diner/Cart.test.tsx": `t("board.col.new");\n`,
};

describe("the parts: a key goes where it is shown", () => {
  it("tells a side's files by their paths, and any other file is both sides'", () => {
    expect(sideOf("src/diner/Cart.tsx", SIDES)).toBe("customer");
    expect(sideOf("src/kitchen/Board.tsx", SIDES)).toBe("staff");
    expect(sideOf("src/app/App.tsx", SIDES)).toBe("both");
  });

  it("reads the starts of keys a screen builds", () => {
    expect([...keyStarts('t(`track.step.${s}`); t("kitchen.col." + c); t(`plain`)')].sort()).toEqual(["kitchen.col.", "track.step."]);
  });

  it("files one side's keys there, both sides' and the unnamed in shared", () => {
    const keys = ["cart.items", "board.col.new", "shell.home", "shell.title", "unused.word"];
    const { part } = partsOf(keys, [
      { path: "src/diner/Cart.tsx", text: 't("cart.items"); t("shell.home")' },
      { path: "src/kitchen/Board.tsx", text: 't(`board.col.${c}`); t("shell.home")' },
      { path: "src/app/Shell.tsx", text: 't("shell.title")' },
    ], SIDES);
    expect(part).toEqual({ "cart.items": "customer", "board.col.new": "staff", "shell.home": "shared", "shell.title": "shared", "unused.word": "shared" });
  });
});

describe("plural forms: the language's own categories, each showing what it showed", () => {
  it("names the categories as Intl does", () => {
    expect(pipeForms("fr-FR")).toEqual(["one", "many", "other"]);
    expect(pipeForms("cs-CZ")).toEqual(["one", "few", "many", "other"]);
    expect(pipeForms("zh-CN")).toEqual(["other"]);
    expect(pipeForms("not a tag")).toEqual(["other"]);
  });

  it("gives a category the old table lacked the last form, and every category the one form a word had", () => {
    expect(inLanguageForms("{count} article|{count} articles", "{count} item|{count} items", "fr-FR", ["one", "other"])).toBe("{count} article|{count} articles|{count} articles");
    expect(inLanguageForms("Plus que {count}", "{count} left|{count} left", "fr-FR", ["one", "other"])).toBe("Plus que {count}|Plus que {count}|Plus que {count}");
    expect(inLanguageForms("a|b|c", "x|y", "cs-CZ", ["one", "few", "other"])).toBe("a|b|c|c");
    expect(inLanguageForms("Plain", "Plain", "cs-CZ", ["one", "few", "other"])).toBe("Plain");
    // Already in the language's forms: unchanged.
    expect(inLanguageForms("a|b|c|d", "x|y", "cs-CZ", pipeForms("cs-CZ"))).toBe("a|b|c|d");
  });
});

describe("the codemods never decide a word", () => {
  it("refuses two areas giving one key two texts", async () => {
    const dir = app("clash", {
      "src/i18n/strings/a.ts": `export const a = { "en-US": { "x.y": "One" } };\n`,
      "src/i18n/strings/b.ts": `export const b = { "en-US": { "x.y": "Two" } };\n`,
    });
    await expect(readAreas(dir, { dir: "src/i18n/strings", areas: ["a", "b"] })).rejects.toThrow('"x.y" is "One" in a, and "Two" here');
  });

  it("refuses a translated key the area's English does not have", async () => {
    const dir = app("stray", { "src/i18n/strings/a.ts": `export const a = { "en-US": { "x.y": "One" }, "de-DE": { "x.z": "Eins" } };\n` });
    await expect(readAreas(dir, { dir: "src/i18n/strings", areas: ["a"] })).rejects.toThrow('"x.z" (de-DE) is not in the area\'s English');
  });

  it("refuses two label modules translating one English two ways", async () => {
    const dir = app("labels", {
      "src/manifest/a.ts": `export const A = { "Name": { "cs-CZ": "Jméno" } };\n`,
      "src/manifest/b.ts": `export const B = { "Name": { "cs-CZ": "Název" } };\n`,
    });
    await expect(readLabels(dir, { modules: [{ file: "src/manifest/a.ts", name: "A" }, { file: "src/manifest/b.ts", name: "B" }] })).rejects.toThrow('"Name" (cs-CZ) is "Jméno" in an earlier module');
  });
});

describe("the review ledger, a file per language", () => {
  it("keeps the note, each surface's place, who read it, under `surfaces` (no part is called that)", () => {
    const files = statusFiles({ note: "Drafts.", surfaces: { screens: "old", legal: "texts.ts" }, languages: { "de-DE": { screens: { reviewed: true, by: "Jo" }, legal: { reviewed: false, by: null } } } }, { what: { screens: "translations/" } });
    expect(JSON.parse(files["translations/status/de-DE.json"])).toEqual({ note: "Drafts.", surfaces: { screens: { what: "translations/", reviewed: true, by: "Jo" }, legal: { what: "texts.ts", reviewed: false, by: null } } });
  });

  it("refuses a language that says nothing of a surface", () => {
    expect(() => statusFiles({ surfaces: { screens: "s", legal: "l" }, languages: { "de-DE": { screens: { reviewed: false, by: null } } } })).toThrow("nothing of de-DE's legal");
  });

  it("writes none for an app that kept no ledger (no `status` in its config)", () => {
    expect(readStatus("/nowhere", undefined)).toBeNull();
  });
});

describe("a whole app, converted", () => {
  const dir = app("shop", SHOP);

  it("writes the folder: the parts by side, the manifest by English, the plural forms, the partial language, the ledger", async () => {
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    write(dir, files);
    const read = (path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, unknown>;
    expect(read("index.json")).toMatchObject({ languages: ["en-US", "fr-FR", "cs-CZ"], partial: ["cs-CZ"], parts: ["staff", "customer", "shared", "manifest"], plural: "pipe" });
    expect(read("customer/en-US.json")).toEqual({ "cart.items": "{count} item|{count} items", "cart.left": "{count} left|{count} left" });
    expect(read("staff/en-US.json")).toEqual({ "board.col.new": "New", "board.col.done": "Done" });
    expect(read("shared/en-US.json")).toEqual({ "shell.title": "Shop", "shell.home": "Home", "unused.word": "Nobody" });
    // The English's order, whatever order a language's module wrote.
    expect(Object.keys(read("shared/cs-CZ.json"))).toEqual(["shell.title", "shell.home"]);
    expect(read("customer/fr-FR.json")).toEqual({ "cart.items": "{count} article|{count} articles|{count} articles", "cart.left": "Plus que {count}|Plus que {count}|Plus que {count}" });
    expect(read("customer/cs-CZ.json")["cart.items"]).toBe("{count} položka|{count} položky|{count} položek|{count} položek");
    expect(read("manifest/en-US.json")).toEqual({ Orders: "Orders" });
    expect(read("manifest/fr-FR.json")).toEqual({ Orders: "Commandes" });
    expect(read("status/fr-FR.json")).toEqual({ note: "Drafts.", surfaces: { screens: { what: "translations/ — the screens", reviewed: true, by: "Anne" }, emails: { what: "emails.ts", reviewed: false, by: null } } });
  });

  it("changes nothing on a second run", async () => {
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    expect(drift(dir, files)).toEqual([]);
  });

  it("is its own source once the old modules are gone, and still changes nothing", async () => {
    for (const path of ["src/i18n/strings", "src/manifest/words.ts", "src/i18n/review-status.json"]) rmSync(join(dir, path), { recursive: true });
    const { files, fromModules } = (await plan(dir, CONFIG)) as { files: Record<string, string>; fromModules: boolean };
    expect(fromModules).toBe(false);
    expect(drift(dir, files)).toEqual([]);
  });

  it("moves a key to shared when the other side starts showing it", async () => {
    writeFileSync(join(dir, "src/kitchen/Board.tsx"), 't(`board.col.${column}`); t("shell.home"); t("cart.items");\n');
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    expect(drift(dir, files)).toEqual(["translations/customer/cs-CZ.json", "translations/customer/en-US.json", "translations/customer/fr-FR.json", "translations/shared/cs-CZ.json", "translations/shared/en-US.json", "translations/shared/fr-FR.json"]);
    expect(Object.keys(JSON.parse(files["translations/shared/en-US.json"]!) as object)).toContain("cart.items");
  });
});

describe("an app whose parts follow its areas (`areaParts`)", () => {
  const dir = app("by-area", { ...SHOP, "src/i18n/review-status.json": SHOP["src/i18n/review-status.json"]! });
  const BY_AREA = { ...CONFIG, areaParts: { areas: { shell: "shared" }, other: "customer" } };

  it("files each key by the area it was written in, wherever it is named", async () => {
    const { files } = (await plan(dir, BY_AREA)) as { files: Record<string, string> };
    write(dir, files);
    const read = (path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, unknown>;
    expect(Object.keys(read("shared/en-US.json"))).toEqual(["shell.title", "shell.home"]);
    expect(Object.keys(read("customer/en-US.json"))).toEqual(["cart.items", "cart.left", "board.col.new", "board.col.done", "unused.word"]);
    expect(files["translations/staff/en-US.json"]).toBeUndefined();
  });

  it("keeps each key in its part once the old modules are gone, whoever names it, and changes nothing", async () => {
    for (const path of ["src/i18n/strings", "src/manifest/words.ts"]) rmSync(join(dir, path), { recursive: true });
    writeFileSync(join(dir, "src/kitchen/Board.tsx"), 't("cart.items");\n');
    const { files, fromModules } = (await plan(dir, BY_AREA)) as { files: Record<string, string>; fromModules: boolean };
    expect(fromModules).toBe(false);
    expect(drift(dir, files)).toEqual([]);
  });

  it("refuses an area sent to a part that is not a screen part", async () => {
    const other = app("by-area-wrong", SHOP);
    await expect(plan(other, { ...CONFIG, areaParts: { areas: { shell: "manifest" }, other: "staff" } })).rejects.toThrow(/not a screen part/);
  });
});

describe("the sentence is the key (layout `sentences`)", () => {
  it("makes an id of a sentence's English: lower case, plain letters, one `-` between words, cut at a word", () => {
    expect(idFor("Sold out")).toBe("sold-out");
    expect(idFor("Can't find {name}?")).toBe("cant-find-name");
    expect(idFor("{n} ticket|{n} tickets")).toBe("n-ticket-n-tickets");
    expect(idFor("Café — déjà vu")).toBe("cafe-deja-vu");
    expect(idFor("·")).toBe("sentence");
    const long = idFor("Send {amount} by bank transfer with the reference below. Your tickets appear once we've seen the payment.");
    expect(long.length).toBeLessThanOrEqual(64);
    expect(long.endsWith("-")).toBe(false);
  });

  it("gives sentences that make one id `-2`, `-3` by their English's order, never two ids that differ only by case", () => {
    const one = assignIds(["sold out", "Sold out.", "Sold out"]);
    const two = assignIds(["Sold out", "sold out", "Sold out."]);
    expect(one).toEqual({ "Sold out": "sold-out", "Sold out.": "sold-out-2", "sold out": "sold-out-3" });
    expect(two).toEqual(one);
  });

  it("keeps the id the folder has for a sentence, and makes one only for a new sentence", () => {
    expect(assignIds(["Sold out", "Sold out!"], { "Sold out": "gone" })).toEqual({ "Sold out": "gone", "Sold out!": "sold-out" });
    expect(() => assignIds(["A", "B"], { A: "x", B: "X" })).toThrow('Two sentences have the id "X"');
  });

  const LISTER = `import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
export function sentences(root) {
  const keys = new Map();
  for (const dir of ["src/diner", "src/kitchen", "src/app"]) {
    for (const name of readdirSync(join(root, dir))) {
      readFileSync(join(root, dir, name), "utf8").split("\\n").forEach((line, i) => {
        for (const m of line.matchAll(/tr\\("([^"]+)"/g)) keys.set(m[1], [...(keys.get(m[1]) ?? []), dir + "/" + name + ":" + String(i + 1)]);
      });
    }
  }
  return { keys, dynamic: [] };
}
`;
  const VENUE = {
    "src/i18n/sentences.mjs": LISTER,
    "src/i18n/wave/fr-FR.json": JSON.stringify({ "Sold out": "Complet", "{n} ticket|{n} tickets": "{n} billet|{n} billets", "Your order": "Votre commande", "Doors": "Portes", "sold out": "complet" }),
    "src/i18n/wave/cs-CZ.json": JSON.stringify({ "Sold out": "Vyprodáno", "{n} ticket|{n} tickets": "{n} vstupenka|{n} vstupenky|{n} vstupenek", "Your order": "Vaše objednávka", "Doors": "Vstup" }),
    "src/manifest/words.ts": `export const WORDS = { "People": { "fr-FR": "Personnes", "cs-CZ": "Lidé" }, "people": { "fr-FR": "personnes", "cs-CZ": "lidí" } };\n`,
    "src/diner/Order.tsx": `tr("Your order"); tr("{n} ticket|{n} tickets", { n }); tr("Sold out");\n`,
    "src/kitchen/Door.tsx": `tr("Doors"); tr("Sold out"); tr("sold out");\n`,
    "src/app/Shell.tsx": `tr("Sold out");\n`,
  };
  const SENTENCES = {
    ...CONFIG,
    screens: { layout: "sentences", dir: "src/i18n/wave", scan: { module: "src/i18n/sentences.mjs", name: "sentences" }, sides: SIDES, locked: ["Your order"] },
    manifest: { layout: "english-keyed", modules: [{ file: "src/manifest/words.ts", name: "WORDS" }], places: { people: "part:tonight" } },
    status: undefined,
  };
  const dir = app("venue", VENUE);

  it("writes each sentence under its id, in the part of the files that draw it, the English saying which sentence it is", async () => {
    const { files } = (await plan(dir, SENTENCES)) as { files: Record<string, string> };
    write(dir, files);
    const read = (path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, unknown>;
    expect(read("customer/en-US.json")).toEqual({ "your-order": "Your order", "n-ticket-n-tickets": "{n} ticket|{n} tickets" });
    expect(read("staff/en-US.json")).toEqual({ doors: "Doors", "sold-out-2": "sold out" });
    expect(read("shared/en-US.json")).toEqual({ "sold-out": "Sold out" });
    expect(read("customer/fr-FR.json")).toEqual({ "your-order": "Votre commande", "n-ticket-n-tickets": "{n} billet|{n} billets|{n} billets" });
    // cs-CZ has no "sold out": the language is partial.
    expect(read("index.json")).toMatchObject({ partial: ["cs-CZ"], locked: ["your-order"] });
    // A label whose English differs from another's only by case is keyed by where it sits.
    expect(read("manifest/en-US.json")).toEqual({ People: "People", "people#part:tonight": "people" });
    expect(await compare(dir, SENTENCES)).toEqual([]);
  });

  it("finds a changed word, sentence by sentence, before the old files are gone", async () => {
    const file = join(dir, "translations/shared/fr-FR.json");
    writeFileSync(file, JSON.stringify({ "sold-out": "Épuisé" }));
    expect(await compare(dir, SENTENCES)).toEqual(['fr-FR "Sold out": was "Complet", is "Épuisé".']);
    const { files } = (await plan(dir, SENTENCES)) as { files: Record<string, string> };
    write(dir, files);
  });

  it("refuses a sentence a language file has and no screen draws", async () => {
    const other = app("venue-stray", { ...VENUE, "src/i18n/wave/de-DE.json": JSON.stringify({ "Closed": "Geschlossen" }) });
    await expect(plan(other, SENTENCES)).rejects.toThrow(/de-DE.json has sentences no screen draws:\n {2}Closed/);
  });

  it("is its own source once the old files are gone: the same ids, and nothing changes", async () => {
    for (const path of ["src/i18n/wave", "src/manifest/words.ts"]) rmSync(join(dir, path), { recursive: true });
    const { files, fromModules } = (await plan(dir, SENTENCES)) as { files: Record<string, string>; fromModules: boolean };
    expect(fromModules).toBe(false);
    expect(drift(dir, files)).toEqual([]);
  });

  it("adds a sentence a screen starts drawing in English, drops one no screen draws, and moves one the other side draws", async () => {
    writeFileSync(join(dir, "src/kitchen/Door.tsx"), `tr("Doors"); tr("Sold out"); tr("Your order"); tr("Doors open");\n`);
    const { files } = (await plan(dir, SENTENCES)) as { files: Record<string, string> };
    const read = (path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, unknown>;
    expect(read("staff/en-US.json")).toEqual({ doors: "Doors", "doors-open": "Doors open" });
    expect(read("shared/en-US.json")).toEqual({ "your-order": "Your order", "sold-out": "Sold out" });
    expect(read("shared/fr-FR.json")).toEqual({ "your-order": "Votre commande", "sold-out": "Complet" });
    expect(Object.keys(read("staff/fr-FR.json"))).toEqual(["doors"]);
    expect(read("index.json")).toMatchObject({ partial: ["fr-FR", "cs-CZ"], locked: ["your-order"] });
  });
});
