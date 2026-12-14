/**
 * THIS APP'S OWN WORDS READER: THE SCREENS' SENTENCES (`scripts/words/sentence-keyed.mjs`).
 *
 * The screens write their sentence in English (`tr("Sold out")`), and the
 * reader gives each an id, files it by the side whose files draw it, and hands
 * it to the kit's `adminium-app words`, which writes the folder. What it must
 * never do is decide a word: a sentence a language file has and no screen
 * draws stops it, and a second run changes nothing, before and after the old
 * files are gone. Held here on a small app written for the test. The folder's
 * writer, its plural forms and its parts are the kit's, and tested there.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { drift, plan, write, type WordsConfig } from "@adminiumjs/app-kit/words";
import { afterAll, describe, expect, it } from "vitest";

// @ts-expect-error — a build script, plain JavaScript with no types of its own.
import * as sentenceKeyed from "../../scripts/words/sentence-keyed.mjs";

const { assignIds, idFor } = sentenceKeyed as {
  assignIds: (sentences: string[], held?: Record<string, string>) => Record<string, string>;
  idFor: (english: string) => string;
};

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
    "src/diner/Order.tsx": `tr("Your order"); tr("{n} ticket|{n} tickets", { n }); tr("Sold out");\n`,
    "src/kitchen/Door.tsx": `tr("Doors"); tr("Sold out"); tr("sold out");\n`,
    "src/app/Shell.tsx": `tr("Sold out");\n`,
  };
  const SENTENCES = {
    plural: "pipe",
    pluralOrder: { "en-US": ["one", "other"], "fr-FR": ["one", "other"], "cs-CZ": ["one", "few", "other"] },
    screens: { layout: "sentences", read: sentenceKeyed.read, dir: "src/i18n/wave", scan: { module: "src/i18n/sentences.mjs", name: "sentences" }, sides: SIDES, locked: ["Your order"] },
    status: undefined,
    locked: [],
    sensitive: [],
    accessibleNames: [],
  } as unknown as WordsConfig;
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
  });

  it("refuses a sentence a language file has and no screen draws", async () => {
    const other = app("venue-stray", { ...VENUE, "src/i18n/wave/de-DE.json": JSON.stringify({ "Closed": "Geschlossen" }) });
    await expect(plan(other, SENTENCES)).rejects.toThrow(/de-DE.json has sentences no screen draws:\n {2}Closed/);
  });

  it("is its own source once the old files are gone: the same ids, and nothing changes", async () => {
    for (const path of ["src/i18n/wave"]) rmSync(join(dir, path), { recursive: true });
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
