/**
 * The sidebar's words (`surface.json`): the screens' own sentences in every
 * language, read from `translations/` at build time — only the Vite config
 * imports this, so no bundle carries it.
 */
import { folderLanguages, sentenceWords } from "./folderWords.ts";

/** The keys' words in all eight languages (the brand stays as it is written). */
export function surfaceWords(keys: readonly string[]): Record<string, Record<string, string>> {
  return Object.fromEntries(
    folderLanguages().map((tag) => {
      const words = tag === "en-US" ? {} : sentenceWords(tag);
      return [tag, Object.fromEntries(keys.map((k) => [k, words[k] ?? k]))];
    }),
  );
}
