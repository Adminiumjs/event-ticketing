/**
 * THE VENUE'S LANDING PAGES INSIDE THE AUDIENCE SITE, ON A BUILT ADMINIUM, AS
 * THE ROLES THAT USE THEM.
 *
 * Event Ticketing installed with its built sides; then the Landing pages
 * add-on uploaded and attached to it, the privacy notice set (the pages
 * door's rule), and pages made as the add-on's editor makes them: "Our story"
 * published and live, "Private hire" a draft. On each engine, on a server
 * with sites (the e2e boot's `E2E_EXPERIMENTAL_SITES`), where the site asks
 * for the site page format:
 *
 *  - before the add-on, the config names no pages: the site needs none, and
 *    `/pages/our-story` is its own not-found page;
 *  - with it, the config asked with `?pages=2` names the install's `_pages/`
 *    folder and a list in that format (`?v=2`), which names only the live
 *    page; asked as an older build asks, it names no pages at all;
 *  - a page read with `?v=2` is a one-page site document; read as an older
 *    build reads it, it is the one same 404; the draft's document is the same
 *    404 as an address nobody made; an address Adminium keeps for itself
 *    (`sign-in`) and a second page at a live page's address (a clash) never go
 *    live, so the site never names nor draws them;
 *  - the page's address carries its title in the document's own `<head>`
 *    (the skin contract's `pages.format: 2` asks for it);
 *  - in a real browser, `/pages/our-story` draws the site-format page inside
 *    the site's header and footer, the tab and the description its own, the nav naming
 *    it after the venue's places as the page showing and the footer linking
 *    it; What's on's nav opens it; the draft's address is the site's own
 *    "This page doesn't exist";
 *  - the box office manager's door links the announcement to the page (the
 *    site then draws the link, and follows it), and the manager's Skin pane
 *    lists the live page with its address; the box office's own write of that
 *    link is refused (403), and its pane names no pages (the skin is the
 *    manager's).
 *
 * And on a server without sites, with a Landing pages that writes version 1
 * pages (skipped where the checkout's writes the site format, which needs
 * sites), the same site shows the same page from version 1, as before.
 *
 * It runs with `ADMINIUM_CONTRACT=1` where a built Adminium (one that serves
 * the site format, 0.3.96) and a built add-ons checkout are, after
 * `npm run build:surface`.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { readShopPage, shopPageHead } from "@adminiumjs/skin-kit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { servedPage } from "../app/pages.ts";
import { AdminiumStaff } from "../data/adminiumStaff.ts";
import { createSessionTransport } from "@adminiumjs/app-kit/staff";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import type { StaffConfig } from "../staffConnection.ts";
import { ADD_ONS_REPO, ADMINIUM_REPO, addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Server } from "../testing/contract-harness.ts";

type Row = Record<string, unknown>;
type Who = "manager" | "box";
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "events", "customer", "index.html")) && existsSync(join(REPO, "dist-surface", "events", "staff", "index.html"));
/** Whether the Adminium under test is 0.3.96 or later, as its server's own package says: the first to serve the site format. */
const sitesServed = (() => {
  try {
    const version = (JSON.parse(readFileSync(join(ADMINIUM_REPO, "apps", "server", "package.json"), "utf8")) as { version?: string }).version ?? "";
    const [major = 0, minor = 0, patch = 0] = version.split(/[.-]/).map(Number);
    return major > 0 || minor > 3 || (minor === 3 && patch >= 96);
  } catch {
    return false;
  }
})();
const why = missing() ?? missingAddOn("pages") ?? (built ? null : "no built sides (npm run build:surface)") ?? (sitesServed ? null : "an Adminium before the site page format (0.3.96)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the pages contract must run here, and cannot: ${why}`);
// Files run one at a time, each server stopped before the next boots: every file takes the same ports.
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const MOUNT = "/apps/events/customer/";
/** Whether the checkout's Landing pages writes its pages in the site format (`addOn.landing.format: 2`), which needs sites. */
const pagesWritesSites = (() => {
  try {
    return (JSON.parse(readFileSync(join(ADD_ONS_REPO, "packages", "pages", "manifest.json"), "utf8")) as { addOn?: { landing?: { format?: unknown } } }).addOn?.landing?.format === 2;
  } catch {
    return false;
  }
})();

/** A Landing page's published document. */
const doc = (title: string, text: string) => ({
  v: 1,
  title,
  description: `${title}: how Waveform began.`,
  blocks: [
    { id: "h", kind: "hero", heading: title, text },
    { id: "t", kind: "text", text: "A band with nowhere to play borrowed the casting shed for one night.\n\nTwo hundred people came." },
  ],
});

/** One server, with sites or without: the same venue and pages on each. */
function onAServer(sites: boolean, slot: number) {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available || (!sites && pagesWritesSites))(`on ${engine}${!sites && pagesWritesSites ? " — skipped: the checkout's Landing pages writes the site format, which needs sites" : ""}`, () => {
      let server: Server;
      let staff: Caller;
      let before: { pages?: unknown } = {};
      let connectionId = "";
      let table = "";
      const people = {} as Record<Who, { caller: Caller; email: string; password: string }>;
      /** The first refusal of each try to make a page live at an address it may not have. */
      const refused: Record<string, number> = {};

      /** Somebody holding one of the app's roles, signed in. */
      async function person(who: Who, slug: string): Promise<void> {
        const roles = ok(await staff.get<{ data?: { id: string; slug: string }[]; roles?: { id: string; slug: string }[] }>("/api/v1/roles"));
        const role = (roles.data ?? roles.roles ?? []).find((r) => r.slug === slug);
        expect(role, slug).toBeDefined();
        const email = `${who}.pages.${engine}@waveform.test`;
        const password = `pages-${Math.random().toString(36).slice(2)}-${String(Date.now())}Aa1!`;
        const invited = await staff.post("/api/v1/users", { email, name: who, roleIds: [role!.id] });
        const token = JSON.stringify(invited.body).match(/\/reset\/([A-Za-z0-9_-]+)/)![1]!;
        ok(await new Caller(server.base, { origin: server.base }).post("/api/v1/auth/password/reset", { token, newPassword: password }));
        const caller = new Caller(server.base, { origin: server.base });
        ok(await caller.post("/api/v1/auth/login", { email, password }));
        people[who] = { caller, email, password };
      }

      /** The box office's own door, as its screens open it for this person. */
      async function doorOf(who: Who | "admin"): Promise<AdminiumStaff> {
        const caller = who === "admin" ? staff : people[who].caller;
        const read = async () => ok(await caller.get<StaffConfig>("/apps/events/staff/surface-config.json"));
        const cfg = await read();
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          installId: cfg.installId ?? null,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          refreshToken: async () => (await read()).csrfToken,
          fetchImpl: caller.fetchAs(),
        });
        return new AdminiumStaff(transport, cfg);
      }

      /** A page as its editor makes it: a draft first, then, with `live`, published and switched live. */
      async function made(values: Row, live: Row | null): Promise<number> {
        const added = await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/${table}`, { values });
        if (![200, 201].includes(added.status)) return added.status;
        if (live === null) return 0;
        const id = String((added.body as { data: Row }).data["id"]);
        const patched = await staff.patch(`/api/v1/data/${connectionId}/${table}/${id}`, { values: { state: "live", published: JSON.stringify(live), published_at: "2026-07-14 09:00:00" }, from: "draft" });
        return [200, 201].includes(patched.status) ? 0 : patched.status;
      }

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + (slot * ENGINES.length + index) * PORTS_PER_ENGINE, DEMO_START, { database: `events_pages_${sites ? "sites" : "v1"}_${engine}${SUFFIX}`, env: { E2E_EXPERIMENTAL_SITES: sites ? "true" : "false" } });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const connections = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections"));
        connectionId = connections.connections.find((c) => c.name === "northwind")!.id;
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        const app = appBundle({ built: true });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [] }));
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        // The venue's one settings row: the install seeds it, and the box office types the venue's details into it.
        const owner = await doorOf("admin");
        const seeded = (await owner.rows("settings"))[0]!;
        await owner.update("settings", seeded.id, { venue_name: "Waveform", address: "14 Foundry Lane", contact_email: "hello@waveform.example" });
        before = ok(await new Caller(server.base).get<{ pages?: unknown }>(`${MOUNT}surface-config.json?pages=2`));
        // The Landing pages add-on, on the venue's database and attached to Event Ticketing; the privacy notice its pages need.
        const pages = addOnBundle("pages");
        const upload = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(pages.integrity)}`, pages.buffer);
        if (![200, 201].includes(upload.status)) throw new Error(`pages upload: ${JSON.stringify(upload.body).slice(0, 800)}`);
        ok(await staff.post("/api/v1/add-ons", { key: pages.key, version: pages.version, attachTo: ["events"], connectionId }));
        ok(await staff.put("/api/v1/privacy/notice", { businessName: "Waveform", noticeUrl: "https://waveform.example/privacy" }));
        // Its pages table, as the database has it (never one of Event Ticketing's own `events_` tables).
        const schema = JSON.stringify(ok(await staff.get<unknown>(`/api/v1/connections/${connectionId}/schema`)));
        table = [...new Set([...schema.matchAll(/"([a-z0-9_]*pages)"/g)].map((m) => m[1]!))].find((name) => !name.startsWith("events_") && !name.startsWith("adminium")) ?? "";
        if (table === "") throw new Error(`no pages table in ${schema.slice(0, 1500)}`);
        const story = await made({ name: "Our story", slug: "our-story", language: "en-US", draft: JSON.stringify(doc("Our story", "How a foundry became two rooms.")) }, doc("Our story", "How a foundry became two rooms."));
        if (story !== 0) throw new Error(`"Our story" did not go live: ${String(story)}`);
        await made({ name: "Private hire", slug: "private-hire", language: "en-US", draft: JSON.stringify(doc("Private hire", "Still being written.")) }, null);
        // An address Adminium keeps for itself, and a second page at the live page's address: neither may go live.
        refused["sign-in"] = await made({ name: "Sign in", slug: "sign-in", language: "en-US", draft: JSON.stringify(doc("Sign in", "Type your password.")) }, doc("Sign in", "Type your password."));
        refused["our-story"] = await made({ name: "Our story again", slug: "our-story", language: "en-US", draft: JSON.stringify(doc("Another story", "A clash.")) }, doc("Another story", "A clash."));
        await person("manager", "events-box-office-manager");
        await person("box", "events-box-office");
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("names no pages before the add-on is attached: the site needs none", () => {
        expect(before.pages).toBeUndefined();
      });

      it("names its pages folder in the config once attached, lists the live page only, and keeps a reserved or taken address off", async () => {
        const visitor = new Caller(server.base);
        const config = ok(await visitor.get<{ pages?: { base: string; list: string } }>(`${MOUNT}surface-config.json?pages=2`));
        expect(config.pages).toEqual({ base: `${MOUNT}_pages/`, list: `${MOUNT}_pages/index.json${sites ? "?v=2" : ""}` });
        // A build that does not ask for the site format is named no pages on a server with sites.
        const older = ok(await visitor.get<{ pages?: unknown }>(`${MOUNT}surface-config.json`));
        if (sites) expect(older.pages).toBeUndefined();
        else expect(older.pages).toEqual(config.pages);
        const list = ok(await visitor.get<{ pages: { address: string; title: string }[] }>(config.pages!.list));
        expect(list.pages.map((p) => [p.address, p.title])).toEqual([["our-story", "Our story"]]);
        // The live page's document, as the site reads it (`?v=2`): the site format with sites, version 1 without.
        const live = await fetch(`${server.base}${MOUNT}_pages/our-story?v=2`);
        const body = (await live.json()) as unknown;
        expect(live.status, JSON.stringify(body).slice(0, 1500)).toBe(200);
        const read = servedPage(body);
        expect(read, JSON.stringify(body).slice(0, 1500)).not.toBeNull();
        expect(read!.v, JSON.stringify(body).slice(0, 1500)).toBe(sites ? 2 : 1);
        expect(shopPageHead(read)?.title, JSON.stringify(body).slice(0, 1500)).toBe("Our story");
        expect(readShopPage(read, { kind: "served" }), JSON.stringify(body).slice(0, 1500)).toMatchObject({ ok: true, format: sites ? 2 : 1 });
        // Read as an older build reads it: the one same 404 on a server with sites.
        const asBefore = await fetch(`${server.base}${MOUNT}_pages/our-story`);
        expect(asBefore.status).toBe(sites ? 404 : 200);
        // The reserved address and the clash were refused on their way to live, and the live page is still its own.
        expect(refused["sign-in"], "a page at sign-in went live").toBeGreaterThanOrEqual(400);
        expect(refused["our-story"], "a second page at our-story went live").toBeGreaterThanOrEqual(400);
        expect(shopPageHead(read)?.description).toBe("Our story: how Waveform began.");
        const [draft, nobody, reserved] = await Promise.all(["private-hire", "nobody-made-this", "sign-in"].map((a) => fetch(`${server.base}${MOUNT}_pages/${a}?v=2`)));
        expect([draft!.status, nobody!.status, reserved!.status]).toEqual([404, 404, 404]);
        // The same answer either way, but for the request's own id.
        const bare = async (res: Response) => ({ ...((await res.json()) as { error: Row }).error, requestId: null });
        expect(await bare(draft!)).toEqual(await bare(nobody!));
      });

      it("draws the page's own head on its address, for a crawler that runs no script", async () => {
        const html = await (await fetch(`${server.base}${MOUNT}pages/our-story`)).text();
        expect(html).toMatch(/<title>Our story(?: [—·] [^<]*)?<\/title>/);
      });

      it("draws the live page at /pages/our-story inside the site, and the draft as the site's own 404", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          /** Wait for a part of the page; on a timeout, say what the page drew and what it said. */
          const drawn = (selector: string) =>
            page.waitForSelector(selector, { timeout: 30_000 }).catch(async (error: unknown) => {
              throw new Error(`${String(error)}\nthe page at ${page.url()} drew: ${(await page.locator("body").innerText()).slice(0, 1500)}\nerrors: ${errors.join("; ")}`);
            });
          await page.goto(`${server.base}${MOUNT}pages/our-story`);
          await drawn("main#wv-main .kit-page h1");
          expect(await page.locator("main#wv-main .kit-page").getAttribute("data-format")).toBe(sites ? "2" : "1");
          expect(await page.locator("main#wv-main .kit-page h1").textContent()).toBe("Our story");
          expect(await page.locator("main#wv-main .kit-page").textContent()).toContain("Two hundred people came.");
          expect(await page.locator("[data-slot='header']").count()).toBe(1);
          expect(await page.locator("footer").textContent()).toContain("Our story");
          await page.waitForFunction(() => document.title === "Our story · Waveform", undefined, { timeout: 10_000 });
          expect(await page.locator('meta[name="description"]').getAttribute("content")).toBe("Our story: how Waveform began.");
          // The nav names it after the venue's places, as the page showing; nothing of the page is markup or a script.
          const nav = page.locator('[data-slot="header"] nav[aria-label="Main"] button');
          const named = await nav.allTextContents();
          expect([named[0], named.at(-1)]).toEqual(["What's on", "Our story"]);
          expect(await nav.filter({ hasText: "Our story" }).getAttribute("aria-current")).toBe("page");
          expect(await page.locator("main .kit-page script, main .kit-page [onclick]").count()).toBe(0);
          // From What's on's nav, the same page, at its own address.
          await page.goto(`${server.base}${MOUNT}`);
          await drawn('[data-slot="header"] nav button:has-text("Our story")');
          await nav.filter({ hasText: "Our story" }).click();
          await drawn("main#wv-main .kit-page h1");
          await page.waitForURL((url) => url.pathname === `${MOUNT}pages/our-story`, { timeout: 10_000 });
          // The draft, and an address Adminium keeps: the site's own "This page doesn't exist".
          for (const address of ["private-hire", "sign-in"]) {
            await page.goto(`${server.base}${MOUNT}pages/${address}`);
            await drawn(`main#wv-main h1:has-text("This page doesn't exist")`);
            expect(await page.locator(".kit-page").count(), address).toBe(0);
          }
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 180_000);

      it("lets the manager link the announcement to the live page, and refuses the box office's write of it", async () => {
        const row = (await (await doorOf("manager")).rows("settings"))[0] as Row & { id: number };
        const link = { announcement_text: "Read how the venue began.", announcement_link: "page:our-story", announcement_link_label: "Our story" };
        // The box office keeps the venue's other settings, never the site's look: its write is refused.
        const refused = await (await doorOf("box")).update("settings", row.id, { announcement_link: "page:our-story" }).then(() => null, (error: unknown) => error as { status?: number });
        expect(refused?.status, "the box office's write of the announcement's link").toBe(403);
        await (await doorOf("manager")).update("settings", row.id, link);
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          await page.goto(`${server.base}${MOUNT}`);
          const ann = page.locator('[role="region"][aria-label="Announcement"] a', { hasText: "Our story" });
          await ann.waitFor({ timeout: 30_000 });
          expect(await ann.getAttribute("href")).toBe(`${MOUNT}pages/our-story`);
          await ann.click();
          await page.waitForSelector("main#wv-main .kit-page h1", { timeout: 30_000 });
        } finally {
          await browser.close();
        }
      }, 180_000);

      it("lists the live page in the manager's Skin pane, and none for the box office, whose the skin is not", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          for (const who of ["manager", "box"] as const) {
            const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
            const signed = await context.request.post(`${server.base}/api/v1/auth/login`, { data: { email: people[who].email, password: people[who].password }, headers: { origin: server.base } });
            expect(signed.status(), who).toBe(200);
            const page = await context.newPage();
            await page.goto(`${server.base}/apps/events/staff/skin`);
            if (who === "manager") {
              const link = page.locator('[aria-labelledby="wv-sk-pages-h"] li a');
              await link.first().waitFor({ timeout: 30_000 });
              expect(await link.allTextContents()).toEqual(["Our story (opens in a new tab)"]);
              expect(await link.getAttribute("href")).toBe(`${server.base}${MOUNT}pages/our-story`);
              // The announcement's link names the page as the pane offers it.
              expect(await page.locator("#wv-sk-ann-link").inputValue()).toBe("page:our-story");
            } else {
              await page.waitForSelector("text=The skin is a box office manager's to set.", { timeout: 30_000 });
              expect(await page.locator("#wv-sk-pages-h").count()).toBe(0);
            }
            await context.close();
          }
        } finally {
          await browser.close();
        }
      }, 180_000);
    });
  });
}

describe.skipIf(why !== null)(`the venue's Landing pages inside the audience site on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  describe("with sites, in the site page format", () => onAServer(true, 0));
  describe("without sites, in version 1 as before", () => onAServer(false, 1));
});
