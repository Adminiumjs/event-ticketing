/**
 * The screens' words the app ships, read from `translations/`, and the ones
 * people changed on the server (`served.ts`), for `tr()`.
 *
 * A screen writes its sentence in English (`tr("Sold out")`), but Adminium
 * keys a word by an id, so the folder keeps each sentence under one
 * (`sold-out`) in three parts, `staff`, `customer` and `shared`, one file per
 * part and language; the English file says which sentence each id is, and is
 * read here backwards. A language's files are fetched when a reader picks it,
 * with the English beside them, all three parts (one screen may draw a word
 * filed under another side, as the box office's preview of an event page
 * does). English with nothing changed needs no file: the source is the English.
 *
 * Words people changed are read before the language is: a sentence changed in
 * English needs the English file to be found too.
 */
import index from "../../translations/index.json" with { type: "json" };
import { DEFAULT_LOCALE, isShippedTag } from "./locales.ts";
import { changedWords } from "./served.ts";

type Words = Record<string, string>;

const FILES = import.meta.glob<Words>("../../translations/{staff,customer,shared}/*.json", { import: "default" });
const PARTS = ["staff", "customer", "shared"] as const;

/** The shipped words by language: id → text, the three parts together. */
const SHIPPED = new Map<string, Words>();
/** English sentence → id, once the English is read. */
let ids: Map<string, string> | null = null;
/** Keys nobody may change on a server in a language the app ships (the newsletter tick and its line). */
const LOCKED: ReadonlySet<string> = new Set(index.locked);
const loading = new Map<string, Promise<void>>();

/** A shipped language's three parts, fetched once; a failed fetch is tried again the next time it is asked for. */
function shipped(tag: string): Promise<void> {
  if (SHIPPED.has(tag)) return Promise.resolve();
  let p = loading.get(tag);
  if (p === undefined) {
    p = Promise.all(PARTS.map((part) => FILES[`../../translations/${part}/${tag}.json`]?.() ?? Promise.resolve({}))).then(
      (parts) => {
        const words: Words = Object.assign({}, ...parts) as Words;
        SHIPPED.set(tag, words);
        if (tag === DEFAULT_LOCALE) ids = new Map(Object.entries(words).map(([id, sentence]) => [sentence, id]));
      },
      () => {
        loading.delete(tag);
      },
    );
    loading.set(tag, p);
  }
  return p;
}

/** A language's words, its own and the ones people changed there, fetched once; resolves when `tr()` can speak it. */
export async function loadWords(tag: string): Promise<void> {
  const changed = await changedWords(tag);
  const own = isShippedTag(tag) && tag !== DEFAULT_LOCALE;
  if (own || Object.keys(changed.screens).length > 0) await Promise.all([shipped(DEFAULT_LOCALE), ...(own ? [shipped(tag)] : [])]);
}

/** A sentence's id, once the English is read; undefined before, and for a sentence the folder does not have. */
export const idOf = (sentence: string): string | undefined => ids?.get(sentence);

/** The app's own word for an id in a language, if it ships one. */
export const shippedWord = (tag: string, id: string): string | undefined => SHIPPED.get(tag)?.[id];

/** Whether a key is locked: a change on the server is not shown in a language the app ships. */
export const isLocked = (id: string): boolean => LOCKED.has(id);
