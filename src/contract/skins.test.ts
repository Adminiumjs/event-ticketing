/**
 * A VENUE'S OWN SKIN, ON A BUILT ADMINIUM.
 *
 * One server, the app on two databases (two venues), and two different
 * `local-…-skin` packages uploaded as an owner uploads them (Fernlight, and
 * the same renamed Moss):
 *  - each install's config hands out its own skin, and each file route serves
 *    only its own files at its own pin; Studio says which venue wears which;
 *  - the hostile packages never reach a buyer: a catalogue key under another
 *    publisher, a script, an SVG, a path out of the package, a file over its
 *    size, a link to `javascript:` or to another host, an input field, a prop
 *    the site never gives, a slot on a rules screen, the festival band (the
 *    venue's own block), a skin for another major; a second skin attached to a
 *    venue that wears one is kept aside (one per customer surface);
 *  - in a real browser the skin draws its slots with the site's own controls
 *    whole and visible, and steps aside where it must: a show's page,
 *    checkout and My tickets are rules screens where only the header and the
 *    footer are its, the main content in the venue's own face, the order
 *    button outside every slot in the kit's locked face and words, in the
 *    worn skin's accent; its dark accent wins inside the venue's root; at 390
 *    the nav is handed as off (the tab bar is the phone's nav) and the skin's
 *    header kept, its `@container venue` rules applied; a card's link is the
 *    show's own address; `?skin=off` draws the venue's own look; a skin that
 *    hides the site's controls gets the venue's own header; CSS that tries to
 *    leave its slot is left out.
 *
 * It runs with `ADMINIUM_CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface` (the audience build carries the contract and the kit).
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { HOSTILE_CSS, filterInBrowser } from "@adminiumjs/skin-kit/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, skinBundle, until, type Bundle, type Engine, type Server } from "../testing/contract-harness.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "events", "customer", "skin-contract.json"));
const why = missing() ?? (built ? null : "no built audience surface with its skin contract (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the skins contract must run here, and cannot: ${why}`);
// Files run one at a time, each server stopped before the next boots: every file takes the same ports.
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };

type Json = Record<string, unknown>;
type Apps = { apps: { key: string; slug?: string; connectionName?: string | null }[] };
type SkinState = { shops: { wears: boolean; slug: string; problems: { path: string; message: string }[] }[] };
const edit = (files: Record<string, Buffer>, path: string, change: (doc: Json) => void) => {
  const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Json;
  change(doc);
  files[path] = Buffer.from(JSON.stringify(doc));
};
/** Fernlight under another key and name: another venue's own skin. */
const renamed = (key: string, name: string) => (files: Record<string, Buffer>) => {
  edit(files, "manifest.json", (m) => {
    m["key"] = key;
    m["name"] = name;
  });
  edit(files, "skin.json", (s) => {
    s["name"] = name;
  });
};
const assets = (m: Json) => ((m["addOn"] as Json)["skin"] as { assets: string[] }).assets;
type Block = { t: string; c?: Block[] } & Json;
const slotOf = (s: Json, slot: string) => (s["slots"] as Record<string, Block>)[slot]!;
/** Fernlight's accent, light and dark (`skins/fernlight/skin.json`). */
const FERN = { accent: "#1f4b36", accentRgb: "rgb(31, 75, 54)", dark: "#d2bc8e" };

describe.skipIf(why !== null)(`a venue's own skin on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let app: Bundle & { key: string; version: string };
      const db: Record<string, string> = {};
      const slugs: Record<string, string> = {};
      const files: string[] = [];

      const upload = async (bundle: { buffer: Buffer; integrity: string }) => staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
      const installSkin = (key: string, connectionId: string) => staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["events"], connectionId });
      const skinState = async (key: string) => ok(await staff.get<SkinState>(`/api/v1/add-ons/${key}/skin`));

      /** The app on a database of its own (a file), named `name`; its address's slug. */
      async function venue(name: string): Promise<string> {
        const file = join(tmpdir(), `events-skins-${engine}-${name}-${String(PORT_BASE)}${SUFFIX}.db`);
        rmSync(file, { force: true });
        writeFileSync(file, "");
        files.push(file);
        db[name] = ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        ok(await staff.patch(`/api/v1/connections/${db[name]!}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        const body = { key: app.key, version: app.version, connectionId: db[name] };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [] }));
        slugs[name] = ok(await staff.get<Apps>("/api/v1/apps")).apps.find((a) => a.key === "events" && a.connectionName === name)?.slug ?? "";
        return slugs[name]!;
      }
      const at = (name: string) => (slugs[name] === "" ? "/apps/events/customer/" : `/apps/events/${slugs[name]!}/customer/`);
      const config = async (path: string) => ok(await new Caller(server.base).get<{ skin?: { key: string; base: string } }>(path));

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START, { database: `events_skins_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        app = appBundle({ built: true });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        await venue("fern");
        // Waveform's sample in the first venue, so What's on draws its hero and its shows.
        const added = await staff.post<{ jobId?: string }>(`/api/v1/apps/events/sample-data?connectionId=${encodeURIComponent(db["fern"]!)}`);
        if (![200, 202].includes(added.status)) throw new Error(`the sample: ${JSON.stringify(added.body).slice(0, 1500)}`);
        await until(async () => {
          const job = added.body.jobId === undefined ? null : ok(await staff.get<{ data: { status: string; lastError: string | null } }>(`/api/v1/jobs/${encodeURIComponent(added.body.jobId)}`)).data;
          if (job !== null && (job.status === "failed" || job.status === "cancelled")) throw new Error(`the sample: ${String(job.lastError)}`);
          if (job !== null) return job.status === "succeeded" ? true : undefined;
          return ok(await staff.get<{ loaded: boolean }>(`/api/v1/apps/events/sample-data?connectionId=${encodeURIComponent(db["fern"]!)}`)).loaded ? true : undefined;
        }, "the sample to be added", 600_000);
        await venue("moss");
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        ok(await upload(skinBundle("skins/fernlight")));
        ok(await upload(skinBundle("skins/fernlight", renamed("local-moss-skin", "Moss"))));
        ok(await installSkin("local-fernlight-skin", db["fern"]!));
        ok(await installSkin("local-moss-skin", db["moss"]!));
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
        for (const file of files) rmSync(file, { force: true });
      });

      it("hands each venue's audience site its own skin, and serves each only its own files", async () => {
        const fern = (await config(`${at("fern")}surface-config.json`)).skin;
        const moss = (await config(`${at("moss")}surface-config.json`)).skin;
        expect(fern?.key).toBe("local-fernlight-skin");
        expect(moss?.key).toBe("local-moss-skin");
        const read = async (url: string) => fetch(`${server.base}${url}`);
        expect(((await (await read(`${fern!.base}skin.json`)).json()) as Json)["name"]).toBe("Fernlight");
        expect(((await (await read(`${moss!.base}skin.json`)).json()) as Json)["name"]).toBe("Moss");
        const font = await read(`${fern!.base}fonts/archivo.woff2`);
        expect([font.status, font.headers.get("content-type"), font.headers.get("x-content-type-options")]).toEqual([200, "font/woff2", "nosniff"]);
        const css = await read(`${fern!.base}css/header.css`);
        expect([css.status, css.headers.get("content-type")?.split(";")[0]]).toEqual([200, "text/css"]);
        // One venue's pin on the other's path, and a file the package doesn't serve: nothing.
        expect((await read(`${at("moss")}_skin/${fern!.base.split("/_skin/")[1]!}skin.json`)).status).toBe(404);
        expect((await read(`${fern!.base}manifest.json`)).status).toBe(404);
        // The audience build carries the contract Adminium read it from.
        const contract = (await (await read(`${at("fern")}skin-contract.json`)).json()) as Json;
        expect([contract["app"], contract["contract"], contract["container"]]).toEqual(["events", "1.5", "venue"]);
      });

      it("says in Studio which venue wears which skin", async () => {
        expect((await skinState("local-fernlight-skin")).shops).toEqual([expect.objectContaining({ wears: true, slug: slugs["fern"] })]);
        expect((await skinState("local-moss-skin")).shops).toEqual([expect.objectContaining({ wears: true, slug: slugs["moss"] })]);
      });

      it("never lets a hostile package reach a buyer", async () => {
        // A catalogue key under Adminium's name, from a file: refused, nothing kept. Live chat: a catalogue add-on this
        // harness never trusts as a developer's (Forms & surveys now is, for the reviews).
        const squat = await upload(
          skinBundle("skins/fernlight", (f) =>
            edit(f, "manifest.json", (m) => {
              m["key"] = "live-chat";
              m["publisher"] = { id: "adminium", name: "Adminium" };
            }),
          ),
        );
        expect([squat.status, squat.details["reason"]]).toEqual([422, "UPLOAD_NOT_LOCAL"]);
        // A script, an SVG, a path out of the package, a file over its cap: the package is refused.
        const refusedPackages: [string, (f: Record<string, Buffer>) => void][] = [
          ["script", (f) => ((f["js/app.js"] = Buffer.from("alert(1)")), edit(f, "manifest.json", (m) => assets(m).push("js/app.js")))],
          ["svg", (f) => ((f["img/logo.svg"] = Buffer.from("<svg onload=alert(1)/>")), edit(f, "manifest.json", (m) => assets(m).push("img/logo.svg")))],
          ["climb", (f) => edit(f, "manifest.json", (m) => assets(m).push("../manifest.json"))],
          ["huge", (f) => (f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n/*${"x".repeat(70 * 1024)}*/\n`))],
        ];
        for (const [name, change] of refusedPackages) {
          const reply = await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed(`local-${name}-skin`, name)(f);
              change(f);
            }),
          );
          if (reply.status === 422) continue;
          // A package the upload takes is never worn: attached to a venue, its config hands out no skin.
          await venue(name);
          ok(reply);
          ok(await installSkin(`local-${name}-skin`, db[name]!));
          expect((await config(`${at(name)}surface-config.json`)).skin, name).toBeUndefined();
          expect((await skinState(`local-${name}-skin`)).shops[0]?.problems.length, name).toBeGreaterThan(0);
        }
        // A second skin on a venue that wears one (one per customer surface): attached, and the venue keeps wearing
        // the first until a surface picks the second.
        ok(await upload(skinBundle("skins/fernlight", renamed("local-second-skin", "Second"))));
        expect((await installSkin("local-second-skin", db["fern"]!)).status).toBe(200);
        expect((await config(`${at("fern")}surface-config.json`)).skin?.key).toBe("local-fernlight-skin");
        // A skin for another major: refused at attach, by the contract the audience site speaks.
        await venue("future");
        ok(
          await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed("local-future-skin", "Future")(f);
              edit(f, "manifest.json", (m) => {
                ((m["addOn"] as Json)["skin"] as Json)["of"] = { app: "events", contract: "2.0" };
              });
            }),
          ),
        );
        const future = await installSkin("local-future-skin", db["future"]!);
        expect(future.status).toBe(422);
        expect(JSON.stringify(future.body)).toContain("SKIN_CONTRACT");
        // What skin.json may not hold: the package installs, the venue's site never wears it, and Studio says where.
        const breaks: [string, (s: Json) => void, string][] = [
          ["input", (s) => slotOf(s, "header").c!.push({ t: "input", name: "card" }), 'block type "input"'],
          ["script-link", (s) => slotOf(s, "home.hero").c!.push({ t: "link", to: "javascript:alert(1)", text: "{title}" }), "javascript:alert(1)"],
          ["far-link", (s) => slotOf(s, "home.hero").c!.push({ t: "link", to: "//evil.example/x", text: "{title}" }), "//evil.example/x"],
          ["unknown-prop", (s) => slotOf(s, "show.card").c!.push({ t: "text", text: "{item.slug}" }), "slug"],
          ["rules-slot", (s) => ((s["slots"] as Json)["checkout"] = { t: "stack", c: [] }), "checkout"],
          ["band-slot", (s) => ((s["slots"] as Json)["festival"] = { t: "stack", c: [] }), "festival"],
          ["legal-slot", (s) => ((s["slots"] as Json)["legal"] = { t: "stack", c: [] }), "legal"],
        ];
        for (const [name, change, said] of breaks) {
          ok(await upload(skinBundle("skins/fernlight", (f) => (renamed(`local-${name}-skin`, name)(f), edit(f, "skin.json", change)))));
          const shop = `b${name.replace(/-/g, "")}`;
          await venue(shop);
          ok(await installSkin(`local-${name}-skin`, db[shop]!));
          expect((await config(`${at(shop)}surface-config.json`)).skin, name).toBeUndefined();
          const state = await skinState(`local-${name}-skin`);
          expect(state.shops[0]?.wears, name).toBe(false);
          expect((state.shops[0]?.problems ?? []).map((q) => `${q.path} ${q.message}`).join(" | "), name).toContain(said);
        }
      }, 900_000);

      it("leaves out every rule of CSS that tries to leave its slot, in a real browser's parser", async () => {
        const slots = Object.fromEntries(HOSTILE_CSS.map((h, i) => [`header-${String(i)}`, h.css]));
        const { kept } = await filterInBrowser(slots, { container: "venue", appColors: ["--accent-soft"] });
        HOSTILE_CSS.forEach((h, i) => {
          const text = JSON.stringify(kept[`header-${String(i)}`] ?? []);
          for (const bad of h.mustNotKeep) expect(text, `${h.name}: ${bad}`).not.toContain(bad);
        });
      }, 120_000);

      it("draws the skin in a real browser, keeps the site's controls whole, and steps aside where it must", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          // Every wait of the page bounded, and each part of the walk said: on a loaded machine a slow step is named.
          page.setDefaultTimeout(45_000);
          const part = (name: string) => console.info(`[skins, ${engine}] ${name}`);
          const errors: string[] = [];
          const said: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          page.on("console", (m) => said.push(`${m.type()}: ${m.text()}`));
          const explain = async (e: unknown) => {
            throw new Error(`${String(e)}\nconsole: ${said.join(" | ").slice(0, 2000)}\nerrors: ${errors.join(" | ")}\nmain: ${(await page.locator("body").innerText().catch(() => "")).slice(0, 1500)}`);
          };
          const open = async (who: string, path: string, selector: string) => {
            await page.goto(`${server.base}${at(who)}${path}`);
            await page.waitForSelector(selector, { timeout: 30_000 }).catch(explain);
          };
          const face = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);
          const box = (selector: string) =>
            page.locator(selector).first().evaluate((el) => {
              const r = el.getBoundingClientRect();
              return { display: getComputedStyle(el).display, height: r.height, width: r.width };
            });
          const otherSlots = '[data-kit-slot]:not([data-kit-slot="header"]):not([data-kit-slot="footer"])';

          part("What's on");
          // What's on: the skin's header, footer and hero, and a card of the skin's for each show the venue lists.
          await open("fern", "", '[data-kit-slot="header"]');
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-fernlight-skin");
          for (const slot of ["footer", "home.hero", "show.card"]) await page.waitForSelector(`[data-kit-slot="${slot}"]`, { timeout: 20_000 }).catch(explain);
          expect(await page.locator('[data-kit-slot="home.hero"] h1').textContent()).toBe("Neon Circuit");
          expect(await page.locator('[data-kit-slot="show.card"]').count()).toBeGreaterThan(3);
          // The site's own controls, placed by the skin, each a real box a buyer can see and press.
          for (const host of ["nav", "theme", "account"]) {
            const where = `[data-kit-slot="header"] .kit-host[data-kit-host="${host}"]`;
            expect(await page.locator(where).getAttribute("data-kit-host-off"), host).toBeNull();
            expect(await page.locator(where).isVisible(), host).toBe(true);
            const b = await box(where);
            expect([b.display, b.height >= 24, b.width >= 24], host).toEqual(["block", true, true]);
          }
          expect(await page.locator('[data-kit-slot="header"] nav button').count()).toBeGreaterThan(1);
          // A card's link is the show's own address under the site's mount (a new tab opens the show).
          const href = await page.locator('[data-kit-slot="show.card"] a').first().getAttribute("href");
          expect(href).toMatch(new RegExp(`^${at("fern").replace(/[/.]/g, "\\$&")}events/[a-z0-9-]+$`));
          // The skin's colours and faces reached the page; What's on is a free screen in its faces.
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe(FERN.accent);
          expect(await face("main#wv-main")).toContain("Archivo");
          expect(await page.locator("main#wv-main[data-kit-rules-main]").count()).toBe(0);
          expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-kit-slot="header"]')!).contain)).toContain("paint");
          const heroSize = await page.locator('[data-kit-slot="home.hero"] h1').evaluate((el) => getComputedStyle(el).fontSize);
          expect(heroSize).toBe("64px");
          part("dark");
          // In dark too, the skin's own dark tokens win inside the venue's root (they were the venue's before).
          await page.locator('[data-kit-slot="header"] .kit-host[data-kit-host="theme"] button').click();
          await page.waitForFunction(() => document.documentElement.dataset["theme"] === "dark");
          expect(await page.locator("[data-wv-root]").evaluate((el) => getComputedStyle(el).getPropertyValue("--accent").trim())).toBe(FERN.dark);
          await page.locator('[data-kit-slot="header"] .kit-host[data-kit-host="theme"] button').click();
          await page.waitForFunction(() => document.documentElement.dataset["theme"] === "light");

          part("a show's page");
          // A show's page is a rules screen: only the header and the footer are the skin's, the main content in the
          // venue's own face. Reached by the card's own link, as a buyer clicks it.
          await page.locator('[data-kit-slot="show.card"] a', { hasText: "Velvet Hour" }).first().click();
          await page.waitForSelector("main#wv-main[data-kit-rules-main] h1", { timeout: 20_000 }).catch(explain);
          expect(page.url()).toBe(`${server.base}${at("fern")}events/velvet-hour`);
          expect(await page.locator(otherSlots).count()).toBe(0);
          expect(await face("main#wv-main")).toContain("Manrope");
          expect(await face("main#wv-main h1")).toContain("Manrope");

          part("checkout");
          // Checkout: tonight's show, two Standard tickets, the buyer's details, held; the order button is the kit's,
          // outside every slot, in its locked face and words (no amount), in the worn skin's accent.
          await open("fern", "events/neon-circuit", "main#wv-main[data-kit-rules-main] h1");
          for (let i = 0; i < 2; i += 1) await page.getByRole("button", { name: "One more Standard", exact: true }).first().click({ timeout: 20_000 }).catch(explain);
          await page.locator("#panel").getByRole("button", { name: /^Continue/ }).first().click({ timeout: 20_000 }).catch(explain);
          await page.waitForSelector("main#wv-main[data-kit-rules-main] #co-h", { timeout: 20_000 }).catch(explain);
          await page.locator("#f-name").fill("Ana Ruiz");
          await page.locator("#f-email").fill(`ana.ruiz.${engine}@fernlight.test`);
          await page.getByRole("button", { name: /^Hold my tickets/ }).first().click({ timeout: 20_000 }).catch(explain);
          const press = page.locator("[data-kit-contract]").first();
          await press.waitFor({ timeout: 30_000 }).catch(explain);
          expect(await page.locator(otherSlots).count()).toBe(0);
          expect(await press.evaluate((el) => el.closest("[data-kit-slot], [data-slot]") === null)).toBe(true);
          expect(await press.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Manrope");
          expect(await press.evaluate((el) => el.classList.contains("kit-contract") && !(el as HTMLButtonElement).disabled)).toBe(true);
          expect(await press.textContent()).not.toMatch(/[$€£]|\d/);
          expect(await press.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(FERN.accentRgb);
          expect(await face("#f-name")).toContain("Manrope");

          part("legal pages");
          // Contract 1.1: the venue's legal pages, written in Studio and drawn by the venue on a rules screen (only the
          // header and the footer the skin's, the text in the venue's own face), the terms with how the contract is
          // made; the legal band after the footer, outside every slot, linking each page written; the skin's footer
          // repeating the links read-only.
          const on = `?connectionId=${encodeURIComponent(db["fern"]!)}`;
          for (const [kind, body] of Object.entries({ legal_notice: "Waveform Venue Ltd", privacy: "We keep your name and e-mail.", terms: "## Tickets\nThe venue's terms." })) {
            ok(await staff.put(`/api/v1/legal/apps/events/drafts/${kind}${on}`, { body }));
          }
          ok(await staff.post(`/api/v1/legal/apps/events/publish${on}`, {}));
          await open("fern", "legal/terms", "main#wv-main[data-kit-rules-main] h1");
          expect(await page.locator(otherSlots).count()).toBe(0);
          expect(await page.locator("main#wv-main h1").textContent()).toBe("Terms and conditions");
          expect(await face("main#wv-main h1")).toContain("Manrope");
          expect(await page.locator('[data-legal="contract-steps"]').textContent()).toContain("How your contract is made");
          const band = page.locator("[data-kit-band]");
          await band.waitFor({ timeout: 30_000 }).catch(explain);
          expect(await band.evaluate((el) => el.closest("[data-kit-slot], [data-slot]") === null)).toBe(true);
          expect(await band.locator("a").allTextContents()).toEqual(["Legal notice", "Terms and conditions", "Privacy"]);
          expect(await band.locator("a").nth(1).getAttribute("href")).toBe(`${at("fern")}legal/terms`);
          expect(await band.locator("a").nth(1).getAttribute("aria-current")).toBe("page");
          expect(await page.locator('[data-kit-slot="footer"]').textContent()).toContain("Privacy");

          part("my tickets");
          // My tickets (signing in, for a buyer nobody knows yet) is a rules screen too, at its own address.
          await open("fern", "my-tickets", '[data-kit-slot="header"]');
          await page.waitForSelector("main#wv-main[data-kit-rules-main]", { timeout: 20_000 }).catch(explain);
          expect(await page.locator(otherSlots).count()).toBe(0);
          expect(await face("main#wv-main")).toContain("Manrope");

          part("390");
          // On a phone: the nav is the site's own tab bar, so the header's nav is handed as off and the skin's header
          // stays; the skin's `@container venue` rules size the hero for the venue's width.
          await page.setViewportSize({ width: 390, height: 844 });
          await open("fern", "", '[data-kit-slot="home.hero"]');
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-fernlight-skin");
          expect(await page.locator('[data-kit-slot="header"]').count()).toBe(1);
          expect(await page.locator('[data-kit-slot="header"] .kit-host[data-kit-host="nav"]').getAttribute("data-kit-host-off")).toBe("");
          for (const host of ["theme", "account"]) expect(await page.locator(`[data-kit-slot="header"] .kit-host[data-kit-host="${host}"]`).isVisible(), host).toBe(true);
          expect(await page.locator('[data-kit-slot="home.hero"] h1').evaluate((el) => getComputedStyle(el).fontSize)).toBe("40px");
          await page.setViewportSize({ width: 1280, height: 900 });

          part("skin off");
          // The site without its skin: the venue's own look.
          await open("fern", "?skin=off", "[data-wv-root] header");
          await page.waitForSelector("main#wv-main", { timeout: 20_000 });
          expect(await page.locator("[data-kit-slot]").count()).toBe(0);
          expect(await page.getAttribute("html", "data-kit-skin")).toBeNull();

          part("moss");
          // The second venue's site wears its own skin.
          await open("moss", "", '[data-kit-slot="header"]');
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-moss-skin");

          part("a hiding skin");
          // A skin that hides the site's controls, and one that tries to cover the page: the venue's own header, and
          // the cover left out.
          await venue("hide");
          ok(
            await upload(
              skinBundle("skins/fernlight", (f) => {
                renamed("local-hide-skin", "Hide")(f);
                f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n.tools{display:none}\n`);
                f["css/footer.css"] = Buffer.from(`${(f["css/footer.css"] as Buffer).toString("utf8")}\n.ft ~ *{display:none}\nmain{display:none}\n.ft{position:fixed;inset:0;z-index:999}\n`);
              }),
            ),
          );
          ok(await installSkin("local-hide-skin", db["hide"]!));
          await open("hide", "", '[data-kit-slot="footer"]');
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-hide-skin");
          expect(await page.locator('[data-kit-slot="header"]').count()).toBe(0);
          expect(await page.locator("[data-wv-root] header button").first().isVisible()).toBe(true);
          expect(await page.locator("main#wv-main").isVisible()).toBe(true);
          expect(await page.locator('[data-kit-slot="footer"]').evaluate((el) => getComputedStyle(el.firstElementChild ?? el).position)).not.toBe("fixed");
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 600_000);
    });
  });
});
