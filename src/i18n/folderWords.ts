/**
 * The screens' words by sentence, read from `translations/` on disk: for the
 * build (`surface.json`'s sidebar words, the newsletter tick's wording in the
 * manifest), the tests and the scripts. Node only: no bundle carries it (the
 * screens read the folder through `words.ts`).
 *
 * The folder keys each sentence by an id in one of three parts; its English
 * file says which sentence each id is. Read backwards here, so a caller asks
 * by the sentence, as the screens do.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The parts that hold the screens' words. */
export const SCREEN_PARTS = ["staff", "customer", "shared"] as const;
export type ScreenPart = (typeof SCREEN_PARTS)[number];

/** The app's root: two folders up from this file, or the working folder where this module has no file address (a browser-like test). */
function appRoot(): string {
  try {
    return fileURLToPath(new URL("../..", import.meta.url));
  } catch {
    return process.cwd();
  }
}

const ROOT = appRoot();

/** One part's words in one language, `{ id: text }`; empty when there is no file. */
export function partWords(part: ScreenPart, tag: string, root = ROOT): Record<string, string> {
  try {
    return JSON.parse(readFileSync(join(root, "translations", part, `${tag}.json`), "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}

/** The languages the folder ships, English first (`index.json`). */
export function folderLanguages(root = ROOT): string[] {
  return (JSON.parse(readFileSync(join(root, "translations", "index.json"), "utf8")) as { languages: string[] }).languages;
}

/** Each sentence's id and part: `Map<sentence, { id, part }>`. */
export function sentenceIds(root = ROOT): Map<string, { id: string; part: ScreenPart }> {
  const out = new Map<string, { id: string; part: ScreenPart }>();
  for (const part of SCREEN_PARTS) for (const [id, sentence] of Object.entries(partWords(part, "en-US", root))) out.set(sentence, { id, part });
  return out;
}

/** Every sentence's words in one language, `{ sentence: text }`: the ones that language has (English: every sentence). */
export function sentenceWords(tag: string, root = ROOT): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of SCREEN_PARTS) {
    const own = partWords(part, tag, root);
    for (const [id, sentence] of Object.entries(partWords(part, "en-US", root))) if (id in own) out[sentence] = own[id]!;
  }
  return out;
}
