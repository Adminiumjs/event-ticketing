/**
 * THIS APP'S `translations/` FOLDER, READ AS ADMINIUM READS IT.
 *
 * The app keeps every word it shows in `translations/` (`adminium-translations/1`:
 * `index.json`, then `<part>/<tag>.json`). A server takes a package's words only
 * when its reader finds no error in the folder; this runs that reader on every
 * test run, through the kit's check, so a word that would be refused at install
 * is refused here first. A warning is not let in either: each one is a word
 * that shows wrong.
 *
 * The reader is the server's own (`apps/server/src/translations/folder.ts`),
 * which is on no registry, so `../testing/translations-folder.ts` is a copy of
 * it, byte for byte, and the check runs on every machine with it. The last
 * block holds the copy to the server's file in the engine checkout the kit's
 * `engineRoot` finds (`ADMINIUM_REPO`, or `../adminium`); in CI
 * (`ADMINIUM_REQUIRE_VALIDATOR=true`) finding none fails.
 *
 * The folder is also what `adminium-app words` writes: each screen
 * sentence under its id, in its part by where it is drawn (the audience's
 * pages `customer`, the box office and the door `staff`, anything both draw
 * `shared`), and a second run changes nothing.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { checkTranslationsFolder, diskReader, drift, engineRoot, ENGINE_FOLDER_READER, plan, type FolderReader, type WordsConfig } from "@adminiumjs/app-kit/words";
import { describe, expect, it } from "vitest";

// @ts-expect-error — a build script, plain JavaScript with no types of its own.
import config from "../../scripts/words/config.mjs";
import { TICK_SENTENCES } from "../manifest/people.ts";
import * as reader from "../testing/translations-folder.ts";
import { sentenceIds } from "./folderWords.ts";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const diskRead = () => reader.readTranslationsFolder(diskReader(ROOT));

describe("translations/", () => {
  it("is a folder the server takes: no error, no warning, no file nothing reads", async () => {
    const check = await checkTranslationsFolder(ROOT, reader as unknown as FolderReader);
    expect(check.result.folder, check.said.join("\n")).not.toBeNull();
    expect(check.said).toEqual([]);
  });

  it("has every part, in the eight languages, none of them partial, with `|` plural forms", async () => {
    const { folder } = await diskRead();
    expect(folder?.index.parts).toEqual(["staff", "customer", "shared", "manifest"]);
    expect(folder?.index.languages).toEqual(["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"]);
    expect(folder?.index.partial).toEqual([]);
    expect(folder?.index.plural).toBe("pipe");
  });

  it("locks the newsletter tick and the line under it, which the consent log keeps as shipped with each yes", async () => {
    const { folder } = await diskRead();
    const ids = sentenceIds(ROOT);
    expect(folder?.index.locked).toEqual(TICK_SENTENCES.map((sentence) => ids.get(sentence)?.id));
    // In the audience's part, so it is what the checkout shows.
    for (const sentence of TICK_SENTENCES) expect(ids.get(sentence)?.part, sentence).toBe("customer");
    expect((config as { screens: { locked: string[] } }).screens.locked).toEqual([...TICK_SENTENCES]);
  });

  it("is what `adminium-app words` writes: each sentence in its part, and a second run changes nothing", async () => {
    const { files } = await plan(ROOT, config as WordsConfig);
    expect(drift(ROOT, files), "run `npm run words`").toEqual([]);
  });
});

describe("the reader is the server's own", () => {
  // Throws on an ADMINIUM_REPO that is no checkout, and in CI on none found.
  const engine = engineRoot(ROOT, process.env);

  it.skipIf(engine === null)("byte for byte (the engine checkout ADMINIUM_REPO names, or ../adminium)", () => {
    expect(readFileSync(new URL("../testing/translations-folder.ts", import.meta.url), "utf8")).toBe(readFileSync(join(engine as string, ENGINE_FOLDER_READER), "utf8"));
  });
});
