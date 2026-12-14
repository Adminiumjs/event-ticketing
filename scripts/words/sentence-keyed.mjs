// SPDX-License-Identifier: AGPL-3.0-only
/**
 * CODEMOD (LAYOUT `sentences`): THE ENGLISH SENTENCE IS THE KEY.
 *
 * An app whose screens write each sentence in English where it is drawn,
 *
 *   tr("Sold out")    tr("{n} ticket|{n} tickets", { n })
 *
 * and keep every other language in one file per language, keyed by that
 * English, with no English file (the source is the English):
 *
 *   src/i18n/strings/wave/de-DE.json   { "Sold out": "Ausverkauft", … }
 *
 * Adminium keys a screen word by a dotted id of letters, digits, `_` and `-`,
 * at most 120 characters, never two that differ only by case. A sentence is
 * none of those, so each one takes an id made from its English (`sold-out`),
 * and the folder's English file says which sentence each id is. The screens
 * go on writing the sentence; the app's runtime finds its id in the English
 * file. An id is made once: after that the folder keeps it, so a word changed
 * on a server stays with its sentence.
 *
 * The sentences themselves are read from the source, the way the app's own
 * test lists them (the config names the module and its export, which takes
 * the app's root and returns `{ keys: Map<sentence, ["file:line", …]> }`).
 * That list is also where each sentence is drawn, which decides its part:
 * drawn only in customer files `customer`, only in staff files `staff`, else
 * `shared` (the kit's `sideOf`, with the config's `sides`).
 *
 * Before the folder: every language file's sentences must be ones the source
 * draws (a sentence a file has and no screen draws is an error, as is one
 * language giving one sentence two texts: JSON cannot). After it (the old
 * files gone) the folder is the source of the words: a sentence a screen
 * starts drawing is added in English, a sentence no screen draws any more is
 * dropped with its translations, and each sentence's part follows where it
 * is drawn now.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ENGLISH, PARTS, sideOf } from '@adminiumjs/app-kit/words';

const SCREEN_PARTS = PARTS.filter((part) => part !== 'manifest');

/** The longest id made from a sentence (Adminium takes 120; a short id reads better in a words file). */
export const ID_MAX = 64;

/**
 * The id a sentence's English makes: lower case, accents dropped, apostrophes
 * gone, every other run of anything but letters and digits one `-`, cut at a
 * `-` to at most `ID_MAX` characters. `"Can't find {name}?"` → `cant-find-name`.
 * A sentence of no letters or digits makes `sentence`.
 */
export function idFor(english) {
  const slug = english
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug === '') return 'sentence';
  if (slug.length <= ID_MAX) return slug;
  const cut = slug.slice(0, ID_MAX + 1);
  const at = cut.lastIndexOf('-');
  return (at > 0 ? cut.slice(0, at) : slug.slice(0, ID_MAX)).replace(/-+$/, '');
}

/**
 * Each sentence's id: the one `held` gives it (`{ english: id }`, the folder's),
 * else one made from its English. Ids are unique ignoring case. Sentences that
 * make the same id are taken in the order of their English (code points), the
 * first keeping it and the others `-2`, `-3`… so the ids depend only on the
 * set of sentences, not the order they are met in.
 */
export function assignIds(sentences, held = {}) {
  const out = {};
  const taken = new Set();
  for (const english of sentences) {
    const id = held[english];
    if (id === undefined) continue;
    if (taken.has(id.toLowerCase())) throw new Error(`Two sentences have the id "${id}" in translations/.`);
    taken.add(id.toLowerCase());
    out[english] = id;
  }
  const fresh = sentences.filter((english) => !(english in out)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const english of fresh) {
    const base = idFor(english);
    let id = base;
    for (let n = 2; taken.has(id.toLowerCase()); n += 1) id = `${base}-${String(n)}`;
    taken.add(id.toLowerCase());
    out[english] = id;
  }
  return out;
}

/** The sentences the source draws, and where: `Map<sentence, ["file:line", …]>`, from the app's own lister. */
export async function drawn(appDir, { module, name }) {
  const lister = (await import(pathToFileURL(join(appDir, module)).href))[name];
  if (typeof lister !== 'function') throw new Error(`${module} exports no function ${name}.`);
  const found = lister(appDir);
  if (!(found?.keys instanceof Map)) throw new Error(`${module}'s ${name} returned no map of sentences.`);
  if (Array.isArray(found.dynamic) && found.dynamic.length > 0) throw new Error(`Sentences built at run time, which no words file can hold:\n  ${found.dynamic.join('\n  ')}`);
  return found.keys;
}

/** The language files of the old layout, as `{ tag: { sentence: text } }`, or null once the folder is gone. */
export function readFiles(appDir, dir) {
  const root = join(appDir, dir);
  if (!existsSync(root)) return null;
  const out = {};
  for (const name of readdirSync(root).sort()) {
    if (!name.endsWith('.json')) continue;
    const tag = name.slice(0, -'.json'.length);
    if (tag === ENGLISH) throw new Error(`${dir}/${name}: the English is the source itself, and has no file in this layout.`);
    const own = JSON.parse(readFileSync(join(root, name), 'utf8'));
    for (const [sentence, text] of Object.entries(own)) if (typeof text !== 'string') throw new Error(`${dir}/${name}: "${sentence}" is not a string.`);
    out[tag] = own;
  }
  return out;
}

/** Each sentence's part, from the files that draw it. */
export function partsOfSentences(where, sides) {
  const part = {};
  for (const [sentence, at] of where) {
    const on = new Set(at.map((place) => sideOf(place.replace(/:\d+$/, '').split('\\').join('/'), sides)));
    part[sentence] = on.size === 1 && on.has('customer') ? 'customer' : on.size === 1 && on.has('staff') ? 'staff' : 'shared';
  }
  return part;
}

/** The folder's screen words by sentence: `{ english: id }` and `{ tag: { id: text } }`, all parts together. */
function folderSentences(folder) {
  const idOf = {};
  const words = {};
  for (const part of SCREEN_PARTS) {
    for (const [tag, own] of Object.entries(folder?.words[part] ?? {})) Object.assign((words[tag] ??= {}), own);
    for (const [id, english] of Object.entries(folder?.words[part]?.[ENGLISH] ?? {})) {
      if (english in idOf) throw new Error(`"${english}" is in translations/ twice, as "${idOf[english]}" and as "${id}".`);
      idOf[english] = id;
    }
  }
  return { idOf, words };
}

/**
 * The screens' words as `{ words: { tag: { id: text } }, part: { id: part }, old, locked, owns }`:
 * `old` is true when they were read from the old files (their `|` words still
 * in the old runtime's forms), false when from the folder. `locked` is the ids
 * of the sentences the config names in `locked`. Every screen word is a
 * sentence's, so the layout owns every key: one no screen draws is dropped,
 * never kept from the folder. The kit's `adminium-app words` calls it as the
 * layout's reader (`config.mjs`).
 */
export async function read(appDir, config, folder = null) {
  const where = await drawn(appDir, config.scan);
  const sentences = [...where.keys()];
  const files = readFiles(appDir, config.dir);
  const held = folder === null ? {} : folderSentences(folder);

  let order;
  let byTag;
  if (files !== null) {
    // The order the language files list them in (the first file's), then any sentence none lists yet.
    const first = Object.values(files)[0] ?? {};
    order = [...Object.keys(first).filter((sentence) => where.has(sentence)), ...sentences.filter((sentence) => !(sentence in first))];
    for (const [tag, own] of Object.entries(files)) {
      const stray = Object.keys(own).filter((sentence) => !where.has(sentence));
      if (stray.length > 0) throw new Error(`${config.dir}/${tag}.json has sentences no screen draws:\n  ${stray.join('\n  ')}`);
    }
    byTag = files;
  } else {
    if (folder === null) throw new Error(`There are no screen words: neither ${config.dir} nor translations/ holds any.`);
    // The folder's order, then a sentence a screen started drawing; a sentence no screen draws is dropped.
    const english = Object.entries(held.idOf).map(([sentence]) => sentence);
    order = [...english.filter((sentence) => where.has(sentence)), ...sentences.filter((sentence) => !(sentence in held.idOf))];
    byTag = {};
    for (const [tag, own] of Object.entries(held.words)) {
      if (tag === ENGLISH) continue;
      byTag[tag] = {};
      for (const sentence of order) {
        const id = held.idOf[sentence];
        if (id !== undefined && id in own) byTag[tag][sentence] = own[id];
      }
    }
  }

  const idOf = assignIds(order, held.idOf ?? {});
  const bySentence = partsOfSentences(where, config.sides ?? {});
  const words = { [ENGLISH]: Object.fromEntries(order.map((sentence) => [idOf[sentence], sentence])) };
  for (const [tag, own] of Object.entries(byTag)) {
    words[tag] = Object.fromEntries(order.filter((sentence) => sentence in own).map((sentence) => [idOf[sentence], own[sentence]]));
  }
  const part = Object.fromEntries(order.map((sentence) => [idOf[sentence], bySentence[sentence]]));
  const locked = (config.locked ?? []).map((sentence) => {
    if (!(sentence in idOf)) throw new Error(`The locked sentence "${sentence}" is drawn by no screen.`);
    return idOf[sentence];
  });
  return { words, part, old: files !== null, locked, idOf, owns: () => true };
}

/** The folder's screen words turned back to sentences: `{ tag: { sentence: text } }`, the English included. */
export function bySentence(folder) {
  const { idOf, words } = folderSentences(folder);
  const out = {};
  for (const [tag, own] of Object.entries(words)) {
    out[tag] = {};
    for (const [sentence, id] of Object.entries(idOf)) if (id in own) out[tag][sentence] = own[id];
  }
  return out;
}
