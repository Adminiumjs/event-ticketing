/**
 * THE AUDIENCE SITE'S SKIN CONTRACT, HELD.
 *
 *  - `public/skin-contract.json` is a contract the kit reads, and it says what
 *    the site's own code does: the same slots, hosts, required hosts, routes,
 *    rules slots, words and icons as `props.ts`, `hosts.tsx`, `slot.tsx`,
 *    `routes.ts` and `../icons.ts` (the kit's conformance check).
 *  - Its screens are the audience router's (`AUDIENCE_VIEWS`, from
 *    `surface-nav.ts`), never the manifest's routes: each is a rules screen or
 *    free on purpose, and a screen nobody names is a rules screen.
 *  - Each slot's props are the ones the site gives: a show's card, the hero
 *    and the footer are built with exactly the contract's fields.
 *  - A minor only adds: every released contract in `skin-contracts/` stays
 *    additive to the current one (the kit's `assertAdditive`), and the
 *    current one is released as it is.
 *  - The manifest says the contract the audience side speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, PAGE_ADDRESS_RE, parseContract, screenKindOf, type PropSpec, type SkinContract } from "@adminiumjs/skin-kit";
import { assertAdditive, checkSkin, contractConformance, diffContracts } from "@adminiumjs/skin-kit/testing";
import { describe, expect, it, vi } from "vitest";

import { renderVals } from "../../app/vals/base.ts";
import { WaveApp } from "../../app/wave.ts";
import { DemoAdminium } from "../../demo/adminium.ts";
import { tr } from "../../i18n/tr.ts";
import { buildManifest, CUSTOMER_ROUTES, SKIN_CONTRACT } from "../../manifest/build.ts";
import { AUDIENCE_VIEWS, PAGE_ADDRESS, PAGES_PREFIX, SURFACE_NAV } from "../../surface-nav.ts";
import { ICON_NAMES } from "../icons.ts";
import { FREE_VIEWS, HOSTS, MAY_BE_OFF, REQUIRED_HOSTS, REUSABLE, RULES_SLOTS, screenName, SHOW_STATES, SLOT_HOSTS, SLOT_PROPS, TONES, type SlotId } from "./props.ts";
import { ROUTES, routeOf } from "./routes.ts";
import { WORDS } from "./slot.tsx";

vi.setConfig({ testTimeout: 60_000 });

const root = join(__dirname, "..", "..", "..");
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), "utf8"));
const contract = read("public/skin-contract.json") as SkinContract;
const SLOT_IDS = Object.keys(SLOT_PROPS) as SlotId[];
const FREE = FREE_VIEWS.map(screenName);

/** The field names of an object prop, sorted. */
const fieldsOf = (spec: PropSpec | undefined): string[] => Object.keys(spec?.props ?? {}).sort();

type V = Record<string, unknown>;

/** The demo's audience site at What's on, after the venue has answered: its values. */
async function siteValues(): Promise<V> {
  const demo = new DemoAdminium();
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  app.setState({ width: 1280 });
  app.world();
  await app.idle();
  for (let i = 0; i < 5; i += 1) {
    renderVals(app);
    await app.idle();
  }
  return renderVals(app) as V;
}

/** Every key path of a value, as `a.b[].c`, for the fields a slot is handed. */
function keysOf(value: unknown, at = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((v) => keysOf(v, `${at}[]`));
  if (value === null || typeof value !== "object") return [at];
  return Object.entries(value as V).flatMap(([k, v]) => [`${at}${at === "" ? "" : "."}${k}`, ...keysOf(v, `${at}${at === "" ? "" : "."}${k}`)]);
}

/** Every key path a prop spec allows, as `keysOf` writes them. */
function specKeys(spec: PropSpec, at = ""): string[] {
  if (spec.kind === "list") return specKeys(spec.of!, `${at}[]`);
  if (spec.kind !== "object") return [at];
  return Object.entries(spec.props ?? {}).flatMap(([k, v]) => [`${at}${at === "" ? "" : "."}${k}`, ...specKeys(v, `${at}${at === "" ? "" : "."}${k}`)]);
}

describe("the audience site's skin contract", () => {
  it("is a contract the kit reads", () => {
    expect(contractProblems(contract)).toEqual([]);
    const parsed = parseContract(contract);
    expect([parsed.app, parsed.contract, parsed.kit, parsed.container]).toEqual(["events", "1.5", "1.3", "venue"]);
  });

  it("names what the site's own code draws (the kit's conformance check)", () => {
    expect(
      contractConformance(contract, {
        slots: SLOT_IDS,
        hosts: HOSTS,
        slotHosts: SLOT_HOSTS as Record<string, readonly string[]>,
        rulesSlots: RULES_SLOTS,
        routes: ROUTES,
        icons: ICON_NAMES,
        words: Object.fromEntries(SLOT_IDS.map((id) => [id, Object.keys(WORDS[id](tr))])),
        views: AUDIENCE_VIEWS.map(screenName),
        free: FREE,
      }),
    ).toEqual([]);
    // Every icon the contract lists is one the site draws, and the reverse.
    expect([...(contract.icons ?? [])].sort()).toEqual([...ICON_NAMES].sort());
    for (const id of SLOT_IDS) expect(contract.slots[id]?.requiredHosts ?? [], id).toEqual(REQUIRED_HOSTS[id] ?? []);
    expect(Object.keys(contract.slots).filter((id) => contract.slots[id]?.reusable === true)).toEqual([...REUSABLE]);
    expect(Object.keys(contract.hosts).filter((h) => contract.hosts[h]?.mayBeOff === true).sort()).toEqual([...MAY_BE_OFF].sort());
  });

  it("asks the header for the nav, the theme switch and the account; on a phone the nav is the site's own tab bar, no menu host", () => {
    expect(contract.slots["header"]!.requiredHosts).toEqual([["nav"], ["theme"], ["account"]]);
    // The nav and the account may be drawn as off (a phone, a venue with no accounts) and still count.
    expect(contract.hosts["nav"]).toEqual({ mayBeOff: true });
    expect(contract.hosts["account"]).toEqual({ mayBeOff: true });
    expect(contract.hosts["theme"]).toEqual({});
    expect(Object.keys(contract.hosts)).not.toContain("menu");
    // "Remind me" is a card's, off on a card that is not about to go on sale: so the card is no reusable slot.
    expect(contract.slots["show.card"]!.hosts).toEqual(["remind"]);
    expect(contract.slots["show.card"]!.reusable).toBeUndefined();
  });

  it("takes its screens from the audience router, and calls every screen but What's on and not-found a rules screen", () => {
    // The router's screens, not the manifest's routes: the manifest names `/e` and `/t`, which the router reads
    // as a show's address and a friend's ticket, and never the not-found screen.
    expect(AUDIENCE_VIEWS).toContain("404");
    expect(Object.keys(CUSTOMER_ROUTES)).not.toContain("going");
    expect([...contract.screens.rules, ...FREE].sort()).toEqual(AUDIENCE_VIEWS.map(screenName).sort());
    expect(contract.screens.bare).toEqual([]);
    for (const view of AUDIENCE_VIEWS) expect(screenKindOf(contract, screenName(view), FREE), view).toBe((FREE_VIEWS as readonly string[]).includes(view) ? "free" : "rules");
    // A show's page and the festival's price the night: rules screens, as checkout and the order are.
    for (const view of ["event", "checkout", "going", "confirm", "offer"]) expect(contract.screens.rules).toContain(view);
    // A screen added later and named nowhere keeps the site's own faces until it is called free.
    expect(screenKindOf(contract, "something-new", FREE)).toBe("rules");
    expect(screenName("404")).toBe("not-found");
    // 1.1: the venue's legal pages are one rules screen, `legal` (its page in the address, `legal/<page>`), and
    // "Cancel a contract" another.
    for (const view of ["legal", "cancel"]) expect(screenKindOf(contract, view, FREE)).toBe("rules");
  });

  it("lists route ids the venue follows to its own screens and sheets, and a show's page by its id", () => {
    for (const route of contract.routes) expect(routeOf(route), route).not.toBeNull();
    expect(routeOf("show:12")).toEqual({ kind: "show", id: "12", about: false });
    // 1.1: each legal page by its own id, and "Cancel a contract".
    for (const page of ["legal-notice", "terms", "privacy", "withdrawal"] as const) {
      expect(contract.routes).toContain(page);
      expect(routeOf(page)).toEqual({ kind: "legal", page });
    }
    expect(routeOf("cancel")).toEqual({ kind: "cancel" });
    // No route a skin names is a rules screen's own step: never checkout, an order or a confirm page.
    for (const route of contract.routes) expect(["checkout", "going", "confirm", "offer"]).not.toContain(routeOf(route)!.kind);
  });

  it("gives each slot exactly the props the site gives it", () => {
    for (const id of SLOT_IDS) expect(Object.keys(contract.slots[id]?.props ?? {}).sort(), id).toEqual([...SLOT_PROPS[id]].sort());
    // Every list hands the card's own item, field for field.
    for (const id of ["home.week", "home.soon", "home.coming", "home.announced"]) expect(contract.slots[id]!.props["items"]!.of, id).toEqual(contract.slots["show.card"]!.props["item"]);
    const item = contract.slots["show.card"]!.props["item"]!.props!;
    // A date's parts, a price and a countdown are figures; a status's colour and state are words to compare.
    expect(fieldsOf(item["date"])).toEqual(["day", "dow", "line", "month", "short", "time"]);
    expect([item["price"], item["countdown"]]).toEqual([{ kind: "figure" }, { kind: "figure", optional: true }]);
    expect(item["status"]!.props!["tone"]).toEqual({ kind: "enum", values: [...TONES] });
    expect(item["status"]!.props!["state"]).toEqual({ kind: "enum", values: [...SHOW_STATES] });
    expect(item["status"]!.props!["icon"]).toEqual({ kind: "icon" });
    // Pictures are the owner's to leave empty (none is given yet), as the logo and the line are.
    expect(item["picture"]).toEqual({ kind: "image", optional: true });
    expect(contract.slots["home.hero"]!.props["picture"]).toEqual({ kind: "image", optional: true });
    expect(contract.slots["header"]!.props["brand"]).toEqual({ kind: "object", props: { name: { kind: "text" }, logo: { kind: "image", optional: true }, tagline: { kind: "text", optional: true } } });
    // The footer's legal links are read-only: a skin may repeat them, never replace them. "Next up" may be none.
    expect(contract.slots["footer"]!.props["legal"]).toEqual({ kind: "list", of: { kind: "object", props: { label: { kind: "text" }, to: { kind: "route" } } } });
    expect(contract.slots["footer"]!.props["next"]).toEqual({ kind: "object", optional: true, props: { name: { kind: "text" }, date: { kind: "figure" }, to: { kind: "route" } } });
    expect(contract.slots["footer"]!.props["contact"]!.props!["href"]).toEqual({ kind: "target" });
    expect(contract.slots["show.card"]!.props["list"]).toEqual({ kind: "enum", values: ["week", "soon", "coming", "announced"] });
  });

  it("1.2: takes the owner's announcement above the header and the footer's own lines and links, each optional", () => {
    expect(contract.slots["announcement"]).toEqual({
      props: { text: { kind: "text" }, link: { kind: "object", props: { label: { kind: "text" }, to: { kind: "target" } }, optional: true } },
      words: ["label"],
    });
    expect(contract.slots["announcement"]!.hosts ?? []).toEqual([]);
    expect(contract.rulesSlots).not.toContain("announcement");
    expect(contract.slots["footer"]!.props["lines"]).toEqual({ kind: "list", of: { kind: "text" }, optional: true });
    expect(contract.slots["footer"]!.props["social"]).toEqual({ kind: "list", of: { kind: "object", props: { label: { kind: "text" }, to: { kind: "target" } } }, optional: true });
    // A package that draws the announcement fits 1.2, never the 1.1 it was not written for.
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    const withAnn = structuredClone(fern);
    (withAnn["slots"] as Record<string, unknown>)["announcement"] = { t: "stack", c: [{ t: "text", text: "{text}" }, { t: "link", to: "{link.to}", text: "{link.label}" }] };
    expect(checkSkin(contract, withAnn, files).problems).toEqual([]);
    expect(checkSkin(read("skin-contracts/1.1.json") as SkinContract, withAnn, files).ok).toBe(false);
  });

  it("builds the hero, the lists, their cards and the footer with exactly the contract's fields", async () => {
    const v = await siteValues();
    const held = (slot: string, value: unknown) => {
      const allowed = new Set(Object.entries(contract.slots[slot]!.props).flatMap(([k, spec]) => specKeys(spec, k)));
      const given = Object.entries(value as V).flatMap(([k, x]) => keysOf(x, k));
      // A prop the contract calls optional may be given as null: then it has no fields below it.
      expect(given.filter((path) => !allowed.has(path)), slot).toEqual([]);
      expect(Object.keys(value as V).sort(), slot).toEqual(Object.keys(contract.slots[slot]!.props).sort());
    };
    held("header", v["slotHeader"]);
    held("footer", v["slotFooter"]);
    // The sample venue sets no announcement: the slot is not drawn (a set one is held below).
    expect(v["slotAnnouncement"]).toBeNull();
    held("home.hero", v["slotHero"]);
    for (const [slot, key] of [["home.week", "slotWeek"], ["home.soon", "slotSoon"], ["home.coming", "slotComing"], ["home.announced", "slotAnnounced"]] as const) held(slot, v[key]);
    const items = ["slotWeek", "slotSoon", "slotComing", "slotAnnounced"].flatMap((k) => (v[k] as { items: V[] }).items);
    expect(items.length).toBeGreaterThan(4);
    for (const item of items) {
      expect(Object.keys(item).sort()).toEqual(fieldsOf(contract.slots["show.card"]!.props["item"]));
      const status = item["status"] as { icon: string; state: string; tone: string };
      expect(ICON_NAMES).toContain(status.icon);
      expect(SHOW_STATES).toContain(status.state);
      expect(TONES).toContain(status.tone);
      expect(typeof (item["date"] as { time: string }).time).toBe("string");
    }
    // The demo's lists say which state each show is in: on sale and on sale soon among them.
    expect(items.map((i) => (i["status"] as { state: string }).state)).toEqual(expect.arrayContaining(["on-sale", "soon"]));
    // The footer's "Next up" is the hero's show, at its page.
    const next = (v["slotFooter"] as { next: { name: string; to: string } | null }).next;
    expect(next?.name).toBe((v["slotHero"] as { title: string }).title);
    expect(next?.to).toBe((v["slotHero"] as { cta: { to: string } }).cta.to);
    // The nav's and the status chips' icons are the site's own.
    for (const n of v["nav"] as { icon: string }[]) expect(ICON_NAMES).toContain(n.icon);
  });

  it("keeps the main content and the legal band guarded, and the legal parts, the festival band and the contract button out of every slot", () => {
    // 1.1: the band after the footer (`data-kit-band`), drawn by the venue whatever a skin does.
    expect(contract.guards).toEqual(["[data-kit-band]", "main#wv-main"]);
    expect(Object.keys(contract.slots)).not.toContain("legal");
    expect(Object.keys(contract.hosts)).not.toContain("legal");
    expect(Object.keys(contract.slots)).not.toContain("home.festival");
    // No page text: the legal pages are the venue's own rules screens, never a slot. 1.2's announcement is no rules
    // slot: a package draws it on the free screens only.
    expect(Object.keys(contract.slots)).not.toContain("page.text");
    expect(contract.rulesSlots).toEqual(["header", "footer"]);
  });

  it("reserves every face the venue's own stacks name, and draws its accent on its tint at AA", () => {
    const tokens = readFileSync(join(root, "src", "app", "tokens.css"), "utf8");
    const named = [...tokens.matchAll(/--app-font-(?:text|mono):\s*([^;]+);/g)].flatMap((m) => [...m[1]!.matchAll(/"([^"]+)"/g)].map((f) => f[1]!));
    expect([...new Set(named)].sort()).toEqual([...contract.reservedFaces].sort());
    // The venue's tint is the accent at 10% (light) and 20% (dark) over its ground: a package's is the same share in
    // each theme (1.3, kit 1.2; 1.2 measured the darker share in both).
    expect(tokens).toMatch(/--accent-soft:\s*color-mix\(in srgb, var\(--wv-accent\) 10%, transparent\)/);
    expect(tokens).toMatch(/--accent-soft:\s*color-mix\(in srgb, var\(--wv-accent\) 20%, transparent\)/);
    expect(contract.derived).toEqual({ "--accent-soft": ["--accent", "--surface", { light: 10, dark: 20 }] });
    expect(contract.aaPairs).toEqual([{ fg: "--accent", on: "--accent-soft", need: 4.5 }]);
    // 1.3 pins the contract button's corner at the venue's own, whatever a package's controls take.
    expect(tokens).toMatch(/--wv-contract-radius:\s*13px;/);
    expect(contract.contractRadius).toBe("13px");
  });

  it("takes its pages in the site format and changes nothing else (1.4, kit 1.3): a 1.3 skin fits as it is", () => {
    // 1.4 against 1.3, as released: 1.5 adds more (below).
    const changes = diffContracts(read("skin-contracts/1.3.json") as SkinContract, read("skin-contracts/1.4.json") as SkinContract);
    expect(changes.map((c) => `${c.kind} ${c.path} ${c.what}`)).toEqual(["additive pages.format takes its pages in the site format"]);
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    expect(checkSkin(contract, fern, files)).toEqual({ ok: true, problems: [] });
  });

  it("adds the reviews' two rules screens and their route, and changes nothing else (1.5): a 1.4 skin fits as it is", () => {
    expect([contract.contract, contract.kit]).toEqual(["1.5", "1.3"]);
    const was = read("skin-contracts/1.4.json") as SkinContract;
    const changes = diffContracts(was, contract);
    expect(changes.every((c) => c.kind === "additive"), JSON.stringify(changes)).toBe(true);
    expect(changes.map((c) => c.path).filter((p) => !/route|screen|rules/.test(p))).toEqual([]);
    expect(contract.routes.at(-1)).toBe("reviews");
    expect(contract.routes).not.toContain("review");
    expect(contract.screens.rules).toEqual(expect.arrayContaining(["reviews", "review"]));
    // No slot of their own: the slots are 1.4's.
    expect(Object.keys(contract.slots).sort()).toEqual(Object.keys(was.slots).sort());
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    expect(checkSkin(contract, fern, files)).toEqual({ ok: true, problems: [] });
  });

  it("shows pages at /pages/ in the site format kit 1.3 reads, the audience router's one parameter path, held to the kit's address rule", () => {
    expect(parseContract(contract).pages).toEqual({ prefix: `/${PAGES_PREFIX}/`, format: 2 });
    expect(PAGE_ADDRESS.source).toBe(PAGE_ADDRESS_RE.source);
    // The prefix is no screen's path and no route: a page's address never shadows one.
    expect(SURFACE_NAV.map((e) => e.path)).not.toContain(PAGES_PREFIX);
    expect(AUDIENCE_VIEWS.map(screenName)).not.toContain(PAGES_PREFIX);
    expect(contract.routes).not.toContain(PAGES_PREFIX);
  });

  it("fits a venue's own skin package (Fernlight, `skins/fernlight/`), and refuses one that reaches past it", () => {
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const manifest = read("skins/fernlight/manifest.json") as { key: string; addOn: { attaches: { app: string }[]; skin: { of: unknown; data: string; assets: string[] } } };
    expect(manifest.key).toMatch(/^local-/);
    expect(manifest.addOn.attaches).toEqual([{ app: "events" }]);
    // Written for 1.0, it fits 1.5 as it is: a minor only adds.
    expect(manifest.addOn.skin.of).toEqual({ app: "events", contract: "1.0" });
    const files = manifest.addOn.skin.assets;
    expect(checkSkin(contract, fern, files)).toEqual({ ok: true, problems: [] });
    for (const file of files) expect(readdirSync(join(root, "skins", "fernlight", file.split("/")[0]!)), file).toContain(file.split("/")[1]);
    // Every face it brings carries its licence beside it.
    for (const face of fern["faces"] as { file: string }[]) expect(files.some((f) => /OFL-.*\.txt$/.test(f) && f.startsWith(face.file.split("/")[0]!))).toBe(true);
    // Its words in every language the site speaks.
    expect(Object.keys(fern["words"] as object).sort()).toEqual(["ar", "cs", "da", "de", "en", "fr", "zh-CN", "zh-TW"]);
    const bad = (change: (s: Record<string, unknown>) => void) => {
      const copy = structuredClone(fern);
      change(copy);
      return checkSkin(contract, copy, files).ok;
    };
    const slots = (s: Record<string, unknown>) => s["slots"] as Record<string, Record<string, unknown>>;
    // A slot on a rules screen's main, the festival band (the venue's own block), a prop the site never gives, a host
    // a slot may not place, a link out of the site, the account left out of the header, the venue's own face
    // declared, another app's contract.
    expect(bad((s) => (slots(s)["checkout"] = { t: "text", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["festival"] = { t: "text", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["show.card"]!["c"] as unknown[]).push({ t: "text", text: "{item.slug}" }))).toBe(false);
    expect(bad((s) => (slots(s)["home.hero"]!["c"] as unknown[]).push({ t: "host", name: "remind" }))).toBe(false);
    expect(bad((s) => (slots(s)["home.hero"]!["c"] as unknown[]).push({ t: "link", to: "javascript:alert(1)", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["home.hero"]!["c"] as unknown[]).push({ t: "link", to: "//evil.example", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["header"] = { t: "stack", c: [{ t: "host", name: "nav" }, { t: "host", name: "theme" }] }))).toBe(false);
    expect(bad((s) => (s["faces"] as unknown[]).push({ family: "Manrope", file: "fonts/archivo.woff2", weight: "400" }))).toBe(false);
    expect(bad((s) => (s["of"] = { app: "hotel", contract: "1.0" }))).toBe(false);
  });

  it("is released as it is, and only adds within a major", () => {
    expect(read(`skin-contracts/${contract.contract}.json`)).toEqual(contract);
    for (const file of readdirSync(join(root, "skin-contracts"))) {
      const released = read(join("skin-contracts", file)) as SkinContract;
      if (released.contract.split(".")[0] === contract.contract.split(".")[0]) expect(() => assertAdditive(released, contract), file).not.toThrow();
    }
  });

  it("is the contract the manifest says the audience side speaks", () => {
    const manifest = buildManifest() as { frontends: { side: string; skin?: { contract: string } }[] };
    expect(SKIN_CONTRACT).toBe(contract.contract);
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin).toEqual({ contract: contract.contract });
    expect(manifest.frontends.find((f) => f.side === "staff")?.skin).toBeUndefined();
    expect((read("manifest.json") as typeof manifest).frontends.find((f) => f.side === "customer")?.skin).toEqual({ contract: "1.5" });
  });
});
