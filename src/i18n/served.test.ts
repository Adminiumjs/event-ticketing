/**
 * The words people changed in Adminium, read over the app's own.
 *
 * A side's config names where the changed words are and which languages the
 * server offers. The page then speaks those languages (a language the server
 * added included, which the browser or the host may now name), reads the
 * changed words of this side's parts once per language, lays them over the
 * shipped ones by each sentence's id, falls back to English for a word nobody
 * wrote, and never shows an id. A locked sentence (the newsletter tick) takes
 * no change in a language the app ships. Plural forms are the language's own,
 * as `Intl` names them. The legal kit's words take what was written for the
 * kit in a language the kit does not ship, and stay locked in its own.
 * Nothing named, nothing changes and nothing is asked.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { cancelName } from "../app/legal.ts";
import { earlyStart, noWithdrawal, orderAndPay } from "../legal/texts.ts";
import { TICK_SENTENCES } from "../manifest/people.ts";
import { sentenceIds } from "./folderWords.ts";
import { dirFor, isLocaleTag, offeredTags, resolveLocale } from "./locales.ts";
import { changedWords, partsOfSide, servedLanguages, setServedWords } from "./served.ts";
import { locale, pluralForm, pluralOrder, setLocale, tr } from "./tr.ts";
import { loadWords } from "./words.ts";

const SWAHILI = { tag: "sw-KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] };
const SHIPPED = ["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"].map((tag) => ({ tag, name: tag, dir: tag === "ar-EG" ? "rtl" : "ltr", plurals: [] }));
const ID = sentenceIds();
const id = (sentence: string): string => ID.get(sentence)!.id;

/** A server answering `_words/<part>/<tag>.json` from a table, counting what it was asked. */
function server(table: Record<string, Record<string, string>>) {
  const asked: string[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request) => {
    const at = String(url);
    asked.push(at);
    const m = /_words\/([a-z]+)\/([^/?]+)\.json/.exec(at);
    const words = m === null ? undefined : table[`${m[1]}/${decodeURIComponent(m[2]!)}`];
    return words === undefined ? new Response("<!doctype html>", { status: 404 }) : Response.json(words);
  }) as unknown as typeof fetch;
  vi.stubGlobal("fetch", fetchImpl);
  return { fetchImpl, asked };
}

/** The page in a language, its words read. */
async function speak(tag: string): Promise<void> {
  await loadWords(tag);
  setLocale(tag);
}

afterEach(() => {
  setServedWords(null);
  setLocale("en-US");
  vi.unstubAllGlobals();
});

describe("the config", () => {
  it("names nothing on an older server: the app's own eight languages, no words asked", async () => {
    setServedWords({ appName: "Waveform" });
    expect(servedLanguages()).toBeNull();
    expect(offeredTags()).toEqual(["en-US", "de-DE", "fr-FR", "cs-CZ", "da-DK", "zh-CN", "zh-TW", "ar-EG"]);
    const { asked } = server({});
    expect(await changedWords("de-DE", { side: "customer" })).toEqual({ screens: {}, legal: {} });
    await speak("de-DE");
    expect(tr("Sold out")).toBe("Ausverkauft");
    expect(asked).toEqual([]);
  });

  it("offers the server's languages in its order, with its direction, and keeps one it added", () => {
    setServedWords({ languages: [SHIPPED[0], { tag: "sw_KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] }, { tag: 7 }, { tag: "de-DE", name: "Deutsch" }] });
    expect(offeredTags()).toEqual(["en-US", "sw-KE", "de-DE"]);
    expect(isLocaleTag("sw-KE")).toBe(true);
    expect(isLocaleTag("fr-FR")).toBe(false);
    expect(dirFor("sw-KE")).toBe("ltr");
    // The browser's language, and the host's (`onLocale`), resolve among them.
    expect(resolveLocale(["sw"])).toBe("sw-KE");
    expect(resolveLocale(["fr-FR"])).toBe("en-US");
    setLocale("sw-KE");
    expect(locale()).toBe("sw-KE");
  });

  it("serves the box office its staff and shared parts, the audience its customer and shared parts", () => {
    expect(partsOfSide("staff")).toEqual(["staff", "shared"]);
    expect(partsOfSide("customer")).toEqual(["customer", "shared"]);
    expect(partsOfSide(null)).toEqual([]);
  });

  it("asks each part of a language once, and keeps what it read when the box office reads its config again", async () => {
    const doc = { translations: { v: 4, base: "/apps/events/staff/_words" } };
    setServedWords(doc, "staff");
    const { asked } = server({ "shared/de-DE": { [id("Refund requests")]: "Rückgaben" } });
    await speak("de-DE");
    await loadWords("de-DE");
    // A fresh token: the same config again.
    setServedWords({ ...doc, csrfToken: "next" }, "staff");
    await loadWords("de-DE");
    expect(asked.sort()).toEqual(["/apps/events/staff/_words/legal/de-DE.json?v=4", "/apps/events/staff/_words/shared/de-DE.json?v=4", "/apps/events/staff/_words/staff/de-DE.json?v=4"]);
    expect(tr("Refund requests")).toBe("Rückgaben");
  });
});

describe("a word, in order: the changed one, the shipped one, the English", () => {
  it("lays a changed word over the shipped one, by the sentence's id, and leaves the rest as shipped", async () => {
    setServedWords({ translations: { v: 1, base: "/apps/events/customer/_words" } }, "customer");
    server({ "shared/de-DE": { [id("Sold out")]: "Alles weg", [id("My tickets")]: "" } });
    await speak("de-DE");
    expect(tr("Sold out")).toBe("Alles weg");
    // An empty change is no change.
    expect(tr("My tickets")).toBe("Meine Tickets");
    // A sentence the folder does not have reads as written.
    expect(tr("Not a sentence of this app")).toBe("Not a sentence of this app");
  });

  it("takes a change to the English, too", async () => {
    setServedWords({ translations: { v: 2, base: "/apps/events/customer/_words" } }, "customer");
    server({ "shared/en-US": { [id("Sold out")]: "All gone" } });
    await speak("en-US");
    expect(tr("Sold out")).toBe("All gone");
  });

  it("reads a language the server added in what was written there, else English, with its own plural forms", async () => {
    setServedWords({ translations: { v: 3, base: "/apps/events/staff/_words" }, languages: [SHIPPED[0], SWAHILI] }, "staff");
    server({ "staff/sw-KE": { [id("{n} ticket cancelled|{n} tickets cancelled")]: "Tiketi {n} imefutwa|Tiketi {n} zimefutwa" } });
    await speak("sw-KE");
    expect(locale()).toBe("sw-KE");
    expect(tr("{n} ticket cancelled|{n} tickets cancelled", { n: 1 })).toBe("Tiketi 1 imefutwa");
    expect(tr("{n} ticket cancelled|{n} tickets cancelled", { n: 3 })).toBe("Tiketi 3 zimefutwa");
    expect(tr("Sold out")).toBe("Sold out");
    expect(tr("{n} ticket|{n} tickets", { n: 2 })).toBe("2 tickets");
  });

  it("never lets a change to the newsletter tick show in a language the app ships; a language the server added reads what was written", async () => {
    const [tick, line] = TICK_SENTENCES;
    setServedWords({ translations: { v: 5, base: "/apps/events/customer/_words" }, languages: [...SHIPPED, SWAHILI] }, "customer");
    server({ "customer/de-DE": { [id(tick)]: "Schick mir alles", [id(line)]: "Nie wieder abbestellen." }, "customer/sw-KE": { [id(tick)]: "Nitumie barua kuhusu maonyesho mapya ya {venue}" } });
    await speak("de-DE");
    expect(tr(tick, { venue: "Waveform" })).toBe("Schick mir E-Mails zu neuen Shows in Waveform");
    expect(tr(line)).toBe("Jede E-Mail enthält einen Link, mit dem du sie abbestellen kannst.");
    await speak("sw-KE");
    expect(tr(tick, { venue: "Waveform" })).toBe("Nitumie barua kuhusu maonyesho mapya ya Waveform");
  });
});

describe("plural forms", () => {
  it("are the language's own, as Intl names them, for any tag", () => {
    expect(pluralOrder("fr-FR")).toEqual(["one", "many", "other"]);
    expect(pluralOrder("cs-CZ")).toEqual(["one", "few", "many", "other"]);
    expect(pluralOrder("not a tag")).toEqual(["other"]);
    expect(pluralForm("{n} billet|{n} billets|{n} billets", 1_000_000, "fr-FR")).toBe("{n} billets");
    expect(pluralForm("a|b|c|d", 1.5, "cs-CZ")).toBe("c");
  });
});

describe("the legal kit's words", () => {
  it("stay the kit's own in a language it ships, whatever was written there", async () => {
    setServedWords({ translations: { v: 6, base: "/apps/events/customer/_words" } }, "customer");
    server({ "legal/de-DE": { "buttons.order": "Kaufen" } });
    await speak("de-DE");
    expect(orderAndPay()).toBe("Zahlungspflichtig bestellen");
  });

  it("take what was written for the kit in a language the server added, else the kit's English", async () => {
    setServedWords({ translations: { v: 7, base: "/apps/events/customer/_words" }, languages: [SHIPPED[0], SWAHILI] }, "customer");
    server({ "legal/sw-KE": { "buttons.order": "Agiza na ulipe", "withdrawalButtons.start": "Ghairi mkataba", "earlyStart": "Anza mapema" } });
    await speak("sw-KE");
    expect(orderAndPay()).toBe("Agiza na ulipe");
    expect(cancelName()).toBe("Ghairi mkataba");
    expect(earlyStart()).toBe("Anza mapema");
    expect(noWithdrawal()).toBe(noWithdrawal("en-US", {}));
  });
});
