/**
 * THE OWNER'S THEME OVER THE AUDIENCE SITE, SET IN THE BOX OFFICE'S SKIN PANE,
 * ON A BUILT ADMINIUM, AS THE ROLES THAT USE IT.
 *
 * Signed in as the venue's own people (never the operator):
 *
 *   - the staff side's `surface.json` names the Skin row's `requires`
 *     (`table:@settings:update`), and Adminium's sidebar offers the row to a
 *     box office manager, never to the door (here a dashboard copy of the
 *     door's role, beside the built-in Viewer: the door's own role opens the
 *     screens only and gets no sidebar at all, `APP_SCREENS_ONLY`); the box
 *     office holds that right for the venue's other settings, so Adminium
 *     (0.3.89 names no column) offers it the row too, where the pane tells it
 *     whose the skin is;
 *   - the manager's pane reads the settings row through the box office's own
 *     door, sees every column of the theme layer, and its "Make it live" (the
 *     pane's own `saveOf`, through the door's settings write) writes only what
 *     changed; the audience site's public read then serves it, and the site
 *     reads it as the pane meant: colours held over the chosen skin, faces
 *     from its list, What's on's sections in the owner's order, the
 *     announcement with its link, the footer's own lines, and a link that is
 *     no `https:` address never shown; saved again unchanged, nothing is
 *     written;
 *   - the box office's write of the look is refused (403), whatever a screen
 *     shows, while its write of the venue's other settings goes through; the
 *     door's write of either is refused.
 *
 * It runs with `ADMINIUM_CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface` (the staff build carries `surface.json`).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { brandCss } from "../app/brand.ts";
import { draftOf, saveOf, takes, withSkin } from "../app/skinDraft.ts";
import { announcementOf, contactLinesOf, footerLinksOf, ownerThemeOf, shownSections, THEME_COLUMNS } from "../app/theme.ts";
import { settingsOf } from "../app/world.ts";
import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { AdminiumStaff } from "../data/adminiumStaff.ts";
import { createSessionTransport } from "@adminiumjs/app-kit/staff";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import type { StaffConfig } from "../staffConnection.ts";
import { LOOKS } from "../view/skins/looks.ts";
import { appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, type Engine, type Server } from "../testing/contract-harness.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "events", "staff", "surface.json"));
const why = missing() ?? (built ? null : "no built box office (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the look contract must run here, and cannot: ${why}`);
// Files run one at a time, each server stopped before the next boots: every file takes the same ports.
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };

type Row = Record<string, unknown> & { id: number };
type Who = "manager" | "box" | "deskDoor" | "door";

/** Every object in a reply that is a sidebar row of the given id and path. */
function rowsNamed(doc: unknown, id: string, path: string): unknown[] {
  const found: unknown[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v !== null && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (o["id"] === id && o["path"] === path) found.push(o);
      Object.values(o).forEach(walk);
    }
  };
  walk(doc);
  return found;
}

describe.skipIf(why !== null)(`the owner's theme over the audience site, as the venue's roles set it${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      const people = {} as Record<Who, { caller: Caller; email: string; password: string }>;

      /** Somebody holding the app's roles (and, with `viewer`, Adminium's built-in Viewer: it reads and opens the dashboard). */
      async function person(who: Who, slug: string, viewer = false): Promise<void> {
        const roles = ok(await staff.get<{ data?: { id: string; slug: string; name: string }[]; roles?: { id: string; slug: string; name: string }[] }>("/api/v1/roles"));
        const all = roles.data ?? roles.roles ?? [];
        const role = all.find((r) => r.slug === slug);
        const view = all.find((r) => r.name === "Viewer");
        expect([role, viewer ? view : true], slug).not.toContain(undefined);
        const email = `${who.toLowerCase()}.${engine}@waveform.test`;
        const password = `look-${Math.random().toString(36).slice(2)}-${String(Date.now())}Aa1!`;
        const invited = await staff.post("/api/v1/users", { email, name: who, roleIds: viewer ? [role!.id, view!.id] : [role!.id] });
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

      /** The audience site's own door, as a buyer's tab boots it. */
      async function audience(): Promise<AdminiumAudience> {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys: Record<string, string>; tables: Record<string, string> }>("/apps/events/customer/surface-config.json"));
        const originFetch = ((input: RequestInfo | URL, init?: RequestInit) => {
          const headers = new Headers(input instanceof Request ? input.headers : undefined);
          new Headers(init?.headers).forEach((v, k) => headers.set(k, v));
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        }) as typeof fetch;
        return new AdminiumAudience({ baseUrl: server.base, publishableKey: served.publishableKey, publicKeys: served.publicKeys, tables: served.tables, receipts: false }, { storage: null, fetch: originFetch });
      }

      const settingsRow = async (who: Who | "admin" = "manager"): Promise<Row> => (await (await doorOf(who)).rows("settings"))[0] as Row;

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START, { database: `events_look_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const connections = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections"));
        const connectionId = connections.connections.find((c) => c.name === "northwind")!.id;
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
        await person("manager", "events-box-office-manager");
        await person("box", "events-box-office");
        await person("deskDoor", "events-door", true);
        await person("door", "events-door");
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("offers the Skin row to who may write the settings: the manager, never the door; the box office too, as 0.3.89 can name no column", async () => {
        const surface = ok(await staff.get<{ nav: { id: string; requires?: string }[] }>("/apps/events/staff/surface.json"));
        expect(surface.nav.find((n) => n.id === "skin")?.requires).toBe("table:@settings:update");
        expect(surface.nav.filter((n) => n.requires !== undefined).map((n) => n.id)).toEqual(["skin", "reviews"]);
        const bootOf = async (who: Who) => ok(await people[who].caller.get<unknown>("/api/v1/bootstrap"));
        const [manager, box, deskDoor] = [await bootOf("manager"), await bootOf("box"), await bootOf("deskDoor")];
        // The door's own role opens the screens only: no dashboard, no sidebar.
        expect((await people.door.caller.get("/api/v1/bootstrap")).code).toBe("APP_SCREENS_ONLY");
        // Every one of them is offered the box office's own rows (a row that names no `requires`).
        for (const [who, doc] of [["manager", manager], ["box", box], ["deskDoor", deskDoor]] as const) expect(rowsNamed(doc, "today", "").length, `${who}: the Today row`).toBeGreaterThan(0);
        expect(rowsNamed(manager, "skin", "skin").length, "the manager's Skin row").toBeGreaterThan(0);
        expect(rowsNamed(deskDoor, "skin", "skin"), "the door's Skin row").toEqual([]);
        expect(rowsNamed(box, "skin", "skin").length, "the box office's Skin row (it holds the settings right)").toBeGreaterThan(0);
        // As each person's own box office sees itself.
        expect((await (await doorOf("manager")).me()).roles).toContain("box-office-manager");
        expect((await (await doorOf("box")).me()).roles).toEqual(["box-office"]);
      });

      it("lets the manager's pane make the owner's theme live, only what changed, and the site reads it held", async () => {
        const door = await doorOf("manager");
        const row = await settingsRow();
        const columns = takes(row);
        // This install has every column of the pane.
        expect([...columns].sort()).toEqual(["skin", "tagline", ...THEME_COLUMNS].sort());
        const saved = draftOf(row);
        const draft = {
          ...withSkin(saved, "afterhours"),
          tagline: "Live under the old mill",
          colours: { ...saved.colours, accent: { light: "#ffe14d", dark: "" }, bg: { light: "#777777", dark: "" } },
          headingFace: "unbounded",
          shape: "round",
          sections: [...saved.sections].reverse().map((s) => (s.section === "festival" ? { ...s, shown: false } : s)),
          annText: "Summer passes are on sale",
          annLinkKind: "tickets",
          annLabel: "See my tickets",
          contact: ["Box office open Tue to Sat"],
          links: [{ network: "Instagram", url: "https://instagram.com/waveform" }],
        };
        const values = saveOf(draft, saved, columns);
        expect(Object.keys(values).sort()).toEqual(["accent", "announcement_link", "announcement_link_label", "announcement_text", "footer_contact", "footer_links", "heading_face", "home_sections", "page_bg", "shape", "skin", "tagline"]);
        await door.update("settings", row.id, values);
        // A link the pane would refuse, written past it as the operator: the site never shows it.
        await (await doorOf("admin")).update("settings", row.id, { footer_links: "Instagram https://instagram.com/waveform\nFacebook javascript:alert(1)" });

        const venue = await (await audience()).venue();
        const s = settingsOf(venue.settings, venue.logoUrl ?? null);
        const theme = ownerThemeOf(s.look);
        expect([s.skin, s.tagline, theme.accent, theme.bg, theme.headingFace, theme.shape]).toEqual(["afterhours", "Live under the old mill", "#ffe14d", "#777777", "unbounded", "round"]);
        expect(shownSections(s.look["home_sections"])).toEqual(["announced", "coming", "soon", "week", "hero"]);
        expect(announcementOf(s.look)).toEqual({ text: "Summer passes are on sale", link: { label: "See my tickets", to: "tickets" } });
        expect(contactLinesOf(s.look["footer_contact"])).toEqual(["Box office open Tue to Sat"]);
        expect(footerLinksOf(s.look["footer_links"])).toEqual([{ network: "Instagram", to: "https://instagram.com/waveform" }]);
        // Held over Afterhours before a buyer sees it: the yellow and the grey page are moved, never drawn as typed.
        const css = brandCss(theme, LOOKS.afterhours)!;
        const light = css.split("\n").find((rule) => rule.includes('[data-theme="light"]'))!;
        expect(light).not.toContain("#ffe14d;");
        expect(light).not.toContain("#777777;");
        expect(css).toContain('"Unbounded"');

        // Saved again with nothing changed: nothing is written.
        const again = await settingsRow();
        expect(saveOf(draftOf(again), draftOf(again), takes(again))).toEqual({});
      });

      it("refuses the box office's and the door's write of the look, whatever a screen shows; the box office keeps its other settings", async () => {
        const before = await settingsRow();
        const refusal = (run: () => Promise<unknown>) => run().then(() => null, (error: unknown) => error as { status?: number; code?: string });
        const box = await doorOf("box");
        for (const values of [{ skin: "poster" }, { announcement_text: "Free beer" }, { accent: "#ff0000" }, { logo: null, tagline: "Not mine to say" }]) {
          const refused = await refusal(() => box.update("settings", before.id, values));
          expect(refused, `the box office's ${Object.keys(values).join(", ")}`).not.toBeNull();
          expect(refused!.status).toBe(403);
        }
        // Its own settings still go through.
        await box.update("settings", before.id, { hold_minutes: 12 });
        const door = await doorOf("deskDoor");
        expect((await refusal(() => door.update("settings", before.id, { skin: "poster" })))?.status).toBe(403);
        expect((await refusal(() => door.update("settings", before.id, { hold_minutes: 15 })))?.status).toBe(403);
        const after = await settingsRow();
        expect([after["skin"], after["announcement_text"], after["accent"], after["tagline"], Number(after["hold_minutes"])]).toEqual([before["skin"], before["announcement_text"], before["accent"], before["tagline"], 12]);
      });
    });
  });
});
