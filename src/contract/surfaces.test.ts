/**
 * SEVERAL CUSTOMER SURFACES, ON A BUILT ADMINIUM (0.3.83+).
 *
 * Event Ticketing installed with its built sides and the manifest that ships,
 * on a server with sites (the e2e boot's `E2E_EXPERIMENTAL_SITES`, said
 * outright: a Pages that writes the site format needs it), whose public
 * settings read is `everySurface` (with the legal kit's "Cancel a
 * contract"); the Landing pages add-on attached with "Our story" live. The
 * owner adds two surfaces beside the venue's own, each on a domain of its
 * own: "Members", open to the guests the venue invited, and "Shut", switched
 * off. Driven through the site's own door (`AdminiumAudience`, its fetch
 * listening for the surface) and its own config read, as a browser on each
 * domain asks:
 *
 * - the config names each surface (`surfaceOf`), and serves the switched-off
 *   one, so the site can say closed beside its legal pages;
 * - a stranger on Members is refused the shows with
 *   `401 SURFACE_SIGN_IN_REQUIRED`, heard as the sign-in gate, and still reads
 *   the settings (the venue's name and address); the venue's own address is
 *   open to all, as it always was;
 * - on Shut the shows are refused `403 SURFACE_CLOSED`, heard as closed; the
 *   settings still read;
 * - a sign-in link (and its code) asked for on Members, used on the venue's
 *   own address, is refused `409 SURFACE_ELSEWHERE` having spent nothing,
 *   with Members' address;
 * - in a real browser on each domain: Shut draws "This site is closed" in place
 *   of What's on, with no nav, and a legal page and "Cancel a contract" open
 *   behind it; Members asks a stranger to sign in, saying why, for My tickets
 *   and for "Our story" alike (no page drawn); the Members link opened on the
 *   venue's own address goes to Members and signs in there: an address the
 *   venue did not invite meets "This site is for invited guests", an invited
 *   one is let in;
 * - last, the venue's key taken back: its config answers `503 SURFACE_CLOSED`,
 *   which the site reads as closed and draws alone.
 *
 * It runs where a built Adminium and a built add-ons checkout (the Landing
 * pages add-on) are, after `npm run build:surface`, and says why it skipped
 * otherwise.
 */
import { existsSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { surfaceOf, type Gate } from "../app/gate.ts";
import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { AdminiumStaff } from "../data/adminiumStaff.ts";
import { createSessionTransport } from "@adminiumjs/app-kit/staff";
import { ApiError } from "../data/wire.ts";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { resolveSurfaceConfig } from "../publicConfig.ts";
import type { StaffConfig } from "../staffConnection.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";

type Row = Record<string, unknown>;
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "events", "customer", "index.html")) && existsSync(join(REPO, "dist-surface", "events", "staff", "index.html"));
const why = missing() ?? missingAddOn("pages") ?? (built ? null : "no built sides (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the surfaces contract must run here, and cannot: ${why}`);
vi.setConfig({ testTimeout: 240_000 });
// Files run one at a time, each server stopped before the next boots: every file takes the same ports.
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };

/** The surfaces' own domains: made up, never resolved (the request names each as its `Host`). */
const MEMBERS = "members.waveform-guests.dev";
const SHUT = "closed.waveform-guests.dev";
const MADE_UP = new Set([MEMBERS, SHUT]);
const MOUNT = "/apps/events/customer/";
const CONFIG = `${MOUNT}surface-config.json`;

/** A Landing page's published document. */
const doc = (title: string, text: string) => ({ v: 1, title, description: `${title}: how Waveform began.`, blocks: [{ id: "h", kind: "hero", heading: title, text }] });

/**
 * A browser on one of the venue's domains: Node's fetch always says the address it dials as the `Host`, so this one
 * dials the server and says the domain, as a request that came through the domain's DNS does.
 */
function on(base: string, host: string): typeof fetch {
  const origin = `https://${host}`;
  return ((input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(String(input), base);
      const headers = Object.fromEntries(new Headers(init?.headers).entries());
      const dial = new URL(base);
      const req = request({ hostname: dial.hostname, port: dial.port, path: `${url.pathname}${url.search}`, method: init?.method ?? "GET", headers: { ...headers, host, origin } }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const status = res.statusCode ?? 500;
          const body = status === 204 || status === 304 ? null : Buffer.concat(chunks);
          const out = new Headers();
          for (const [name, value] of Object.entries(res.headers)) if (typeof value === "string") out.set(name, value);
          resolve(new Response(body, { status, headers: out }));
        });
      });
      req.on("error", reject);
      if (init?.body !== undefined && init.body !== null) req.write(typeof init.body === "string" ? init.body : Buffer.from(init.body as ArrayBuffer));
      req.end();
    })) as typeof fetch;
}

describe.skipIf(why !== null)(`several customer surfaces, on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      const stranger = `stranger.${engine}@waveform.dev`;
      const invited = `member.${engine}@waveform.dev`;

      /** The site as a browser on `host` opens it: its config read there, its door speaking there, what it heard. */
      async function siteOn(host: string): Promise<{ door: AdminiumAudience; doc: Record<string, unknown>; heard: Gate[] }> {
        const fetchImpl = on(server.base, host);
        const served = (await (await fetchImpl(`${server.base}${CONFIG}`)).json()) as Record<string, unknown>;
        const heard: Gate[] = [];
        const door = new AdminiumAudience(
          { baseUrl: server.base, publishableKey: String(served["publishableKey"]), publicKeys: (served["publicKeys"] ?? {}) as Record<string, string>, tables: served["tables"] as Record<string, string> },
          { fetch: fetchImpl, storage: null, ears: { refused: (gate) => heard.push(gate) } },
        );
        return { door, doc: served, heard };
      }

      /** The sign-in link and code the outbox sent `email` since the sink held `after` messages. */
      async function signInMail(email: string, after: number): Promise<{ token: string; code: string }> {
        const mail = await until(async () => {
          const all = (await (await fetch(`${server.sink}/messages`)).json()) as { to: string[]; text: string }[];
          return all.slice(after).find((m) => m.to.includes(email) && /\/c#[A-Za-z0-9_-]+/.test(m.text));
        }, `a sign-in link for ${email}`, 150_000);
        return { token: /\/c#([A-Za-z0-9_-]+)/.exec(mail.text)![1]!, code: /\b(\d{6})\b/.exec(mail.text)?.[1] ?? "" };
      }
      const sinkCount = async () => ((await (await fetch(`${server.sink}/messages`)).json()) as unknown[]).length;

      /** The box office's own door, as the operator opens it. */
      async function staffDoor(): Promise<AdminiumStaff> {
        const read = async () => ok(await staff.get<StaffConfig>("/apps/events/staff/surface-config.json"));
        const cfg = await read();
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          installId: cfg.installId ?? null,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          refreshToken: async () => (await read()).csrfToken,
          fetchImpl: staff.fetchAs(),
        });
        return new AdminiumStaff(transport, cfg);
      }

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START, { database: `events_surfaces_${engine}${SUFFIX}`, env: { E2E_EXPERIMENTAL_SITES: "true" } });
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
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        // The venue's one settings row: the install seeds it, and the box office types the venue's details into it.
        const owner = await staffDoor();
        const seeded = (await owner.rows("settings"))[0]!;
        await owner.update("settings", seeded.id, { venue_name: "Waveform", address: "14 Foundry Lane", contact_email: "hello@waveform.example" });
        // The Landing pages add-on attached, the privacy notice its pages need, and "Our story" live.
        const pages = addOnBundle("pages");
        const upload = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(pages.integrity)}`, pages.buffer);
        if (![200, 201].includes(upload.status)) throw new Error(`pages upload: ${JSON.stringify(upload.body).slice(0, 800)}`);
        ok(await staff.post("/api/v1/add-ons", { key: pages.key, version: pages.version, attachTo: ["events"], connectionId }));
        ok(await staff.put("/api/v1/privacy/notice", { businessName: "Waveform", noticeUrl: "https://waveform.example/privacy" }));
        const schema = JSON.stringify(ok(await staff.get<unknown>(`/api/v1/connections/${connectionId}/schema`)));
        const table = [...new Set([...schema.matchAll(/"([a-z0-9_]*pages)"/g)].map((m) => m[1]!))].find((name) => !name.startsWith("events_") && !name.startsWith("adminium")) ?? "";
        if (table === "") throw new Error(`no pages table in ${schema.slice(0, 1500)}`);
        const story = doc("Our story", "How a foundry became two rooms.");
        const made = await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/${table}`, { values: { name: "Our story", slug: "our-story", language: "en-US", draft: JSON.stringify(story) } });
        if (![200, 201].includes(made.status)) throw new Error(`"Our story": ${JSON.stringify(made.body).slice(0, 800)}`);
        const added = made.body;
        ok(await staff.patch(`/api/v1/data/${connectionId}/${table}/${String(added.data["id"])}`, { values: { state: "live", published: JSON.stringify(story), published_at: "2026-07-14 09:00:00" }, from: "draft" }));
        // The owner's surfaces beside the venue's own, each on a domain of its own; one address invited to Members.
        ok(await staff.put("/api/v1/surfaces/events/customer-surfaces", { surfaces: [{ id: "main" }, { id: "members", name: "Members", audience: "group" }, { id: "shut", name: "Shut", open: false }] }));
        ok(await staff.put("/api/v1/surfaces/domains", { domains: { [MEMBERS]: { appKey: "events", side: "customer", surface: "members" }, [SHUT]: { appKey: "events", side: "customer", surface: "shut" } } }));
        ok(await staff.post("/api/v1/surfaces/events/customer-surfaces/members/members", { email: invited }));
        // Both addresses are the venue's buyers (a sign-in link goes only to an address with an account; any other
        // gets a decoy nobody is sent).
        for (const email of [stranger, invited]) await (await staffDoor()).create("customers", { email, name: email.split("@")[0]! });
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("installs the manifest that keeps the settings read and Cancel a contract open on every surface, and nothing else", () => {
        const manifest = JSON.parse(readFileSync(join(REPO, "manifest.json"), "utf8")) as { publicAccess: { table: string; methods: string[]; key?: string; everySurface?: true }[] };
        expect(manifest.publicAccess.filter((e) => e.everySurface === true).map((e) => `${e.key ?? "customer"} ${e.methods.join()} ${e.table}`)).toEqual(["customer GET settings", "customer POST withdrawals"]);
      });

      it("names each surface in its config, and serves the switched-off one", async () => {
        expect(surfaceOf((await siteOn(MEMBERS)).doc["surface"])).toEqual({ id: "members", name: "Members", audience: "group", open: true, primary: MEMBERS });
        // Adminium serves a switched-off surface only to an app that keeps something open on every surface.
        expect(surfaceOf((await siteOn(SHUT)).doc["surface"])).toMatchObject({ id: "shut", open: false });
        const own = ok(await new Caller(server.base).get<Record<string, unknown>>(CONFIG));
        expect(surfaceOf(own["surface"])).toMatchObject({ id: "main", audience: "open", open: true });
      });

      it("refuses a stranger on Members the shows, heard as the sign-in gate, and still reads the venue's settings", async () => {
        const { door, heard } = await siteOn(MEMBERS);
        const venue = await door.venue();
        expect(venue.settings["venue_name"]).toBe("Waveform");
        expect([venue.events, venue.rooms, venue.types]).toEqual([[], [], []]);
        expect(heard).toContain("sign-in");
        // The venue's own address is open to all, as it always was.
        const own = await siteOn("127.0.0.1");
        expect((await own.door.venue()).settings["venue_name"]).toBe("Waveform");
        expect(own.heard).toEqual([]);
      });

      it("keeps the settings on the switched-off surface, and nothing else", async () => {
        const { door, heard } = await siteOn(SHUT);
        const venue = await door.venue();
        expect(venue.settings["venue_name"]).toBe("Waveform");
        expect([venue.events, venue.rooms, venue.days]).toEqual([[], [], []]);
        expect(heard).toContain("closed");
        expect(heard).not.toContain("sign-in");
      });

      it("refuses a Members sign-in link and its code on the venue's own address, having spent nothing, with Members' address", async () => {
        const before = await sinkCount();
        await (await siteOn(MEMBERS)).door.signIn(stranger);
        const { token, code } = await signInMail(stranger, before);
        expect(code).toMatch(/^\d{6}$/);
        const own = (await siteOn("127.0.0.1")).door;
        for (const tried of [own.openSignIn(token), own.verify(stranger, code)]) {
          const error = await tried.then(() => null, (e: unknown) => e);
          expect(error).toBeInstanceOf(ApiError);
          expect((error as ApiError).code).toBe("SURFACE_ELSEWHERE");
          expect(new URL(String((error as ApiError).params["home"])).host).toBe(MEMBERS);
        }
        // Spent nothing: the same link opens on Members, which then says this address is not on its list.
        const there = await siteOn(MEMBERS);
        const opened = await there.door.openSignIn(token).then(() => null, (e: unknown) => e);
        expect((opened as ApiError | null)?.code).toBe("SURFACE_NOT_MEMBER");
        expect(there.heard).toContain("not-member");
      });

      it("draws each gate in a real browser on each domain, with the legal pages open behind them", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          const page = await context.newPage();
          // The site as a browser on `host` asks for it: every request goes to this server naming the domain as its
          // `Host` (a browser always names the port it dials, so the request goes through Node, as `on` sends it). A
          // request to one of the made-up domains (the site leaving for Members) names that domain.
          let host = SHUT;
          const asked: string[] = [];
          await context.route("**/*", async (route) => {
            const req = route.request();
            const url = new URL(req.url());
            asked.push(url.pathname);
            const res = await on(server.base, MADE_UP.has(url.hostname) ? url.hostname : host)(`${server.base}${url.pathname}${url.search}`, { method: req.method(), headers: await req.allHeaders(), ...(req.postData() === null ? {} : { body: req.postData()! }) });
            await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers.entries()), body: Buffer.from(await res.arrayBuffer()) });
          });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          const drawn = (selector: string) =>
            page.waitForSelector(selector, { timeout: 30_000 }).catch(async (error: unknown) => {
              throw new Error(`${String(error)}\nthe page at ${page.url()} drew: ${(await page.locator("body").innerText()).slice(0, 1500)}\nerrors: ${errors.join("; ")}`);
            });
          // Shut: "This site is closed" in place of What's on, no nav, no page named.
          await page.goto(`${server.base}/`);
          await drawn('main#wv-main .wv-gate h1:has-text("This site is closed")');
          expect(await page.locator("main#wv-main .wv-gate p").textContent()).toBe("Waveform isn't selling tickets here just now. The legal pages below are still open.");
          expect(await page.locator('[data-slot="header"] nav[aria-label="Main"] button').count()).toBe(0);
          expect(await page.locator("footer").textContent()).not.toContain("Our story");
          await page.waitForFunction(() => document.title === "This site is closed · Waveform", undefined, { timeout: 10_000 });
          // A legal page and "Cancel a contract" open behind the closed gate, as on any surface.
          for (const path of ["legal/privacy", "cancel"]) {
            await page.goto(`${server.base}/${path}`);
            await drawn("main#wv-main .wv-legal-page h1.wv-legal-title");
            expect(await page.locator(".wv-gate").count(), path).toBe(0);
          }
          // Members, to a stranger: the venue's sign-in with its why, for My tickets and for one of the venue's pages.
          host = MEMBERS;
          for (const path of ["my-tickets", "pages/our-story"]) {
            asked.length = 0;
            await page.goto(`${server.base}/${path}`);
            await drawn("main#wv-main .wv-gate-why");
            expect(await page.locator(".wv-gate-why").textContent(), path).toContain("Waveform keeps this site for its guests.");
            expect(await page.locator("#si-email").count(), path).toBe(1);
            expect(await page.locator(".kit-page").count(), path).toBe(0);
            expect(asked.filter((p) => p.endsWith("/_pages/our-story")), path).toEqual([]);
          }
          // A Members sign-in link opened on the venue's own address: the site goes to Members, and signs in there.
          // An address the venue did not invite: "This site is for invited guests".
          host = "127.0.0.1";
          let before = await sinkCount();
          await (await siteOn(MEMBERS)).door.signIn(stranger);
          let link = await signInMail(stranger, before);
          await page.goto(`${server.base}${MOUNT}c#${link.token}`);
          await page.waitForURL((url) => url.host === MEMBERS, { timeout: 30_000 });
          await drawn('main#wv-main .wv-gate h1:has-text("This site is for invited guests")');
          expect(await page.locator("main#wv-main .wv-gate").textContent()).toContain("Sign in with another address");
          expect(await page.locator('main#wv-main .wv-gate a[href="mailto:hello@waveform.example"]').count()).toBe(1);
          // An invited address, in a fresh tab: let in, to its tickets, with no gate.
          const fresh = await context.newPage();
          before = await sinkCount();
          await (await siteOn(MEMBERS)).door.signIn(invited);
          link = await signInMail(invited, before);
          await fresh.goto(`${server.base}${MOUNT}c#${link.token}`);
          await fresh.waitForURL((url) => url.host === MEMBERS, { timeout: 30_000 });
          await fresh.waitForSelector('main#wv-main h1:has-text("My tickets")', { timeout: 30_000 });
          expect(await fresh.locator(".wv-gate, .wv-gate-why").count()).toBe(0);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      });

      // Last: it closes every surface of the install.
      it("answers the config 503 SURFACE_CLOSED once the venue's key is taken back, read as closed and drawn alone", async () => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string }>(CONFIG));
        const keys = ok(await staff.get<{ keys: { id: string; prefix: string; revokedAt: string | null }[] }>("/api/v1/public-keys")).keys;
        const key = keys.find((k) => k.revokedAt === null && k.prefix !== "" && served.publishableKey.startsWith(k.prefix));
        expect(key, JSON.stringify(keys.map((k) => k.prefix))).toBeDefined();
        ok(await staff.send("DELETE", `/api/v1/public-keys/${key!.id}`));
        for (const host of ["127.0.0.1", MEMBERS]) {
          const res = await on(server.base, host)(`${server.base}${CONFIG}`);
          const body = (await res.json()) as { error?: { code?: string } };
          expect([host, res.status, body.error?.code]).toEqual([host, 503, "SURFACE_CLOSED"]);
        }
        // The site's own config read says closed, with nothing else to read; the page says so, alone.
        const read = await resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: MOUNT, origin: server.base, fetchImpl: ((url: string, init?: RequestInit) => fetch(new URL(url, server.base), init)) as typeof fetch });
        expect(read).toBe("closed");
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "de-DE" });
          await page.goto(`${server.base}${MOUNT}`);
          await page.waitForSelector("[data-wv-closed] h1", { timeout: 30_000 });
          expect(await page.locator("[data-wv-closed] h1").textContent()).toBe("Diese Website ist geschlossen");
          expect(await page.locator("header, footer, [data-legal-band]").count()).toBe(0);
        } finally {
          await browser.close();
        }
      });
    });
  });
});
