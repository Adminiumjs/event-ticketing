/**
 * The screens' words, in the reader's language.
 *
 * A screen writes its sentence in English — the English IS the key in the
 * source, so the source reads as the page does — and `tr()` hands back the
 * reader's words for it: what the people running the server wrote for it in
 * that language (`served.ts`), else the app's own translation
 * (`translations/`, through `words.ts`), else the English. A locked sentence
 * (the newsletter tick) takes no change in a language the app ships.
 * `{name}` placeholders are filled from `params`; a message with `|` variants
 * is a plural, its variant picked by `Intl.PluralRules` for `params.n`, in the
 * category order of the language the words are written in (`pluralOrder`).
 * Whole sentences only: a sentence is never built from translated pieces.
 */
import { DEFAULT_LOCALE, isLocaleTag, isShippedTag, type LocaleTag } from "./locales.ts";
import { changedNow } from "./served.ts";
import { idOf, isLocked, shippedWord } from "./words.ts";

/** CLDR's plural categories, in the order `|` variants are written. */
const CLDR_ORDER: Intl.LDMLPluralRule[] = ["zero", "one", "two", "few", "many", "other"];

/** A language's plural categories, in the order its `|` variants are written; `other` alone for a tag `Intl` cannot read. */
export function pluralOrder(tag: string): Intl.LDMLPluralRule[] {
  try {
    const categories = new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
    return CLDR_ORDER.filter((category) => categories.includes(category));
  } catch {
    return ["other"];
  }
}

const rules = new Map<string, Intl.PluralRules | null>();

/** One plural variant of `raw` for `n`, in `tag`'s category order. */
export function pluralForm(raw: string, n: number, tag: string): string {
  const variants = raw.split("|");
  let pr = rules.get(tag);
  if (pr === undefined) {
    try {
      pr = new Intl.PluralRules(tag);
    } catch {
      pr = null;
    }
    rules.set(tag, pr);
  }
  const at = pr === null ? -1 : pluralOrder(tag).indexOf(pr.select(n));
  return variants[at < 0 ? variants.length - 1 : Math.min(at, variants.length - 1)]!;
}

let current: LocaleTag = DEFAULT_LOCALE;

export function setLocale(tag: string): void {
  current = isLocaleTag(tag) ? tag : DEFAULT_LOCALE;
}

export function locale(): LocaleTag {
  return current;
}

/**
 * A sentence's words in one language, and the language they are written in (its plural forms are that language's):
 * the changed word, the shipped one, else the English.
 */
export function lookUp(en: string, tag: LocaleTag): { raw: string; tag: LocaleTag } {
  const id = idOf(en);
  if (id === undefined) return { raw: en, tag: DEFAULT_LOCALE };
  const edited = isShippedTag(tag) && isLocked(id) ? undefined : changedNow(tag)?.screens[id];
  if (edited !== undefined && edited !== "") return { raw: edited, tag };
  const own = shippedWord(tag, id);
  if (own !== undefined && own !== "") return { raw: own, tag };
  return { raw: en, tag: DEFAULT_LOCALE };
}

/** The reader's words for an English sentence, its `{placeholders}` filled. */
export function tr(en: string, params?: Record<string, string | number>): string {
  const found = lookUp(en, current);
  let raw = found.raw;
  if (raw.includes("|") && params !== undefined && typeof params["n"] === "number") raw = pluralForm(raw, params["n"], found.tag);
  if (params === undefined) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/**
 * The legal kit's words written on the server for the page's language (by the kit's ids), for `kitWordsIn`: empty
 * in the kit's own languages, where its words are locked, and wherever nobody wrote any.
 */
export const legalWritten = (tag: LocaleTag = current): Readonly<Record<string, string>> => changedNow(tag)?.legal ?? {};

/** A sentence translated where it is drawn (a view's `trx`), marked so the catalog finds it. */
export const key = (en: string): string => en;
