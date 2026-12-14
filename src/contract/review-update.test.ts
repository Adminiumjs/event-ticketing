/**
 * THE REVIEW REQUESTS' UPDATE CONTRACT: THE LAST RELEASE (0.2.12) UPDATED IN PLACE TO THE REVIEW REQUESTS.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_REVIEW_FROM_TARBALL`: the bytes from
 * downloads.adminium.dev, checked against RELEASES.json) installed with its sample at 16:30 on Tuesday 28 July.
 * Before the update, two orders bought for tonight through 0.2.12's own door. Then THIS build, staged one patch on as
 * its release will be, as an operator updates it with Forms & surveys ticked:
 *
 *   - refused while the operator has not allowed the box office manager's hold on Forms & surveys' reviews
 *     (`roleTables`), and refused while they have not allowed the site's key to read the three review settings
 *     (`publicWider`); nothing moved by either;
 *   - allowed with both: nothing is queued for a row from before; the new settings read their defaults (asking
 *     nobody, showing reviews, shown since never); no order from before may be asked;
 *   - with asking on, an order from before scanned at the door is never asked; one bought after the update is.
 *
 * It runs where the plain contract runs, with the released package; `ADMINIUM_REQUIRE_CONTRACT=1` makes a missing one
 * a failure. Its servers take ports from `CONTRACT_PORT_BASE` + 60.
 */
import { existsSync, readFileSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { AdminiumStaff } from "../data/adminiumStaff.ts";
import { createSessionTransport } from "../data/sessionSource.ts";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import type { StaffConfig } from "../staffConnection.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, releasedBundle, until, type Engine, type Server } from "./harness.ts";

type Row = Record<string, unknown> & { id: number };

const FROM_PATH = process.env["CONTRACT_REVIEW_FROM_TARBALL"] ?? "";
const base = missing() ?? missingAddOn("forms");
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${base}`);
const why = base ?? (FROM_PATH === "" ? "CONTRACT_REVIEW_FROM_TARBALL is not set (the published package of the last release)" : existsSync(FROM_PATH) ? null : `no tarball at ${FROM_PATH}`);
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670) + 60;
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const venueAt = (local: string) => Date.parse(`${local}:00-04:00`);
const yes = (value: unknown) => [true, 1, "1", "true"].includes(value as never);
const no = (value: unknown) => value === null || value === undefined || [false, 0, "0", "false"].includes(value as never);

/** The last release, the one the update starts from. */
const LAST = "0.2.12";

/**
 * THIS build as the next release: once the release has set its version (past the last one), as it is; before that the
 * checkout still says the last one's, so it is staged one patch on, as the release will be.
 */
const NEXT = (() => {
  const manifest = JSON.parse(readFileSync(new URL("../../manifest.json", import.meta.url), "utf8")) as { version: string };
  if (manifest.version !== LAST) return { version: manifest.version, text: JSON.stringify(manifest) };
  const [major, minor, patch] = manifest.version.split(".").map(Number) as [number, number, number];
  const version = `${String(major)}.${String(minor)}.${String(patch + 1)}`;
  return { version, text: JSON.stringify({ ...manifest, version }) };
})();

describe.skipIf(why !== null)(`the last release updated to the review requests${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let ids: Record<string, string> = {};
      let from = "";
      const address = (who: string) => `${who}.update.${engine}@waveform-buyers.dev`;

      const learn = async () => {
        const schema = ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${connectionId}/schema`));
        // The app's own tables win a name the connection's other tables share (northwind has an `orders` too).
        const tables = [...schema.model.tables].sort((a, b) => Number(a.name.startsWith("events_")) - Number(b.name.startsWith("events_")));
        ids = Object.fromEntries(tables.map((t) => [t.name.replace(/^events_/, ""), t.id]));
      };
      const data = (ref: string) => `/api/v1/data/${connectionId}/${encodeURIComponent(ids[ref]!)}`;
      const rows = async (ref: string): Promise<Row[]> => {
        const out: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = ok(await staff.get<{ data: Row[] }>(`${data(ref)}?limit=200&offset=${String(offset)}`)).data;
          out.push(...page);
          if (page.length < 200) return out;
        }
      };
      const row = async (ref: string, id: unknown) => ok(await staff.get<{ data: Row }>(`${data(ref)}/${String(id)}`)).data;
      const settings = async (): Promise<Row> => (await rows("settings"))[0]!;
      const reviewMails = async (): Promise<Row[]> => (await rows("messages")).filter((m) => String(m["kind"]).startsWith("review-"));
      const audience = async () => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys: Record<string, string>; tables: Record<string, string> }>("/apps/events/customer/surface-config.json"));
        const originFetch = ((input: RequestInfo | URL, init?: RequestInit) => {
          const headers = new Headers(input instanceof Request ? input.headers : undefined);
          new Headers(init?.headers).forEach((v, k) => headers.set(k, v));
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        }) as typeof fetch;
        return new AdminiumAudience({ baseUrl: server.base, publishableKey: served.publishableKey, publicKeys: served.publicKeys, tables: served.tables, receipts: false }, { storage: null, fetch: originFetch });
      };
      const door = async () => {
        const caller = new Caller(server.base, { origin: server.base });
        ok(await caller.post("/api/v1/auth/login", ADMIN));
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
      };
      /** Bought for tonight's Neon Circuit through the installed version's own door, paid at the door. */
      const online = async (who: string): Promise<Row> => {
        const aud = await audience();
        const venue = await aud.venue();
        const show = venue.events.find((e) => e["name"] === "Neon Circuit")!;
        const type = venue.types.find((t) => t["event_id"] === show.id && t["name"] === "Standard")!;
        const body = { values: { event_id: show.id, room_id: show["room_id"], buyer_name: who, email: address(who.toLowerCase()), language: "en-US" }, tickets: [{ ticket_type_id: type.id }] };
        const total = Number((await aud.quote(body)).data["total"]);
        const made = await aud.buy({ ...body, expect: { total } }, `upd-${who}-${engine}-${String(Date.now())}`.padEnd(43, "k"));
        await aud.updateOrder({});
        await aud.choose("door");
        return row("orders", made.data.id);
      };
      const scan = async (orderId: unknown) => {
        const port = await door();
        const ticket = (await rows("tickets")).find((t) => String(t["order_id"]) === String(orderId))!;
        const night = (await rows("event_days")).find((d) => d["event_id"] === ticket["event_id"])!;
        await port.collect(ticket.id, "card", null);
        return port.checkIn(ticket.id, night.id, null);
      };

      let before: Row[] = [];
      let tablesBefore: string[] = [];
      let refusedWithout: { status: number; body: string }[] = [];

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START, { database: `events_review_update_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        // The last release, its published bytes.
        const earlier = releasedBundle(FROM_PATH);
        from = earlier.version;
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(earlier.integrity)}`, earlier.buffer));
        const first = { key: earlier.key, version: earlier.version, connectionId };
        const plan0 = ok(await staff.post<{ plan: { installable: boolean; checksum: string } }>("/api/v1/apps/plan", first)).plan;
        ok(await staff.post("/api/v1/apps/install", { ...first, planChecksum: plan0.checksum, addOns: [] }));
        await learn();
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        const added = await staff.post<{ jobId?: string }>(`/api/v1/apps/events/sample-data?connectionId=${encodeURIComponent(connectionId)}`);
        if (![200, 202].includes(added.status)) throw new Error(`the sample: ${JSON.stringify(added.body).slice(0, 1500)}`);
        const sampled = Date.now();
        await until(async () => {
          const job = added.body.jobId === undefined ? null : ok(await staff.get<{ data: { status: string; lastError: string | null } }>(`/api/v1/jobs/${encodeURIComponent(added.body.jobId)}`)).data;
          if (job !== null && (job.status === "failed" || job.status === "cancelled")) throw new Error(`the sample: ${String(job.lastError)}`);
          if (job !== null) return job.status === "succeeded" ? true : undefined;
          return ok(await staff.get<{ loaded: boolean }>(`/api/v1/apps/events/sample-data?connectionId=${encodeURIComponent(connectionId)}`)).loaded ? true : undefined;
        }, "the sample to be added", 1_800_000).catch((error: unknown) => {
          throw new Error(`${String(error)}\nthe ${engine} server said:\n${server.log().slice(-6000)}`);
        });
        console.log(`[${engine}] the sample added in ${String(Math.round((Date.now() - sampled) / 1000))} s`);
        // On the last release: two buyers for tonight.
        before = [await online("Ada"), await online("Bo")];
        tablesBefore = Object.keys(ids).sort();

        // THIS build, as an operator updates it, Forms & surveys ticked.
        const forms = addOnBundle("forms");
        const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(forms.integrity)}`, forms.buffer);
        expect([200, 201], JSON.stringify(stagedAddOn.body).slice(0, 800)).toContain(stagedAddOn.status);
        const app = appBundle({ manifest: NEXT.text });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
        expect([plan.installable, plan.problems], JSON.stringify(plan.problems).slice(0, 3000)).toEqual([true, []]);
        const update = (allow: Record<string, boolean>) =>
          staff.post<{ from: string; to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/events/update?connectionId=${encodeURIComponent(connectionId)}`, {
            planChecksum: plan.checksum,
            publicAccess: true,
            roleGrants: true,
            addOns: [{ key: forms.key, version: forms.version }],
            ...allow,
          });
        // Without the operator's word on the manager's hold on the reviews, then without it on the order's doors.
        for (const allow of [{ publicWider: true }, { roleTables: true }] as Record<string, boolean>[]) {
          const refused = await update(allow);
          refusedWithout.push({ status: refused.status, body: JSON.stringify(refused.body).slice(0, 1500) });
        }
        const reply = await update({ publicWider: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
        expect([reply.body.from, reply.body.to]).toEqual([from, NEXT.version]);
        await learn();
      }, 2_700_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("is refused without the role-table allowance, and without the public widening, nothing moved by either", () => {
        expect(from).toBe(LAST);
        const [noRoleTables, noWider] = refusedWithout;
        expect([noRoleTables!.status, noRoleTables!.body]).toEqual([422, expect.stringContaining("ROLE_TABLES_WIDER")]);
        expect(noRoleTables!.body).toContain("reviews");
        expect([noWider!.status, noWider!.body]).toEqual([422, expect.stringContaining("PUBLIC_WIDER")]);
        // The site's key comes to read the three review settings; the order's no rides the doors the key already had.
        expect(noWider!.body).toContain("events_settings");
        for (const column of ["reviews_on", "reviews_public", "review_link"]) expect(noWider!.body).toContain(column);
        // Forms & surveys' tables came with the allowed update only.
        expect(tablesBefore.filter((t) => t.startsWith("forms_"))).toEqual([]);
        expect(Object.keys(ids)).toEqual(expect.arrayContaining(["forms_reviews", "forms_review_totals"]));
      });

      it("queues nothing for a row from before, reads the new settings' defaults, and may ask no order from before", async () => {
        expect(await reviewMails()).toEqual([]);
        expect(await rows("forms_reviews")).toEqual([]);
        const s = await settings();
        expect([no(s["reviews_on"]), yes(s["reviews_public"]), s["reviews_public_since"] ?? null, s["review_link"] ?? null]).toEqual([true, true, null, null]);
        for (const was of before) {
          const now = await row("orders", was.id);
          expect([now["status"], now["made_via"] ?? null, now["review_ask_from"] ?? null, Number(now["review_may"] ?? 0), Number(now["review_ask"] ?? 0), no(now["no_review_request"]), no(now["told_reviews"])]).toEqual(["door", null, null, 0, 0, true, true]);
        }
        for (const o of await rows("orders")) expect(o["review_ask_from"] ?? null, String(o["number"])).toBeNull();
      });

      it("with asking on, never asks an order from before scanned at the door; asks one bought after the update", async () => {
        const s = await settings();
        ok(await staff.patch(`${data("settings")}/${String(s.id)}`, { values: { reviews_on: true } }));
        const after = await online("Cy");
        expect([after["made_via"], Number(after["review_may"]), after["review_ask_from"] === null]).toEqual(["online", 1, false]);
        await server.moveClock(venueAt("2026-07-28T19:58"));
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const old = await scan(before[0]!.id);
        expect(Number(old["opens"])).toBe(0);
        const fresh = await scan(after.id);
        expect(Number(fresh["opens"])).toBe(1);
        const queued = await until(async () => {
          const found = (await reviewMails()).filter((m) => String(m["order_id"]) === String(after.id));
          return found.length === 2 ? found : undefined;
        }, "the new order's review request and reminder", 60_000);
        expect(queued.map((m) => m["kind"]).sort()).toEqual(["review-reminder", "review-request"]);
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        expect((await reviewMails()).filter((m) => String(m["order_id"]) !== String(after.id))).toEqual([]);
      }, 300_000);
    });
  });
});
