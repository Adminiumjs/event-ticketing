// SPDX-License-Identifier: AGPL-3.0-only
/**
 * CODEMOD (LAYOUT `english-keyed`): THE MANIFEST'S LABELS, KEYED BY THEIR ENGLISH.
 *
 * An app whose manifest is written from typed modules looks each English label
 * up in a module of translations keyed by that English:
 *
 *   export const WORDS = { "Average order today": { "de-DE": "…", "fr-FR": "…", … }, … };
 *
 * which is the folder's `manifest` part already, turned the other way: one
 * file per language, `{ english: text }`, the English file naming each label
 * by itself. This reads the modules in the order given and returns that part.
 * A label two modules translate differently is an error: keyed by English, a
 * label has one word per language (a second one needs a place,
 * `English#table:orders`, which a person writes).
 *
 * Two labels whose English differs only by case ("People", a column, and
 * "people", a caption) cannot both be keyed by their English: some databases
 * read them as one key. The config names a place for one of them (`places`,
 * `{ english: "part:tonight-guests" }`), and that label is keyed
 * `English#place`, as Adminium keys a label that differs where it sits.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ENGLISH } from './folder.mjs';

/**
 * The `manifest` part as `{ tag: { english: text } }`, or null when none of the
 * modules is there any more (the words are in `translations/` already).
 * `modules` is `[{ file, name }]`: a module and the export that holds its words.
 */
/** The key a label is written under: its English, or `English#place` for one the config places. */
export const labelKey = (english, places = {}) => (places[english] === undefined ? english : `${english}#${places[english]}`);

/** A label's English from its key: the key without a place (`people#part:tonight-guests` → `people`). */
export const englishOfKey = (key) => key.replace(/#(?:nav|group|link|part|table|rule):[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, '');

export async function read(appDir, { modules, places = {} }) {
  const present = modules.filter(({ file }) => existsSync(join(appDir, file)));
  if (present.length === 0) return null;
  if (present.length !== modules.length) {
    const gone = modules.filter((one) => !present.includes(one)).map(({ file }) => file);
    throw new Error(`Some manifest word modules are gone (${gone.join(', ')}) and some are not: move them all at once.`);
  }
  const words = { [ENGLISH]: {} };
  for (const { file, name } of modules) {
    const module = await import(pathToFileURL(join(appDir, file)).href);
    const table = module[name];
    if (table === null || typeof table !== 'object') throw new Error(`${file} exports no ${name}.`);
    for (const [english, byTag] of Object.entries(table)) {
      if (english.trim() === '') throw new Error(`${file}: a label is keyed by its English, and one is empty.`);
      const key = labelKey(english, places);
      words[ENGLISH][key] = english;
      for (const [tag, text] of Object.entries(byTag)) {
        if (typeof text !== 'string') throw new Error(`${file}: "${english}" is not a string in ${tag}.`);
        const held = words[tag]?.[key];
        if (held !== undefined && held !== text) throw new Error(`${file}: "${english}" (${tag}) is "${held}" in an earlier module, and "${text}" here.`);
        (words[tag] ??= {})[key] = text;
      }
    }
  }
  return words;
}
