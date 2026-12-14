/**
 * THE VENUE'S CONTRACT WITH ADMINIUM, ON EVERY ENGINE.
 *
 * This repo's own `manifest.json` and sample, installed on a BUILT Adminium
 * (with Invoices & Receipts when an add-ons checkout is beside it), on SQLite,
 * Postgres and MySQL:
 *
 *   1. install — every rule kept, the four browser keys made, the outbox on;
 *   2. the sample added at 16:30 on Tuesday 28 July 2026: every show's money
 *      and every order's total as the rows work them out, the same as the
 *      demo's loader;
 *   3. the box office's counts: Neon Circuit's pools;
 *   4. a buyer orders two Neon Standard tickets through the public API:
 *      priced by the dry run, written once with its tickets, the venue's
 *      first number, a retry replayed without the link — and through the
 *      order's own link cannot mark it "no charge";
 *   5. the door: a check-in for an uncollected pay-at-the-door ticket is
 *      refused, a collected one is let in once;
 *   6. the sample removed.
 *
 * It runs when asked (`ADMINIUM_CONTRACT=1`) where an Adminium checkout with
 * its built server and dashboard is (`ADMINIUM_REPO`), and says why it
 * skipped when it is not; `ADMINIUM_REQUIRE_CONTRACT=1` makes that a failure
 * (the contract workflow sets it). Postgres and MySQL run with
 * `TEST_POSTGRES_URL` / `TEST_MYSQL_URL`.
 *
 * An Adminium that does not build some of the rules orders and tickets need
 * yet answers their writes `RULE_NOT_BUILT`; then everything after the
 * install is skipped, saying so — and with `ADMINIUM_REQUIRE_CONTRACT=1` it
 * fails instead.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { COLUMNS, resolveSample } from "../data/sampleRows.ts";
import { DEMO_BUNDLE, DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { AdminiumStaff } from "../data/adminiumStaff.ts";
import { cancelLeft, cancelRun } from "../data/boxSteps.ts";
import { sentByAnother } from "../app/box.ts";
import { createSessionTransport } from "@adminiumjs/app-kit/staff";
import type { StaffConfig } from "../staffConnection.ts";
import { publicRefs } from "../data/publicRefs.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, solve, until, withInvoices, type Engine, type Server } from "../testing/contract-harness.ts";

type Row = Record<string, unknown> & { id: number };

const why = missing();
const REQUIRED = process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1";
if (why !== null && REQUIRED) throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };

/** The sample as the demo's loader resolves it: what every engine must hold. */
const SAMPLE = resolveSample(DEMO_BUNDLE, { now: DEMO_START, zone: DEMO_ZONE, locale: "en-US", currency: DEMO_CURRENCY });
/**
 * The one checkout the sample holds for minutes, not hours (`WV-S8815`, held 4 minutes from the add), as the demo has
 * it once its hold has run out: the totals it held go back to nothing. Adding the sample takes longer than 4 minutes
 * on a loaded Postgres or MySQL, so every engine reads it after its hold (the clock moved past it), never in a race.
 */
const RUN_OUT = (() => {
  const demo = new DemoAdminium();
  const number = "WV-S8815";
  const end = Date.parse(String(demo.world.all("orders").find((o) => o["number"] === number)!["held_until"]));
  demo.advanceTo(end + 60_000);
  return demo.world.all("orders").find((o) => o["number"] === number)!;
})();

describe.skipIf(why !== null)(`the contract with a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let real: Record<string, string> = {};
      let tableIds: Record<string, string> = {};
      /** Why the writes after the install cannot run on this Adminium, or null. */
      let notBuilt: string | null = null;

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START);
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const connections = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections"));
        connectionId = connections.connections.find((c) => c.name === "northwind")!.id;
      }, 240_000);

      afterAll(async () => {
        await server?.stop();
      });

      const data = (ref: string) => `/api/v1/data/${connectionId}/${encodeURIComponent(tableIds[ref]!)}`;
      const rows = async (ref: string): Promise<Row[]> => {
        const out: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = ok(await staff.get<{ data: Row[] }>(`${data(ref)}?limit=200&offset=${String(offset)}`)).data;
          out.push(...page);
          if (page.length < 200) return out;
        }
      };
      const money = (value: unknown) => Number(value ?? 0).toFixed(2);
      /** Skip, saying why, when this Adminium does not build the orders' rules yet (a failure when the contract is required). */
      const needsWrites = (skip: () => void) => {
        if (notBuilt === null) return;
        if (REQUIRED) throw new Error(notBuilt);
        skip();
      };

      it("installs the app, keeping every rule, the four browser keys and the outbox", async () => {
        const invoices = withInvoices();
        if (invoices) {
          const addOn = addOnBundle();
          ok(await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer));
        }
        const app = appBundle();
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { installable: boolean; checksum: string; addOns: { key: string; need: string; checked: boolean }[] } }>("/api/v1/apps/plan", body)).plan;
        expect(plan.installable).toBe(true);
        // Invoices & Receipts is offered, ticked, for receipts, and Forms & surveys, ticked, for the reviews it keeps;
        // nothing waits on either.
        expect(plan.addOns.map((a) => [a.key, a.checked])).toEqual([["invoices", true], ["forms", true]]);
        const installed = ok(
          await staff.post<{ rules: { skipped: unknown[] }; schema: { created: string[] }; publicAccess: { keys: Record<string, string> }; outbox: { defined: boolean } }>(
            "/api/v1/apps/install",
            { ...body, planChecksum: plan.checksum, ...(invoices ? { addOns: [{ key: "invoices", version: addOnBundle().version }] } : {}) },
          ),
        );
        const created = installed.schema.created;
        const prefix = created.find((name) => name.endsWith("door_collections"))!.slice(0, -"door_collections".length);
        real = Object.fromEntries(created.map((name) => [name.slice(prefix.length), name]));
        expect(Object.keys(real).sort()).toEqual(Object.keys(COLUMNS).sort());
        const schema = ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${connectionId}/schema`));
        tableIds = Object.fromEntries(Object.entries(real).map(([ref, name]) => [ref, schema.model.tables.find((t) => t.name === name)!.id]));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        // Where emailed links point: without it Adminium sends no sign-in link and no link-bearing email.
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        expect(JSON.stringify(installed.rules.skipped)).toBe("[]");
        expect(Object.keys(installed.publicAccess.keys).sort()).toEqual(["confirm", "customer", "link", "ticket"]);
        expect(installed.outbox.defined).toBe(true);
      }, 180_000);

      it("adds the sample at 16:30 on 28 July: every show's money and every order's total as the rows work them out", async (ctx) => {
        const added = await staff.post("/api/v1/apps/events/sample-data");
        if (added.status === 501 && added.code === "RULE_NOT_BUILT") notBuilt = `this Adminium does not build ${JSON.stringify(added.details)} yet`;
        needsWrites(() => ctx.skip());
        ok(added, added.status === 202 ? 202 : 200);
        // Postgres and MySQL take several minutes over the 4,500 rows and their rules.
        await until(async () => (ok(await staff.get<{ loaded: boolean }>("/api/v1/apps/events/sample-data")).loaded ? true : undefined), "the sample to be added", 900_000);
        // WV-S8815's hold ends 4 minutes after the add; whether its timed move had run by now was a race with the
        // engine's speed. Move the clock a minute past it (never back) and read on once the move has run (Adminium
        // makes the moves come due once a minute). Asked by its number alone, as the box office asks, and a dropped
        // connection is asked again.
        const end = (await rows("orders")).find((o) => o["number"] === RUN_OUT["number"])!["held_until"];
        await moveClock(Date.parse(String(end).replace(" ", "T").replace(/(?<!Z|[+-]\d\d:?\d\d)$/, "Z")) + 60_000);
        const box = await staffPort(ADMIN);
        const shortHold = async () => (await box.list("orders", { where: [{ column: "number", eq: RUN_OUT["number"] }] })).rows[0]?.["status"];
        await until(async () => ((await shortHold().catch(() => undefined)) === "expired" ? true : undefined), "WV-S8815's hold to run out", 240_000);
        const events = await rows("events");
        for (const expected of SAMPLE["events"]!) {
          const event = events.find((e) => e["name"] === expected["name"])!;
          for (const column of ["received", "refunded", "owed_door", "owed_transfer", "owed_overdue"]) {
            expect(money(event[column]), `${String(expected["name"])} ${column}`).toBe(money(expected[column]));
          }
        }
        const orders = await rows("orders");
        for (const sampled of SAMPLE["orders"]!) {
          const expected = sampled["number"] === RUN_OUT["number"] ? RUN_OUT : sampled;
          const order = orders.find((o) => o["number"] === expected["number"])!;
          expect(order["status"], String(expected["number"])).toBe(expected["status"]);
          for (const column of ["subtotal", "discount", "total", "paid_in", "collected", "refunded", "balance"]) {
            expect(money(order[column]), `${String(expected["number"])} ${column}`).toBe(money(expected[column]));
          }
        }
        // Every ticket carries its show's doors, waitlist switch and reminder switch, as the demo's loader has them.
        const byId = new Map(events.map((e) => [e.id, e]));
        const wrong = (await rows("tickets")).filter((t) => {
          const e = byId.get(t["event_id"] as number);
          return e === undefined || t["show_id"] !== t["event_id"] || Date.parse(String(t["doors_at"])) !== Date.parse(String(e["doors_at"])) || Boolean(t["waitlist_on"]) !== Boolean(e["waitlist_on"]) || Boolean(t["eve_email"]) !== Boolean(e["eve_email"]);
        });
        expect(wrong.map((t) => t["code"])).toEqual([]);
        expect(SAMPLE["tickets"]!.filter((t) => t["doors_at"] === null || t["show_id"] !== t["event_id"])).toEqual([]);
      }, 1_200_000);

      it("counts Neon Circuit's pools for the box office: Standard 17 left, none held", async (ctx) => {
        needsWrites(() => ctx.skip());
        const events = await rows("events");
        const neon = events.find((e) => e["name"] === "Neon Circuit")!;
        const answer = ok(await staff.get<{ data: { rows: { id: string; size: number; taken: number; held?: number }[] } }>(`${data("tickets")}/capacity-counts?rule=0&under=event_id&value=${String(neon.id)}`)).data.rows;
        const types = await rows("ticket_types");
        const standard = String(types.find((t) => t["event_id"] === neon.id && t["name"] === "Standard")!.id);
        const pool = answer.find((c) => c.id === standard)!;
        // For the box office, taken includes what checkouts hold; WV-S8815's 3 went back when its hold ran out (above).
        expect([pool.size, pool.taken - (pool.held ?? 0), pool.held ?? 0]).toEqual([260, 243, 0]);
      }, 60_000);

      it("draws the Overview at 16:30 as the dashboard asks for it: every card's figures from the sample", async (ctx) => {
        needsWrites(() => ctx.skip());
        type Json = Record<string, unknown>;
        const pages = ok(await staff.get<{ data: { id: string; slug: string }[] }>("/api/v1/pages")).data;
        const page = pages.find((p) => p.slug === "events-overview")!;
        const find = (value: unknown): { widget: string; i: string; config: { binding?: Json } }[] | null => {
          if (value === null || typeof value !== "object") return null;
          const v = value as Json;
          if (Array.isArray(v["items"]) && (v["items"] as Json[]).every((x) => typeof x["widget"] === "string")) return v["items"] as never;
          for (const child of Object.values(v)) {
            const found = find(child);
            if (found !== null) return found;
          }
          return null;
        };
        const items = find(ok(await staff.get(`/api/v1/pages/${page.id}`)))!;
        const requests = items.filter((x) => x.config.binding !== undefined).map((x) => ({ instanceId: x.i, descriptor: x.config.binding }));
        const reply = ok(await staff.post<{ results: Record<string, { ok: boolean; result?: Json; error?: Json }> }>("/api/v1/widget-data/batch", { requests }));
        const refused = Object.entries(reply.results).filter(([, a]) => !a.ok).map(([id, a]) => `${id}: ${JSON.stringify(a.error)}`);
        expect(refused).toEqual([]);
        const card = (id: string) => reply.results[id]!.result!;
        const value = (id: string) => Number(card(id)["value"] ?? 0);
        const listOf = (id: string) => (card(id)["rows"] ?? card(id)["items"]) as Json[];
        const counts = (row: Json) => row["sold"] as { taken: number; held: number; size: number };
        // The season's four figures.
        expect([value("sold"), money(value("owed-door")), money(value("awaiting")), money(value("refunds"))]).toEqual([1572, "6391.00", "1172.00", "2376.00"]);
        // Tonight: Neon Circuit, 388 of 414 (WV-S8815's hold has run out), $336.00 at the door, 22 on the guest list.
        const tonight = listOf("tonight");
        expect(tonight.map((r) => [r["name"], counts(r).taken - counts(r).held, counts(r).held, counts(r).size])).toEqual([["Neon Circuit", 388, 0, 414]]);
        expect([money(value("tonight-door")), value("tonight-guests")]).toEqual(["336.00", 22]);
        // What needs a person.
        expect(listOf("overdue").map((r) => [r["number"], money(r["balance"])])).toEqual([["WV-S8793", "72.00"], ["WV-S8795", "72.00"], ["WV-S8797", "60.00"]]);
        expect(listOf("refund-requests").map((r) => [r["order"], r["show"]])).toEqual([["WV-S8741", "Cinder"]]);
        expect(listOf("waiting").map((r) => [r["show"], Number(r["people"])])).toContainEqual(["Hollow Tide", 88]);
        expect(listOf("on-sale").map((r) => [r["name"], Number(r["reminder_count"])])).toEqual([["Static Bloom", 41]]);
        // Coming shows, in date order, sold of what each can sell.
        expect(listOf("coming").map((r) => [r["name"], counts(r).taken - counts(r).held, counts(r).size])).toEqual([
          ["Neon Circuit", 388, 414],
          ["Velvet Hour", 118, 120],
          ["Low Ceiling: new material night", 64, 120],
          ["First Listen: Hollow Tide's new record", 71, 120],
          ["Home Studio Basics", 13, 20],
          ["Cinder", 245, 440],
          ["Static Bloom", 0, 450],
          ["Waveform Weekender", 391, 570],
          ["Hollow Tide", 247, 450],
          ["Quiet Engines", 26, 450],
          ["Pale Harbour: stories after dark", 0, 120],
          ["Marrow & Salt", 9, 120],
        ]);
        // Money by show: received and still owed, paired, in the shows' date order.
        const paired = card("money");
        const labels = ((paired["values"] ?? paired["items"]) as Json[]).map((x) => x["label"]);
        expect(labels).toEqual(["Neon Circuit", "Velvet Hour", "Low Ceiling: new material night", "Home Studio Basics", "Cinder", "Waveform Weekender", "Hollow Tide", "Quiet Engines", "Marrow & Salt"]);
        const pairs = ((paired["values"] ?? paired["items"]) as Json[]).map((x) => {
          const v = (x["values"] ?? x["aggregates"] ?? [x["value"]]) as unknown;
          return Array.isArray(v) ? v.map(money) : Object.values(v as Json).map(money);
        });
        expect(pairs).toEqual([
          ["10287.00", "336.00"],
          ["2080.00", "280.00"],
          ["795.00", "165.00"],
          ["391.50", "180.00"],
          ["4409.00", "1146.00"],
          ["23189.00", "4711.00"],
          ["7023.00", "570.00"],
          ["499.00", "175.00"],
          ["162.00", "0.00"],
        ]);
      }, 240_000);

      it("lets a buyer order two Neon Standard tickets, priced by the dry run, written once", async (ctx) => {
        needsWrites(() => ctx.skip());
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        const config = ok(await new Caller(server.base).get<{ publishableKey: string }>("/apps/events/customer/surface-config.json"));
        const buyer = new Caller(server.base, { authorization: `Bearer ${config.publishableKey}`, origin: server.base });
        const refs = ok(await buyer.get<{ data: { refs: Record<string, { actions: string[]; writable: string[] }> } }>("/api/v1/public/config")).data.refs;
        const door = Object.entries(refs).find(([ref, r]) => ref.startsWith(real["orders"]!) && r.actions.includes("create"))![0];
        const events = await rows("events");
        const neon = events.find((e) => e["name"] === "Neon Circuit")!;
        const types = await rows("ticket_types");
        const standard = types.find((t) => t["event_id"] === neon.id && t["name"] === "Standard")!.id;
        const body = {
          values: { event_id: neon.id, room_id: neon["room_id"], buyer_name: "Lee Tan", email: "lee.tan@waveform.test", language: "en-US", client_key: "c".repeat(43) },
          children: { tickets: [{ values: { ticket_type_id: standard } }, { values: { ticket_type_id: standard } }] },
        };
        // A ticket's show is Adminium's to decide (copied from its type): a guest who sends one is refused, and nothing is priced.
        const cinderId = events.find((e) => e["name"] === "Cinder")!.id;
        const wrongShow = { ...body, children: { tickets: [{ values: { ticket_type_id: standard, show_id: cinderId } }] } };
        expect((await buyer.post(`/api/v1/public/records/${door}/dry-run`, wrongShow)).status).toBeGreaterThanOrEqual(400);
        const quote = ok(await buyer.post<{ data: Record<string, unknown> }>(`/api/v1/public/records/${door}/dry-run`, body)).data;
        expect(money(quote["total"])).toBe("56.00");
        const proof = async () => {
          const challenge = ok(await buyer.get<{ data: { id: string; salt: string; difficulty: number } }>("/api/v1/public/challenge?purpose=write")).data;
          return { "x-adminium-proof": `${challenge.id}.${solve(challenge.salt, challenge.difficulty)}` };
        };
        const made = ok(await buyer.post<{ data: Row; link?: { token: string } }>(`/api/v1/public/records/${door}`, { ...body, expect: { total: "56.00" } }, await proof()), 201);
        expect([made.data["number"], made.data["status"]]).toEqual(["WV-1001", "held"]);
        expect(made.link?.token).toBeDefined();
        const again = ok(await buyer.post<{ data: Row; replayed?: boolean; link?: unknown }>(`/api/v1/public/records/${door}`, { ...body, expect: { total: "56.00" } }, await proof()));
        expect([again.data.id, again.replayed, again.link]).toEqual([made.data.id, true, undefined]);

        // Through the order's own link, the buyer cannot mark a priced order "no charge": its tickets stay unpaid.
        const linkKey = (config as { publicKeys?: Record<string, string> }).publicKeys?.["link"];
        expect(linkKey).toBeDefined();
        const owner = new Caller(server.base, { authorization: `Bearer ${linkKey!}`, origin: server.base });
        const session = ok(await owner.post<{ data: { session: string } }>("/api/v1/public/claim/token", { token: made.link!.token })).data.session;
        const free = await owner.patch(`/api/v1/public/records/${real["orders"]!}_claimed/${String(made.data.id)}`, { values: { status: "no_charge" } }, { "x-adminium-public-session": session });
        // The public door never names the rule that refused it (staff get 409 STATE_MOVE_REFUSED {requires: total}).
        expect([free.status, free.code, free.details]).toEqual([400, "PUBLIC_WRITE_REFUSED", {}]);
        const order = (await rows("orders")).find((o) => o.id === made.data.id)!;
        expect(order["status"]).toBe("held");
        const tickets = (await rows("tickets")).filter((t) => t["order_id"] === made.data.id);
        expect(tickets.map((t) => Number(t["settled"]))).toEqual([0, 0]);
        // Each ticket carries its show's doors, waitlist switch and reminder switch, copied when it was made.
        const shown = (t: Row) => [t["show_id"], t["event_id"], Date.parse(String(t["doors_at"])), Boolean(t["waitlist_on"]), Boolean(t["eve_email"])];
        const neonNow = (await rows("events")).find((e) => e.id === neon.id)!;
        const expected = [neon.id, neon.id, Date.parse(String(neonNow["doors_at"])), Boolean(neonNow["waitlist_on"]), Boolean(neonNow["eve_email"])];
        expect(tickets.map(shown)).toEqual([expected, expected]);
        // Nor is one made by the box office: a Neon Circuit order with one of Cinder's types is refused…
        const cinderStandard = types.find((t) => t["event_id"] === cinderId && t["name"] === "Standard")!.id;
        const box = await staffPort(ADMIN);
        const ordersBefore = (await rows("orders")).length;
        const mixed = await refusal(() => box.newOrder({ values: { event_id: neon.id, buyer_name: "Mixed Up" }, tickets: [{ ticket_type_id: cinderStandard }] }, key("mixed")));
        expect([409, 422]).toContain(mixed?.status);
        expect((await rows("orders")).length).toBe(ordersBefore);
        // A ticket of Neon's own type sent by staff with Cinder as its show takes its type's show all the same (Adminium 0.3.8).
        const said = (r: { status: number; code?: string; details: Record<string, unknown> }) => `${String(r.status)} ${String(r.code)} ${JSON.stringify(r.details)}`;
        const added = await staff.post<{ data: Row }>(data("tickets"), { values: { order_id: made.data.id, ticket_type_id: standard, show_id: cinderId } });
        expect(added.status, said(added)).toBe(201);
        const one = (await rows("tickets")).find((t) => t.id === added.body?.data?.id)!;
        expect(shown(one)).toEqual(expected);
      }, 120_000);

      // ── the evening, through the app's own doors (the ports the screens use) ──────────────

      const venueAt = (local: string) => Date.parse(`${local}:00-04:00`);
      /**
       * A burst Adminium's public limits refused is the limit's, not the contract's: the audience's door waits it out
       * as long as the answer asks (its buckets are a minute's, per address, and every step before shares them; a
       * runner faster than the PC spends a write or link budget before a minute is out), as the harness's own calls
       * do. A refused request was not made, so asking again is the same request. No limit is raised.
       */
      const patient = async (send: () => Promise<Response>): Promise<Response> => {
        for (let attempt = 0; ; attempt += 1) {
          const res = await send();
          if (res.status !== 429 || attempt >= 4) return res;
          const asked = Number(res.headers.get("retry-after"));
          console.info(`[contract, ${engine}] the public limit asked to wait ${Number.isFinite(asked) ? String(asked) : "?"} s`);
          await new Promise((resolve) => setTimeout(resolve, Number.isFinite(asked) && asked > 0 ? Math.min(asked, 70) * 1_000 + 250 : 5_000));
        }
      };
      /** The audience's own door, as a page on the server's origin opens it. */
      const audience = async (sent?: Map<string, string>) => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys: Record<string, string>; tables: Record<string, string>; addOns?: Record<string, unknown> }>("/apps/events/customer/surface-config.json"));
        const originFetch = ((input: RequestInfo | URL, init?: RequestInit) => {
          const headers = new Headers(input instanceof Request ? input.headers : undefined);
          new Headers(init?.headers).forEach((v, k) => headers.set(k, v));
          headers.set("origin", server.base);
          // The session each key carried, for a test to send again by hand.
          const session = headers.get("x-adminium-public-session");
          if (sent !== undefined && session !== null) sent.set(headers.get("authorization") ?? "", session);
          return patient(() => fetch(input, { ...init, headers }));
        }) as typeof fetch;
        return new AdminiumAudience({ baseUrl: server.base, publishableKey: served.publishableKey, publicKeys: served.publicKeys, tables: served.tables, receipts: served.addOns?.["invoices"] !== undefined }, { storage: null, fetch: originFetch });
      };
      /** The box office's and the door's own door, as a person signed in to Adminium. */
      /** The server's clock moved on: sessions signed in before start again. */
      const moveClock = async (at: number) => {
        ports.clear();
        await server.moveClock(at);
      };
      /** One signed-in door a person: Adminium lets a person sign in only a few times a minute. */
      const ports = new Map<string, Promise<AdminiumStaff>>();
      const staffPort = (who: { email: string; password: string }): Promise<AdminiumStaff> => {
        const known = ports.get(who.email);
        if (known !== undefined) return known;
        const made = signedStaff(who);
        ports.set(who.email, made);
        made.catch(() => ports.delete(who.email));
        return made;
      };
      const signedStaff = async (who: { email: string; password: string }) => {
        const caller = new Caller(server.base, { origin: server.base });
        ok(await caller.post("/api/v1/auth/login", who));
        const read = async () => ok(await caller.get<StaffConfig>("/apps/events/staff/surface-config.json"));
        const cfg = await read();
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          // As the box office boots: every call names the install the config names.
          installId: cfg.installId ?? null,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          refreshToken: async () => (await read()).csrfToken,
          fetchImpl: caller.fetchAs(),
        });
        return new AdminiumStaff(transport, cfg);
      };
      /** A refusal's status, code and what it said — or null when the write went through. */
      const refusal = async (run: () => Promise<unknown>) => {
        try {
          await run();
          return null;
        } catch (error) {
          const x = error as { status?: number; code?: string; params?: Record<string, unknown> };
          return { status: x.status, code: x.code, params: x.params ?? {} };
        }
      };
      const key = (what: string) => `${what}-${engine}-${String(Date.now())}-${Math.random().toString(36).slice(2, 14)}`;
      /** The sample's orders the evening wrote rows under (check-ins, money, a claim): they outlive the sample. */
      const touched = new Set<number>();
      const DOOR_PERSON = { email: "sam.door@waveform.test", password: `door-${Math.random().toString(36).slice(2)}-${String(Date.now())}` };

      it("sells through the audience's own doors: a hold, names, pay at the door; a transfer confirmed by its emailed link", async (ctx) => {
        needsWrites(() => ctx.skip());
        const aud = await audience();
        const venue = await aud.venue();
        const neon = venue.events.find((e) => e["name"] === "Neon Circuit")!;
        const cinder = venue.events.find((e) => e["name"] === "Cinder")!;
        const typeOf = (show: Row, name: string) => venue.types.find((t) => t["event_id"] === show.id && t["name"] === name)!;
        const left = await aud.left(neon.id);
        expect(left.find((l) => l.ticket_type_id === typeOf(neon, "Balcony — seated, unreserved").id)).toEqual({ ticket_type_id: typeOf(neon, "Balcony — seated, unreserved").id, state: "open", left: 9 });
        const body = { values: { event_id: neon.id, room_id: neon["room_id"], buyer_name: "Ana Ruiz", email: "ana.contract@example.com", language: "en-US" }, tickets: [{ ticket_type_id: typeOf(neon, "Standard").id }, { ticket_type_id: typeOf(neon, "Standard").id }] };
        expect((await aud.quote(body)).data["total"]).toBe(56);
        const made = await aud.buy({ ...body, expect: { total: 56 } }, key("buy"));
        expect([made.data["status"], made.link?.key]).toEqual(["held", "link"]);
        const held = await aud.order();
        for (const [i, t] of held.tickets.entries()) await aud.nameTicket(t.id, ["Ana Ruiz", "Jo Petrak"][i]!);
        expect((await aud.choose("door"))["status"]).toBe("door");
        const confirmed = await aud.order();
        expect([confirmed.order["balance"], confirmed.tickets.map((t) => t["holder_name"]), confirmed.tickets.every((t) => typeof t["code"] === "string")]).toEqual([56, ["Ana Ruiz", "Jo Petrak"], true]);

        // By transfer: the checkout waits for its emailed confirm link, which moves it on to waiting for the money.
        const xfer = await audience();
        const xbody = { values: { event_id: cinder.id, room_id: cinder["room_id"], buyer_name: "Jo Petrak", email: "jo.contract@example.com", language: "en-US" }, tickets: [{ ticket_type_id: typeOf(cinder, "Standard").id }] };
        const total = Number((await xfer.quote(xbody)).data["total"]);
        await xfer.buy({ ...xbody, expect: { total } }, key("xfer"));
        expect((await xfer.choose("confirming"))["status"]).toBe("confirming");
        const box = await staffPort(ADMIN);
        const order = (await box.list("orders", { where: [{ column: "email", eq: "jo.contract@example.com" }] })).rows[0]!;
        expect((await (await audience()).confirmTransfer(String(order["confirm_token"])))["status"]).toBe("awaiting_transfer");
      }, 180_000);

      // ── who reads what: signing in, an order's own link, a friend's ticket, forgetting, codes ──

      /** How many emails the server's sink holds. */
      const sinkCount = async () => ((await (await fetch(`${server.sink}/messages`)).json()) as unknown[]).length;
      /** The first email to `to` since the `after`-th the sink held whose subject matches: a mail queued earlier may land late. */
      const mailTo = async (to: string, after: number, subject: RegExp) =>
        until(async () => {
          const all = (await (await fetch(`${server.sink}/messages`)).json()) as { to: string[]; subject: string; text: string }[];
          return all.slice(after).find((m) => m.to.includes(to) && subject.test(m.subject));
        }, `an email to ${to} (${subject.source})`, 150_000);
      const codeIn = (text: string) => /\b(\d{6})\b/.exec(text)?.[1] ?? "";
      /** An email's own row, once the outbox has done with it: "sent", or why not. */
      const outboxRow = async (orderId: number, kind: string) => {
        const box = await staffPort(ADMIN);
        const row = await until(async () => (await box.list("messages", { where: [{ column: "order_id", eq: orderId }, { column: "kind", eq: kind }] })).rows.find((m) => m["status"] !== "queued" && m["status"] !== "held"), `the ${kind} email of order ${String(orderId)}`, 150_000);
        return `${String(row["status"])}${row["error"] ? `: ${String(row["error"])}` : ""}`;
      };
      /** The public API as a page on the server's origin calls it by hand: one key, one session. */
      const publicCall = async (keyName: string, session: string | null, path: string, init: { method?: string; body?: unknown } = {}) => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys: Record<string, string> }>("/apps/events/customer/surface-config.json"));
        // The customer key is the page's own browser key; the others are named.
        const bearer = keyName === "customer" ? served.publishableKey : served.publicKeys[keyName]!;
        const res = await fetch(`${server.base}${path}`, {
          method: init.method ?? "GET",
          headers: { authorization: `Bearer ${bearer}`, origin: server.base, "content-type": "application/json", ...(session === null ? {} : { "x-adminium-public-session": session }) },
          ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        });
        return { status: res.status, ended: res.headers.get("x-adminium-session-ended"), body: (await res.json().catch(() => ({}))) as { data?: Row[] | Row } };
      };
      /** Two buyers on an address the outbox sends to (a reserved one is skipped), each with an order and its own link. */
      const pair = { a: { email: `rui.${engine}@waveform.dev`, id: 0, token: "", sent: new Map<string, string>() }, b: { email: `lena.${engine}@waveform.dev`, id: 0, token: "", sent: new Map<string, string>() } };
      let signedA: AdminiumAudience | null = null;
      /** The session A's sign-in gave, as it was sent. */
      let heldSession = "";
      /** A's Cinder order, paid by transfer. */
      let xferA = 0;
      /** Signs in by the code the emailed sign-in carries: any address the outbox sends to. */
      const signInAs = async (email: string, sent?: Map<string, string>) => {
        const buyer = await audience(sent);
        const before = await sinkCount();
        await buyer.signIn(email);
        const mail = await until(async () => {
          const all = (await (await fetch(`${server.sink}/messages`)).json()) as { to: string[]; subject: string; text: string }[];
          return all.slice(before).find((m) => m.to.includes(email) && codeIn(m.text) !== "");
        }, `a sign-in code for ${email}`, 150_000);
        await buyer.verify(email, codeIn(mail.text));
        return buyer;
      };
      const signIn = (who: "a" | "b") => signInAs(pair[who].email, pair[who].sent);
      /** The browser keys the site serves, by name (the customer key is its own). */
      const keys = async () => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys: Record<string, string> }>("/apps/events/customer/surface-config.json"));
        return { customer: `Bearer ${served.publishableKey}`, link: `Bearer ${served.publicKeys["link"]!}`, confirm: `Bearer ${served.publicKeys["confirm"]!}`, ticket: `Bearer ${served.publicKeys["ticket"]!}` };
      };
      /** A staff row's columns a buyer's write must leave as they were. */
      const snap = (row: Row | undefined) => (row === undefined ? null : Object.fromEntries(["status", "holder_name", "pending_email", "holder_customer_id", "cancel_cause", "access_note", "kept_at"].map((c) => [c, row[c] ?? null])));

      it("asks a course's buyer to start it early and mails its withdrawal information; a show's buyer is told there is no right of withdrawal", async (ctx) => {
        needsWrites(() => ctx.skip());
        // Made and moved through the box office with the online channel a web checkout writes: the rules are the
        // order's own, whoever writes, and this keeps the run inside the public door's hourly budgets (link claims,
        // anonymous creates), which the steps below spend on a server clock that stands still. The page's own part
        // (sending the ask only where the install takes it) is the audience port's unit test.
        const box = await staffPort(ADMIN);
        const events = await box.rows("events");
        const types = await box.rows("ticket_types");
        const yesNo = (v: unknown) => v === true || v === 1 || v === "1";
        const order = async (id: number) => (await rows("orders")).find((o) => o.id === id)!;
        // A talk on a set date carries no right of withdrawal until the venue marks it a course or training.
        const studio = events.find((e) => e["name"] === "Home Studio Basics")!;
        const place = types.find((t) => t["event_id"] === studio.id)!;
        expect(yesNo(studio["training"])).toBe(false);
        await box.update("events", studio.id, { training: true });
        try {
          // 16:30 on 28 July, doors on 8 August: inside the 14 days, so Adminium asks for the early start.
          const email = `tara.${engine}@waveform.dev`;
          const made = await box.newOrder({ values: { event_id: studio.id, buyer_name: "Tara Quinn", email, channel: "online", language: "en-US" }, tickets: [{ ticket_type_id: place.id }] }, key("course"));
          const held = await order(made.data.id);
          expect([yesNo(held["training"]), Number(held["withdrawal_right"]), Number(held["early_start_needed"])]).toEqual([true, 1, 1]);
          // Without the ask the order does not move on, whoever moves it.
          expect(await refusal(() => box.move(made.data.id, "door"))).toMatchObject({ status: 409, code: "STATE_MOVE_REFUSED" });
          expect((await order(made.data.id))["status"]).toBe("held");
          const before = await sinkCount();
          await box.update("orders", made.data.id, { early_start: true });
          expect((await box.move(made.data.id, "door"))["status"]).toBe("door");
          const kept = await order(made.data.id);
          expect([yesNo(kept["early_start"]), kept["early_start_at"] !== null && kept["early_start_at"] !== undefined, Number(kept["early_start_record"])]).toEqual([true, true, 1]);
          const mail = await mailTo(email, before, /Your tickets/);
          expect(mail.text).toContain("Right of withdrawal");
          expect(mail.text).toContain("Model withdrawal form");
          expect(mail.text).toContain("Your request of");
          expect(mail.text).not.toContain("No right of withdrawal");
        } finally {
          await box.update("events", studio.id, { training: false });
        }

        // A course further off than the withdrawal period needs no ask: proved on the order's formula
        // (`src/manifest/withdrawal-rules.test.ts`).

        // A show on a set date: no ask, and the line in the mail.
        const low = events.find((e) => e["name"] === "Low Ceiling: new material night")!;
        const seat = types.find((t) => t["event_id"] === low.id && Number(t["price"]) > 0)!;
        const email = `uma.${engine}@waveform.dev`;
        const made = await box.newOrder({ values: { event_id: low.id, buyer_name: "Uma Berg", email, channel: "online", language: "en-US" }, tickets: [{ ticket_type_id: seat.id }] }, key("show"));
        const fresh = await order(made.data.id);
        expect([yesNo(fresh["training"]), Number(fresh["no_withdrawal"]), Number(fresh["early_start_needed"])]).toEqual([false, 1, 0]);
        const before = await sinkCount();
        expect((await box.move(made.data.id, "door"))["status"]).toBe("door");
        const mail = await mailTo(email, before, /Your tickets/);
        expect(mail.text).toContain("No right of withdrawal: an event on a set date.");
        expect(mail.text).not.toContain("Model withdrawal form");
      }, 300_000);

      it("keeps each buyer to their own orders, signed in or by an order's own link", async (ctx) => {
        needsWrites(() => ctx.skip());
        const venue = await (await audience()).venue();
        const show = (name: string) => venue.events.find((e) => e["name"] === name)!;
        const standard = (e: Row) => venue.types.find((t) => t["event_id"] === e.id && t["name"] === "Standard")!.id;
        for (const [who, name, on] of [["a", "Rui Costa", "Neon Circuit"], ["b", "Lena Sato", "Cinder"]] as const) {
          const buyer = await audience();
          const e = show(on);
          const body = { values: { event_id: e.id, room_id: e["room_id"], buyer_name: name, email: pair[who].email, language: "en-US" }, tickets: [{ ticket_type_id: standard(e) }, { ticket_type_id: standard(e) }] };
          const total = Number((await buyer.quote(body)).data["total"]);
          const made = await buyer.buy({ ...body, expect: { total } }, key(`pair-${who}`));
          const held = await buyer.order();
          for (const [i, t] of held.tickets.entries()) await buyer.nameTicket(t.id, [name, "Jo Petrak"][i]!);
          await buyer.choose("door");
          pair[who].id = made.data.id;
          pair[who].token = made.link!.token;
        }
        // A signs in with the code their email carries, and reads their own order only.
        const a = await signIn("a");
        signedA = a;
        expect((await a.me())?.email).toBe(pair.a.email);
        expect((await a.myOrders()).orders.map((o) => o.order.id)).toEqual([pair.a.id]);
        // B's order, as A, by every door of A's: as if it were not there.
        const bTickets = (await rows("tickets")).filter((t) => t["order_id"] === pair.b.id);
        expect((await refusal(() => a.myOrder(pair.b.id)))?.code).toBe("PUBLIC_REF_NOT_FOUND");
        expect((await refusal(() => a.updateOrder({ access_note: "mine now" }, pair.b.id)))?.code).toBe("PUBLIC_REF_NOT_FOUND");
        expect(await refusal(() => a.nameTicket(bTickets[0]!.id, "Someone Else"))).not.toBeNull();
        expect(await refusal(() => a.sendTicket(bTickets[1]!.id, "taker@waveform.dev", "A Taker"))).not.toBeNull();
        expect((await rows("tickets")).filter((t) => t["order_id"] === pair.b.id).map((t) => [t["holder_name"], t["status"]])).toEqual(bTickets.map((t) => [t["holder_name"], t["status"]]));
        // As A, every other change to B's rows, by every door of A's: refused, and B's rows as they were.
        const refs = publicRefs(real);
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys: Record<string, string> }>("/apps/events/customer/surface-config.json"));
        const aSession = pair.a.sent.get(`Bearer ${served.publishableKey}`)!;
        expect(aSession).toBeTruthy();
        heldSession = aSession;
        const bOrderBefore = snap((await rows("orders")).find((o) => o.id === pair.b.id));
        const aCustomer = (await rows("customers")).find((c) => c["email"] === pair.a.email)!;
        const someoneWaiting = (await rows("waitlist")).find((x) => x["customer_id"] !== aCustomer.id && x["status"] === "waiting")!;
        const paidNotA = (await rows("orders")).find((o) => o["status"] === "paid" && o["customer_id"] !== aCustomer.id)!;
        for (const [ref, values] of [
          [refs.myCancels, { status: "cancelled" }],
          [refs.myReturns, { status: "returned", cancel_cause: "buyer" }],
          [refs.myReturns, { status: "returned" }],
          [refs.myTickets, { status: "refund_asked" }],
        ] as const) {
          const got = await publicCall("customer", aSession, `/api/v1/public/records/${ref}/${String(bTickets[0]!.id)}`, { method: "PATCH", body: { values } });
          expect(got.status, ref).toBeGreaterThanOrEqual(400);
        }
        expect((await publicCall("customer", aSession, `/api/v1/public/records/${refs.myTickets}/${String(bTickets[0]!.id)}`)).status).not.toBe(200);
        expect(await refusal(() => a.keep(pair.b.id))).not.toBeNull();
        expect(await refusal(() => a.choose("let_go", undefined, pair.b.id))).not.toBeNull();
        expect(await refusal(() => a.leaveWaitlist(someoneWaiting.id))).not.toBeNull();
        if (withInvoices()) expect(await refusal(() => a.receipt(paidNotA.id))).not.toBeNull();
        expect((await rows("tickets")).filter((t) => t["order_id"] === pair.b.id).map(snap)).toEqual(bTickets.map(snap));
        expect(snap((await rows("orders")).find((o) => o.id === pair.b.id))).toEqual(bOrderBefore);
        expect((await rows("waitlist")).find((x) => x.id === someoneWaiting.id)!["status"]).toBe("waiting");

        // What A's session reads through each door of theirs, row by row: nothing of anyone else's. A holds a
        // waitlist place and a reminder first, so those doors answer rows to judge.
        const venueNow = await a.venue();
        const velvet = venueNow.events.find((e) => e["name"] === "Velvet Hour")!;
        const bloom = venueNow.events.find((e) => e["name"] === "Static Bloom")!;
        await a.joinWaitlist(velvet.id, pair.a.email, 1);
        await a.remindMe(bloom.id, pair.a.email, null);
        const others = new Set((await rows("orders")).filter((o) => o.id !== pair.a.id).map((o) => o.id));
        expect(others.size).toBeGreaterThan(700);
        const held = new Set((await rows("tickets")).filter((t) => t["holder_customer_id"] === aCustomer.id).map((t) => t.id));
        const waits = new Set((await rows("waitlist")).filter((x) => x["customer_id"] === aCustomer.id).map((x) => x.id));
        const rems = new Set((await rows("reminders")).filter((x) => x["customer_id"] === aCustomer.id).map((x) => x.id));
        expect([waits.size > 0, rems.size > 0]).toEqual([true, true]);
        const theirs = (ref: string, row: Row) =>
          ref === refs.myOrders
            ? others.has(row.id)
            : ref === refs.account
              ? row["email"] !== pair.a.email
              : ref === refs.heldTickets
                ? !held.has(row.id)
                : ref === refs.myWaitlist
                  ? !waits.has(row.id)
                  : ref === refs.myReminders
                    ? !rems.has(row.id)
                    : row["order_id"] !== undefined
                      ? others.has(row["order_id"] as number)
                      : row["customer_id"] !== undefined && row["customer_id"] !== aCustomer.id;
        const reads = [refs.myOrders, refs.myTickets, refs.heldTickets, refs.myWaitlist, refs.myReminders];
        const changeOnly = [refs.myNames, refs.myReturns, refs.myCancels];
        for (const ref of [...reads, ...changeOnly]) {
          const got = await publicCall("customer", aSession, `/api/v1/public/records/${ref}?limit=200`);
          // A change-only door answers a read 404.
          expect(got.status, ref).toBe(changeOnly.includes(ref) ? 404 : 200);
          const data = (got.body.data ?? []) as Row[];
          expect(data.filter((row) => theirs(ref, row)), ref).toEqual([]);
          if (ref === refs.myWaitlist || ref === refs.myReminders) expect(data.length, ref).toBeGreaterThan(0);
        }
        // The person's own account row: theirs alone.
        const account = await publicCall("customer", aSession, `/api/v1/public/records/${refs.account}?limit=200`);
        expect(account.status).toBe(200);
        expect(((account.body.data ?? []) as Row[]).map((row) => row["email"])).toEqual([pair.a.email]);
        // B's own link opens B's order, and never A's: read, changed and listed through the link's door itself.
        const b = await audience(pair.b.sent);
        await b.openOrder(pair.b.token);
        expect((await b.order()).order.id).toBe(pair.b.id);
        const bLink = pair.b.sent.get(`Bearer ${served.publicKeys["link"]!}`)!;
        expect(bLink).toBeTruthy();
        expect((await publicCall("link", bLink, `/api/v1/public/records/${refs.linkOrder}/${String(pair.a.id)}`)).status).toBe(404);
        expect((await publicCall("link", bLink, `/api/v1/public/records/${refs.linkOrder}/${String(pair.a.id)}`, { method: "PATCH", body: { values: { access_note: "mine now" } } })).status).toBe(404);
        for (const ref of [refs.linkOrder, refs.linkTickets, refs.linkNames, refs.linkReturns, refs.linkCancels]) {
          const got = await publicCall("link", bLink, `/api/v1/public/records/${ref}?limit=200`);
          expect([200, 404], ref).toContain(got.status);
          expect(((got.body.data ?? []) as Row[]).filter((row) => (ref === refs.linkOrder ? row.id : row["order_id"]) !== pair.b.id), ref).toEqual([]);
        }
        // B's link against A's tickets by id: not there to read, and no change reaches them; nor A's receipt.
        const aTickets = (await rows("tickets")).filter((t) => t["order_id"] === pair.a.id);
        const aT = aTickets[0]!;
        for (const [ref, values] of [
          [refs.linkTickets, { status: "offered", pending_email: "taker@waveform.dev", pending_name: "A Taker" }],
          [refs.linkTickets, { status: "refund_asked" }],
          [refs.linkNames, { holder_name: "X" }],
          [refs.linkReturns, { status: "returned" }],
          [refs.linkReturns, { status: "returned", cancel_cause: "buyer" }],
          [refs.linkCancels, { status: "cancelled" }],
        ] as const) {
          expect((await publicCall("link", bLink, `/api/v1/public/records/${ref}/${String(aT.id)}`, { method: "PATCH", body: { values } })).status, ref).toBe(404);
        }
        expect((await publicCall("link", bLink, `/api/v1/public/records/${refs.linkTickets}/${String(aT.id)}`)).status).toBe(404);
        expect((await rows("tickets")).filter((t) => t["order_id"] === pair.a.id).map(snap)).toEqual(aTickets.map(snap));
        if (withInvoices()) {
          const render = await publicCall("link", bLink, "/api/v1/public/documents/render", { method: "POST", body: { kind: "receipt", ref: refs.linkOrder, id: String(paidNotA.id) } });
          expect(render.status).toBe(404);
        }
        // No session at all: nothing of anyone's, by any door of a person or a link — read or changed.
        const orderOf = (await rows("orders")).find((o) => o["status"] === "door")!;
        const ticketOfIt = (await rows("tickets")).find((t) => t["order_id"] === orderOf.id)!;
        const idFor: Record<string, number> = { orders: orderOf.id, tickets: ticketOfIt.id, waitlist: someoneWaiting.id, customers: aCustomer.id, settings: 1, reminders: [...rems][0]! };
        const personal: [string, string, string][] = [
          ["customer", refs.account, "customers"],
          ["customer", refs.myOrders, "orders"],
          ["customer", refs.myTickets, "tickets"],
          ["customer", refs.myNames, "tickets"],
          ["customer", refs.myReturns, "tickets"],
          ["customer", refs.myCancels, "tickets"],
          ["customer", refs.heldTickets, "tickets"],
          ["customer", refs.myWaitlist, "waitlist"],
          ["customer", refs.myReminders, "reminders"],
          ["customer", refs.bank, "settings"],
          ["link", refs.linkOrder, "orders"],
          ["link", refs.linkTickets, "tickets"],
          ["link", refs.linkNames, "tickets"],
          ["link", refs.linkReturns, "tickets"],
          ["link", refs.linkCancels, "tickets"],
          ["link", refs.linkBank, "settings"],
          ["confirm", refs.confirmOrder, "orders"],
          ["confirm", refs.confirmBank, "settings"],
          ["ticket", refs.ticket, "tickets"],
        ];
        for (const [keyName, ref, table] of personal) {
          const read = await publicCall(keyName, null, `/api/v1/public/records/${ref}?limit=200`);
          expect(read.status, `${keyName} ${ref}`).not.toBe(200);
          const write = await publicCall(keyName, null, `/api/v1/public/records/${ref}/${String(idFor[table])}`, { method: "PATCH", body: { values: { status: "let_go" } } });
          expect(write.status, `${keyName} ${ref} PATCH`).toBeGreaterThanOrEqual(400);
        }
        // The venue's public face carries no bank details: those are for a proved session only.
        const face = await publicCall("customer", null, `/api/v1/public/records/${refs.settings}`);
        expect(((face.body.data ?? []) as Row[]).flatMap((row) => Object.keys(row).filter((k) => k.startsWith("bank_")))).toEqual([]);
        expect((await rows("orders")).find((o) => o.id === pair.a.id)!["access_note"]).toBeNull();
      }, 420_000);

      it("hides an unpaid transfer's codes from the buyer, signed in or by the order's link", async (ctx) => {
        needsWrites(() => ctx.skip());
        const a = signedA!;
        const venue = await a.venue();
        const cinder = venue.events.find((e) => e["name"] === "Cinder")!;
        const standard = venue.types.find((t) => t["event_id"] === cinder.id && t["name"] === "Standard")!.id;
        const body = { values: { event_id: cinder.id, room_id: cinder["room_id"], buyer_name: "Rui Costa", email: pair.a.email, language: "en-US" }, tickets: [{ ticket_type_id: standard }] };
        const total = Number((await a.quote(body)).data["total"]);
        const made = await a.buy({ ...body, expect: { total } }, key("xfer-a"));
        await a.choose("confirming", undefined, made.data.id);
        const box = await staffPort(ADMIN);
        const confirmToken = String((await box.list("orders", { where: [{ column: "id", eq: made.data.id }] })).rows[0]!["confirm_token"]);
        expect((await (await audience()).confirmTransfer(confirmToken))["status"]).toBe("awaiting_transfer");
        const mine = (await a.myOrders()).orders.find((o) => o.order.id === made.data.id)!;
        expect([mine.order["status"], mine.tickets.map((t) => t["code"] ?? null)]).toEqual(["awaiting_transfer", [null]]);
        const byLink = await audience();
        await byLink.openOrder(made.link!.token);
        expect((await byLink.order()).tickets.map((t) => t["code"] ?? null)).toEqual([null]);
        // The sample's own: WV-S8809 waits for its transfer, and neither of its tickets shows a code.
        const s8809 = (await box.list("orders", { where: [{ column: "number", eq: "WV-S8809" }] })).rows[0]!;
        const sample = await audience();
        await sample.openOrder(String(s8809["link_token"]));
        const read = await sample.order();
        expect([read.order["status"], read.tickets.length, read.tickets.map((t) => t["code"] ?? null)]).toEqual(["awaiting_transfer", 2, [null, null]]);
        // Once paid, the codes come, and the payment's email with them — carrying the receipt when an add-on draws one.
        const before = await sinkCount();
        // As the box office marks a transfer paid: the payment, then the order's move.
        await box.recordPayment(made.data.id, total, "bank_transfer");
        await box.move(made.data.id, "paid", { paid_method: "bank_transfer" });
        expect((await a.myOrders()).orders.find((o) => o.order.id === made.data.id)!.tickets.every((t) => typeof t["code"] === "string")).toBe(true);
        expect(await outboxRow(made.data.id, "payment-received")).toBe("sent");
        const paidMail = (await mailTo(pair.a.email, before, /^Payment received · Cinder · WV-/)) as unknown as { text: string; attachments?: { contentType: string }[] };
        expect([paidMail.text.includes("Your receipt is attached."), (paidMail.attachments ?? []).some((f) => f.contentType === "application/pdf")]).toEqual(withInvoices() ? [true, true] : [false, false]);
        // The receipt the order page offers once paid: drawn by Invoices & Receipts, saved as a file.
        expect((await a.config()).receipts).toBe(withInvoices());
        if (withInvoices()) {
          const file = await a.receipt(made.data.id);
          expect([file.type, file.size > 500]).toEqual(["application/pdf", true]);
        }
        xferA = made.data.id;
      }, 240_000);

      /** A Neon ticket offered to a friend who never answers, and its link: judged a day on, once the offer has lapsed. */
      let lapsing: { ticket: number; link: string } | null = null;

      it("sends a ticket to a friend: sent again after a take-back, accepted with a new code the buyer no longer sees", async (ctx) => {
        needsWrites(() => ctx.skip());
        const a = signedA!;
        const box = await staffPort(ADMIN);
        const kai = `kai.${engine}@waveform.dev`;
        const lee = `lee.${engine}@waveform.dev`;
        const ticketOf = async (id: number) => (await box.list("tickets", { where: [{ column: "id", eq: id }] })).rows[0]!;
        const aTickets = (await a.myOrders()).orders.find((o) => o.order.id === pair.a.id)!.tickets;
        const second = aTickets.find((t) => t["holder_name"] === "Jo Petrak")!;
        const own = aTickets.find((t) => t["holder_name"] === "Rui Costa")!;
        const oldCode = String((await ticketOf(second.id))["code"]);
        const offers = async () => (await box.list("messages", { where: [{ column: "kind", eq: "friend-offer" }, { column: "to_address", eq: kai }] })).rows.length;
        await a.sendTicket(second.id, kai, "Kai Renner");
        // The first friend's link, opened before the take-back: it opens nothing once the ticket went to someone else.
        const first = String((await ticketOf(second.id))["link_token"]);
        const old = await audience();
        await old.openTicket(first);
        await a.takeBack(second.id);
        await a.sendTicket(second.id, lee, "Lee Tan");
        expect(await refusal(() => old.acceptTicket(first, "Old Friend"))).not.toBeNull();
        expect(await refusal(async () => (await audience()).openTicket(first))).not.toBeNull();
        expect((await ticketOf(second.id))["holder_customer_id"] ?? null).toBeNull();
        await a.takeBack(second.id);
        await a.sendTicket(second.id, kai, "Kai Renner");
        // Each send is its own email: the second after a take-back goes too.
        expect(await offers()).toBe(2);
        // Until Kai accepts, the ticket is still the buyer's, with the code it had (the page shows "Sent to Kai Renner" instead).
        const pending = (await a.myOrders()).orders.find((o) => o.order.id === pair.a.id)!.tickets.find((t) => t.id === second.id)!;
        expect([pending["status"], pending["pending_name"], pending["code"] ?? null]).toEqual(["offered", "Kai Renner", oldCode]);
        // Kai opens the ticket by its link: no code until it is theirs; accepted, a new one.
        const friendSent = new Map<string, string>();
        const friend = await audience(friendSent);
        const opened = await friend.openTicket(String((await ticketOf(second.id))["link_token"]));
        expect([opened["status"], opened["code"] ?? null]).toEqual(["offered", null]);
        const accepted = await friend.acceptTicket(String((await ticketOf(second.id))["link_token"]), "Kai Renner");
        expect([accepted["status"], accepted["holder_name"], typeof accepted["code"]]).toEqual(["valid", "Kai Renner", "string"]);
        expect(accepted["code"]).not.toBe(oldCode);
        const after = (await a.myOrders()).orders.find((o) => o.order.id === pair.a.id)!.tickets.find((t) => t.id === second.id)!;
        expect([after["holder_name"], after["code"] ?? null]).toEqual(["Kai Renner", null]);
        // Nothing of the friend's reaches the buyer: no address, no account, only that it was accepted.
        expect([after["holder_email"] ?? null, after["pending_email"] ?? null, after["holder_customer_id"] ?? null, after["accepted_at"] !== null && after["accepted_at"] !== undefined]).toEqual([null, null, null, true]);
        // The old code opens nothing at the door any more.
        expect(await box.find(oldCode, (await box.list("event_days", { where: [{ column: "event_id", eq: second["event_id"] }] })).rows[0]!.id)).toBeNull();

        // Nothing the buyer does reaches the ticket now: signed in, or by the order's own link.
        const tries = (door: AdminiumAudience) => [
          () => door.sendTicket(second.id, `x.${engine}@waveform.dev`, "X"),
          () => door.takeBack(second.id),
          () => door.askRefund(second.id),
          () => door.nameTicket(second.id, "Someone"),
          () => door.cancelTicket(second.id),
          () => door.cancelTicket(second.id, true),
        ];
        for (const run of tries(a)) expect(await refusal(run)).not.toBeNull();
        const byLink = await audience();
        await byLink.openOrder(pair.a.token);
        expect((await byLink.order()).tickets.find((t) => t.id === second.id)!["code"] ?? null).toBeNull();
        for (const run of tries(byLink)) expect(await refusal(run)).not.toBeNull();
        const still = await ticketOf(second.id);
        expect([still["status"], still["holder_name"], still["code"]]).toEqual(["valid", "Kai Renner", accepted["code"]]);

        // The friend's own: Kai, signed in, reads the ticket with its code among those they hold, and nothing of A's.
        const kaiCustomer = async () => (await rows("customers")).find((c) => c["email"] === kai)!;
        const kaiSent = new Map<string, string>();
        const kaiSigned = await signInAs(kai, kaiSent);
        const mineNow = await kaiSigned.myOrders();
        expect(mineNow.held.filter((t) => t.id === second.id).map((t) => [t.id, t["code"]])).toEqual([[second.id, accepted["code"]]]);
        expect(mineNow.orders.filter((o) => o.order.id === pair.a.id)).toEqual([]);
        const refs = publicRefs(real);
        const k = await keys();
        const kaiId = (await kaiCustomer()).id;
        const kaiHolds = new Set((await rows("tickets")).filter((t) => t["holder_customer_id"] === kaiId).map((t) => t.id));
        const heldRead = await publicCall("customer", kaiSent.get(k.customer)!, `/api/v1/public/records/${refs.heldTickets}?limit=200`);
        expect(heldRead.status).toBe(200);
        const heldRows = (heldRead.body.data ?? []) as Row[];
        expect([heldRows.length > 0, heldRows.filter((t) => !kaiHolds.has(t.id))]).toEqual([true, []]);
        // Kai's ticket link reaches that ticket alone: A's own ticket is not there, to read or to change.
        const kaiLink = friendSent.get(k.ticket)!;
        expect(kaiLink).toBeTruthy();
        expect((await publicCall("ticket", kaiLink, `/api/v1/public/records/${refs.ticket}/${String(own.id)}`)).status).toBe(404);
        expect((await publicCall("ticket", kaiLink, `/api/v1/public/records/${refs.ticket}/${String(own.id)}`, { method: "PATCH", body: { values: { status: "valid", holder_name: "Kai Renner" } } })).status).toBe(404);

        // An offer nobody answers: a Neon ticket of a buyer's own, offered now; its link is judged a day on.
        const buyer = await audience();
        const venue = await buyer.venue();
        const neon = venue.events.find((e) => e["name"] === "Neon Circuit")!;
        const std = venue.types.find((t) => t["event_id"] === neon.id && t["name"] === "Standard")!;
        const body = { values: { event_id: neon.id, room_id: neon["room_id"], buyer_name: "Ola Berg", email: `ola.${engine}@waveform.dev`, language: "en-US" }, tickets: [{ ticket_type_id: std.id }] };
        await buyer.buy({ ...body, expect: { total: Number((await buyer.quote(body)).data["total"]) } }, key("lapse"));
        const t = (await buyer.order()).tickets[0]!;
        await buyer.nameTicket(t.id, "Ola Berg");
        await buyer.choose("door");
        await buyer.sendTicket(t.id, `nobody.${engine}@waveform.dev`, "Nobody Answers");
        lapsing = { ticket: t.id, link: String((await ticketOf(t.id))["link_token"]) };
      }, 420_000);

      it("opens one order by a confirm link: another checkout's is not there, to read or to move on", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const venue = await (await audience()).venue();
        const cinder = venue.events.find((e) => e["name"] === "Cinder")!;
        const std = venue.types.find((t) => t["event_id"] === cinder.id && t["name"] === "Standard")!;
        const checkout = async (who: string) => {
          const buyer = await audience();
          const body = { values: { event_id: cinder.id, room_id: cinder["room_id"], buyer_name: who, email: `${who.toLowerCase()}.${engine}@waveform.dev`, language: "en-US" }, tickets: [{ ticket_type_id: std.id }] };
          const made = await buyer.buy({ ...body, expect: { total: Number((await buyer.quote(body)).data["total"]) } }, key(`confirm-${who}`));
          await buyer.choose("confirming");
          return (await box.list("orders", { where: [{ column: "id", eq: made.data.id }] })).rows[0]!;
        };
        const x = await checkout("Xena");
        const y = await checkout("Yuri");
        const sent = new Map<string, string>();
        const byX = await audience(sent);
        expect((await byX.openConfirm(String(x["confirm_token"]))).id).toBe(x.id);
        const xSession = sent.get((await keys()).confirm)!;
        expect(xSession).toBeTruthy();
        const refs = publicRefs(real);
        expect((await publicCall("confirm", xSession, `/api/v1/public/records/${refs.confirmOrder}/${String(y.id)}`)).status).toBe(404);
        expect((await publicCall("confirm", xSession, `/api/v1/public/records/${refs.confirmOrder}/${String(y.id)}`, { method: "PATCH", body: { values: { status: "awaiting_transfer" } } })).status).toBe(404);
        expect((await box.list("orders", { where: [{ column: "id", eq: y.id }] })).rows[0]!["status"]).toBe("confirming");
        // The confirm link's own bank details, for the order it confirms: read through that link alone.
        expect(String((await byX.bank("confirm"))["bank_account_number"] ?? "")).not.toBe("");
        for (const who of [x, y]) await box.move(who.id, "let_go").catch(() => undefined);
      }, 240_000);

      it("gives the bank details to a proved session only, on each of its doors", async (ctx) => {
        needsWrites(() => ctx.skip());
        const a = signedA!;
        expect(String((await a.bank("me"))["bank_account_number"] ?? "")).not.toBe("");
        const byLink = await audience();
        await byLink.openOrder(pair.a.token);
        expect(String((await byLink.bank("link"))["bank_account_number"] ?? "")).not.toBe("");
        expect(await refusal(async () => (await audience()).bank("me"))).not.toBeNull();
      }, 120_000);

      it("shows nothing of a show still being drafted: its days, acts, ticket types and questions stay the box office's", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const room = (await box.rows("rooms"))[0]!;
        const doors = "2026-09-18T23:00:00.000Z";
        const draft = await box.saveEvent(
          null,
          { slug: `draft-${engine}-${String(Date.now())}`, name: "Draft Night", room_id: room.id, doors_at: doors, starts_at: "2026-09-18T23:30:00.000Z", curfew_at: "2026-09-19T03:00:00.000Z" },
          {
            event_days: [{ day: 1, doors_at: doors, curfew_at: "2026-09-19T03:00:00.000Z" }],
            ticket_types: [{ name: "Standard", price: "20.00", capacity: 50, visibility: "public" }],
            acts: [{ name: "The Unannounced", starts_at: "2026-09-18T23:30:00.000Z" }],
            questions: [{ text: "Anything we should know?" }],
          },
        );
        expect(draft["status"]).toBe("draft");
        const venue = await (await audience()).venue();
        expect([
          venue.events.some((e) => e.id === draft.id),
          venue.days.some((d) => d["event_id"] === draft.id),
          venue.acts.some((x) => x["event_id"] === draft.id),
          venue.types.some((t) => t["event_id"] === draft.id),
          venue.questions.some((q) => q["event_id"] === draft.id),
        ]).toEqual([false, false, false, false, false]);
        // An announced show whose set times are not up: its acts by name, never their times.
        const refs = publicRefs(real);
        const events = await box.rows("events");
        const hidden = new Set(events.filter((e) => e["sets_published"] !== true && e["sets_published"] !== 1).map((e) => e.id));
        const timed = ((await publicCall("customer", null, `/api/v1/public/records/${refs.actTimes}?limit=200`)).body.data ?? []) as Row[];
        expect(timed.filter((x) => hidden.has(x["event_id"] as number))).toEqual([]);
        const named = ((await publicCall("customer", null, `/api/v1/public/records/${refs.acts}?limit=200`)).body.data ?? []) as Row[];
        expect(named.length).toBeGreaterThan(0);
        expect(named.filter((x) => x["starts_at"] !== undefined)).toEqual([]);
      }, 240_000);

      it("signs a buyer out everywhere: the session they held, sent again as it was, opens nothing", async (ctx) => {
        needsWrites(() => ctx.skip());
        const a = signedA!;
        await a.signOutEverywhere();
        expect(await a.me()).toBeNull();
        const refs = publicRefs(real);
        const replayed = await publicCall("customer", heldSession, `/api/v1/public/records/${refs.myOrders}`);
        expect([replayed.status === 200, (replayed.body.data ?? []) as Row[]]).toEqual([false, []]);
      }, 120_000);

      it("prices a code where it applies and nowhere else, and unlocks a presale only with its own", async (ctx) => {
        needsWrites(() => ctx.skip());
        const buyer = await audience();
        const venue = await buyer.venue();
        const show = (name: string) => venue.events.find((e) => e["name"] === name)!;
        const typeOf = (e: Row, name: string) => venue.types.find((t) => t["event_id"] === e.id && t["name"] === name)!;
        const cinder = show("Cinder");
        const two = { event_id: cinder.id, room_id: cinder["room_id"] };
        const lines = [{ ticket_type_id: typeOf(cinder, "Standard").id }, { ticket_type_id: typeOf(cinder, "Standard").id }];
        const plain = Number((await buyer.quote({ values: two, tickets: lines })).data["total"]);
        const crew = (await buyer.quote({ values: { ...two, code_text: "crew5" }, tickets: lines })).data;
        expect([Number(crew["discount"]), Number(crew["total"])]).toEqual([10, plain - 10]);
        const velvet = show("Velvet Hour");
        const onVelvet = await refusal(() => buyer.quote({ values: { event_id: velvet.id, room_id: velvet["room_id"], code_text: "CREW5" }, tickets: [{ ticket_type_id: velvet ? venue.types.find((t) => t["event_id"] === velvet.id)!.id : 0 }] }));
        expect(onVelvet?.status).toBeGreaterThanOrEqual(400);
        const bloom = show("Static Bloom");
        expect((await buyer.unlock(bloom.id, "CREW5")).length).toBe(0);
        expect((await buyer.unlock(bloom.id, "BLOOMEARLY")).map((t) => t["name"])).toEqual(["Presale"]);
      }, 180_000);

      it("forgets a buyer at their asking: the account emptied, the orders kept, their links stopped", async (ctx) => {
        needsWrites(() => ctx.skip());
        // B's order link, opened before the forget (as a page B left open would hold it).
        const linkSent = new Map<string, string>();
        const bl = await audience(linkSent);
        await bl.openOrder(pair.b.token);
        const k = await keys();
        const bLink = linkSent.get(k.link)!;
        expect(bLink).toBeTruthy();
        const b = await signIn("b");
        const bSession = pair.b.sent.get(k.customer)!;
        expect(bSession).toBeTruthy();
        await b.forget();
        expect(await b.me()).toBeNull();
        // Each session B held, sent again as it was: told once that it ended, and opening nothing.
        const refs = publicRefs(real);
        const byLink = await publicCall("link", bLink, `/api/v1/public/records/${refs.linkOrder}`);
        expect([byLink.status === 200, byLink.ended, (byLink.body.data ?? []) as Row[]]).toEqual([false, "forgotten", []]);
        const signedIn = await publicCall("customer", bSession, `/api/v1/public/records/${refs.myOrders}`);
        expect([signedIn.status === 200, signedIn.ended, (signedIn.body.data ?? []) as Row[]]).toEqual([false, "forgotten", []]);
        const bOrder = (await rows("orders")).find((o) => o.id === pair.b.id)!;
        const account = (await rows("customers")).find((c) => c.id === bOrder["customer_id"])!;
        expect([account["email"] ?? null, account["name"] ?? null, account["forgotten_at"] === null]).toEqual([null, null, false]);
        expect((await rows("orders")).find((o) => o.id === pair.b.id)!["status"]).toBe("door");
        expect(await refusal(async () => (await audience()).openOrder(pair.b.token))).not.toBeNull();
      }, 240_000);

      // ── the newsletter's tick, kept in Adminium's consent log ──

      type Panel = { declared: boolean; purposes: { purpose: string; state: string }[]; history: { state: string; source: string; detail: string | null; wordingVersion: string | null }[] };
      /** How a customer stands in the consent log, as the record page's panel reads it. */
      const panelOf = async (customerId: number) =>
        ok(await staff.post<{ data: Panel }>("/api/v1/consent/panel", { connectionId, table: tableIds["customers"]!, recordId: String(customerId) })).data;
      const said = (panel: Panel) => panel.history.map((e) => [e.state, e.source, e.detail, e.wordingVersion]);
      const newsOf = (panel: Panel) => panel.purposes.find((p) => p.purpose === "newsletter")!.state;
      const ticked = (value: unknown) => value === true || value === 1 || value === "1";
      /** A show of these steps' own, on sale: the sample's shows keep the places the other steps count. */
      let newsShow: Promise<Row> | null = null;
      const ownNewsShow = () =>
        (newsShow ??= (async () => {
          const box = await staffPort(ADMIN);
          const room = (await box.rows("rooms"))[0]!;
          const at = (h: number) => new Date(venueAt("2026-10-03T19:00") + h * 3_600_000).toISOString();
          const show = await box.create("events", { slug: `news-${engine}`, name: "Newsletter Night", room_id: room.id, doors_at: at(0), starts_at: at(1), curfew_at: at(4), ends_at: at(4) });
          await box.create("event_days", { event_id: show.id, day: 1, doors_at: at(0), curfew_at: at(4) });
          await box.create("ticket_types", { event_id: show.id, name: "Standard", price: 20, capacity: 50, pay_door: true, pay_transfer: true });
          await box.update("events", show.id, { status: "published" });
          return show;
        })());
      /** A checkout as the screens make it, through the order's own link: held, named, the tick (or not) at "Confirm", pay at the door. */
      const checkoutAs = async (email: string, language: string, tick: boolean, aud?: AdminiumAudience) => {
        const buyer = aud ?? (await audience());
        const own = await ownNewsShow();
        const venue = await buyer.venue();
        const show = venue.events.find((e) => e.id === own.id)!;
        const standard = venue.types.find((t) => t["event_id"] === show.id && t["name"] === "Standard")!;
        const body = { values: { event_id: show.id, room_id: show["room_id"], buyer_name: "Noor Haddad", email, language }, tickets: [{ ticket_type_id: standard.id }] };
        const made = await buyer.buy({ ...body, expect: { total: Number((await buyer.quote(body)).data["total"]) } }, key("tick"));
        await buyer.nameTicket((await buyer.order()).tickets[0]!.id, "Noor Haddad");
        await buyer.updateOrder({ opt_in: tick });
        expect((await buyer.choose("door"))["status"]).toBe("door");
        return made.data.id;
      };
      const tickBuyer = { email: `noor.${engine}@waveform.dev`, id: 0 };

      it("keeps a checkout's tick in the consent log, for its customer, in the language of the checkout; an unticked one keeps an earlier yes", async (ctx) => {
        needsWrites(() => ctx.skip());
        const first = await checkoutAs(tickBuyer.email, "fr-FR", true);
        const order = (await rows("orders")).find((o) => o.id === first)!;
        const customer = (await rows("customers")).find((c) => c.id === order["customer_id"])!;
        tickBuyer.id = customer.id;
        // The sale's record, the customer's own yes, their language, and one row in the log: from the form, the wording shown.
        expect([ticked(order["opt_in"]), customer["email"], ticked(customer["opt_in"]), customer["language"]]).toEqual([true, tickBuyer.email, true, "fr-FR"]);
        const panel = await panelOf(customer.id);
        expect([panel.declared, newsOf(panel), said(panel)]).toEqual([true, "yes", [["yes", "form", "events:orders", "v1 fr-FR"]]]);
        // A later checkout left unticked writes nothing: it takes back no earlier yes.
        const second = await checkoutAs(tickBuyer.email, "fr-FR", false);
        expect(ticked((await rows("orders")).find((o) => o.id === second)!["opt_in"])).toBe(false);
        expect(ticked((await rows("customers")).find((c) => c.id === customer.id)!["opt_in"])).toBe(true);
        expect(said(await panelOf(customer.id))).toEqual([["yes", "form", "events:orders", "v1 fr-FR"]]);
        // Never ticked: nothing in the log, and no yes.
        const plain = await checkoutAs(`omar.${engine}@waveform.dev`, "en-US", false);
        const plainOrder = (await rows("orders")).find((o) => o.id === plain)!;
        const omar = (await rows("customers")).find((c) => c.id === plainOrder["customer_id"])!;
        expect([ticked(omar["opt_in"]), said(await panelOf(omar.id))]).toEqual([false, []]);
      }, 240_000);

      it("keeps a signed-in buyer's tick at confirm too, and never lets their own account set the newsletter by hand", async (ctx) => {
        needsWrites(() => ctx.skip());
        const email = `rana.${engine}@waveform.dev`;
        const sent = new Map<string, string>();
        // Rana's first order makes her account; she then signs in by the code her email carries.
        await checkoutAs(email, "ar-EG", false);
        const rana = await signInAs(email, sent);
        const k = await keys();
        const session = sent.get(k.customer)!;
        expect(session).toBeTruthy();
        const me = (await rows("customers")).find((c) => c["email"] === email)!;
        // Her own account, by its own door: the name is hers to change, the newsletter is not.
        const refs = publicRefs(real);
        const byHand = await publicCall("customer", session, `/api/v1/public/records/${refs.account}/${String(me.id)}`, { method: "PATCH", body: { values: { opt_in: true } } });
        expect(byHand.status).toBeGreaterThanOrEqual(400);
        expect([ticked((await rows("customers")).find((c) => c.id === me.id)!["opt_in"]), said(await panelOf(me.id))]).toEqual([false, []]);
        // Signed in, her order's change at confirm carries the tick: kept for her, in her account's language.
        const mine = (await rana.myOrders()).orders[0]!.order;
        const tick = await publicCall("customer", session, `/api/v1/public/records/${refs.myOrders}/${String(mine.id)}`, { method: "PATCH", body: { values: { opt_in: true } } });
        expect(tick.status).toBe(200);
        expect([ticked((await rows("customers")).find((c) => c.id === me.id)!["opt_in"]), said(await panelOf(me.id))]).toEqual([true, [["yes", "form", "events:orders", "v1 ar-EG"]]]);
      }, 240_000);

      it("records the withdrawal when a buyer deletes their details: the log and the column agree", async (ctx) => {
        needsWrites(() => ctx.skip());
        const noor = await signInAs(tickBuyer.email);
        await noor.forget();
        const account = (await rows("customers")).find((c) => c.id === tickBuyer.id)!;
        expect([account["email"] ?? null, ticked(account["opt_in"]), account["forgotten_at"] === null]).toEqual([null, false, false]);
        const panel = await panelOf(tickBuyer.id);
        expect(said(panel)).toEqual([
          ["no", "person", "forget", null],
          ["yes", "form", "events:orders", "v1 fr-FR"],
        ]);
        expect(newsOf(panel)).toBe("no");
      }, 240_000);

      it("lets the box office's message to a show's buyers reach a buyer on the do-not-email list: it is service mail", async (ctx) => {
        needsWrites(() => ctx.skip());
        const email = `vera.${engine}@waveform.dev`;
        const orderId = await checkoutAs(email, "en-US", false);
        ok(await staff.post("/api/v1/consent/stop-list", { addresses: [email] }));
        // Sent by a box-office person, as the box office's own screen sends it.
        const roles = ok(await staff.get<{ data?: { id: string; slug: string }[]; roles?: { id: string; slug: string }[] }>("/api/v1/roles"));
        const role = (roles.data ?? roles.roles ?? []).find((r) => r.slug === "events-box-office")!;
        const person = { email: `bo.news.${engine}@waveform.test`, password: `box-${Math.random().toString(36).slice(2)}-${String(Date.now())}` };
        const invited = await staff.post("/api/v1/users", { email: person.email, name: "Priya", roleIds: [role.id] });
        const token = JSON.stringify(invited.body).match(/\/reset\/([A-Za-z0-9_-]+)/)![1]!;
        ok(await new Caller(server.base, { origin: server.base }).post("/api/v1/auth/password/reset", { token, newPassword: person.password }));
        const box = await staffPort(person);
        const own = await ownNewsShow();
        const before = await sinkCount();
        const sentOut = await box.broadcast({ event_id: own.id, audience: "everyone", template: "other", subject: "Doors at 19:30 tonight", body: "Doors open half an hour early tonight.", people: 1, order_count: 1 }, [{ order_id: orderId, to_address: email }], true);
        const message = await until(async () => (await box.list("messages", { where: [{ column: "broadcast_id", eq: sentOut.id }] })).rows.find((m) => m["status"] !== "queued"), "the message's email", 150_000);
        expect(`${String(message["status"])}${message["skip_reason"] ? `: ${String(message["skip_reason"])}` : ""}`).toBe("sent");
        expect((await mailTo(email, before, /Doors at 19:30 tonight/)).to).toContain(email);
      }, 240_000);

      it("resends an order's tickets: each code grouped, a friend's ticket by their name and never their code", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const tickets = (await box.list("tickets", { where: [{ column: "order_id", eq: pair.a.id }] })).rows;
        const own = tickets.find((t) => t["holder_name"] === "Rui Costa")!;
        const kais = tickets.find((t) => t["holder_name"] === "Kai Renner")!;
        const grouped = (code: unknown) => `${String(code).slice(0, 4)}-${String(code).slice(4)}`;
        const before = await sinkCount();
        await box.mail("tickets", [{ order_id: pair.a.id, to_address: pair.a.email }]);
        expect((await box.list("messages", { where: [{ column: "order_id", eq: pair.a.id }, { column: "kind", eq: "tickets" }] })).rows.map((m) => `${String(m["status"])}${m["error"] ? `: ${String(m["error"])}` : ""}`)).not.toContainEqual(expect.stringMatching(/^failed/));
        const mail = await mailTo(pair.a.email, before, /^Your tickets for Neon Circuit · WV-/);
        expect(mail.text).toContain(grouped(own["code"]));
        expect(mail.text).toContain("Kai Renner");
        for (const shown of [String(kais["code"]), grouped(kais["code"])]) expect(mail.text).not.toContain(shown);
      }, 240_000);

      it("times the night's email: at noon on the day for an evening show, at 18:00 the evening before for a daytime one", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const read = async (orderId: number, kind: string) => (await box.list("messages", { where: [{ column: "order_id", eq: orderId }, { column: "kind", eq: kind }] })).rows;
        // The outbox's own pass sets when a timed email is due, a moment after the move that made it.
        const dueOf = async (orderId: number, kind: string) => {
          const rows = await read(orderId, kind);
          if (rows.length > 0) await until(async () => ((await read(orderId, kind)).every((m) => m["due"] !== null && m["due"] !== undefined) ? true : undefined), `the ${kind} email's due moment`, 150_000).catch(() => undefined);
          // A moment reads back as its text, or (SQLite) as its milliseconds.
          const at = (v: unknown) => (typeof v === "number" ? v : Date.parse(String(v)));
          return (await read(orderId, kind)).map((m) => (m["due"] === null || m["due"] === undefined ? "none" : Number.isNaN(at(m["due"])) ? `unread: ${JSON.stringify(m["due"])}` : new Date(at(m["due"])).toISOString()));
        };
        expect(await dueOf(xferA, "tonight")).toEqual([new Date(venueAt("2026-08-14T12:00")).toISOString()]);
        expect(await dueOf(xferA, "tomorrow")).toEqual([]);
        const buyer = await audience();
        const venue = await buyer.venue();
        const studio = venue.events.find((e) => e["name"] === "Home Studio Basics")!;
        const place = venue.types.find((t) => t["event_id"] === studio.id)!;
        const body = { values: { event_id: studio.id, room_id: studio["room_id"], buyer_name: "Dana Ilić", email: `dana.${engine}@waveform.dev`, language: "en-US" }, tickets: [{ ticket_type_id: place.id }] };
        const made = await buyer.buy({ ...body, expect: { total: Number((await buyer.quote(body)).data["total"]) } }, key("studio"));
        await buyer.nameTicket((await buyer.order()).tickets[0]!.id, "Dana Ilić");
        await buyer.choose("door");
        expect(await dueOf(made.data.id, "tomorrow")).toEqual([new Date(venueAt("2026-08-07T18:00")).toISOString()]);
        expect(await dueOf(made.data.id, "tonight")).toEqual([]);
      }, 240_000);

      it("writes a message to a show's buyers one email an order: Hollow Tide's 90 orders are 88 people", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const hollow = (await box.rows("events")).find((e) => e["name"] === "Hollow Tide")!;
        const buyers = (await box.list("orders", { where: [{ column: "event_id", eq: hollow.id }, { column: "status", in: ["door", "paid", "awaiting_transfer", "overdue", "no_charge"] }], limit: 200 })).rows;
        const people = new Set(buyers.map((o) => String(o["email"]).toLowerCase()));
        expect([people.size, buyers.length]).toEqual([88, 90]);
        const sent = await box.broadcast({ event_id: hollow.id, audience: "everyone", template: "other", subject: "Doors open early", body: "Doors open at 19:00 on the night.", people: people.size, order_count: buyers.length }, buyers.map((o) => ({ order_id: o.id, to_address: o["email"] })), true);
        const rowsOf = (await box.list("messages", { where: [{ column: "broadcast_id", eq: sent.id }], limit: 200 })).rows;
        expect(rowsOf.length).toBe(90);
        const twice = [...people].filter((p) => buyers.filter((o) => String(o["email"]).toLowerCase() === p).length === 2);
        expect(twice.length).toBe(2);
        for (const p of twice) expect(rowsOf.filter((m) => String(m["to_address"]).toLowerCase() === p).length).toBe(2);
      }, 240_000);

      it("runs the box office's writes: a sale paid now and its retry, comps refused when all are issued, a transfer paid, a part cancel and its refund", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const events = await box.rows("events");
        const types = await box.rows("ticket_types");
        const neon = events.find((e) => e["name"] === "Neon Circuit")!;
        const typeOf = (name: string) => types.find((t) => t["event_id"] === neon.id && t["name"] === name)!;
        const body = { values: { event_id: neon.id, buyer_name: "Walk-in", channel: "box_office" }, tickets: [{ ticket_type_id: typeOf("Standard").id }, { ticket_type_id: typeOf("Standard").id }], expect: { total: 56 } };
        const k = key("sale");
        const sale = await box.newOrder(body, k);
        expect([sale.data["status"], sale.tickets.length, Number(sale.data["total"])]).toEqual(["held", 2, 56]);
        expect((await box.newOrder(body, k)).replayed).toBe(true);
        await box.recordPayment(sale.data.id, 56, "card");
        expect((await box.move(sale.data.id, "paid"))["status"]).toBe("paid");
        expect(await refusal(() => box.move(sale.data.id, "paid"))).toMatchObject({ status: 409, code: "STATE_UNCHANGED" });
        // Comps: all 4 are issued.
        expect(await refusal(() => box.newOrder({ values: { event_id: neon.id, channel: "box_office" }, tickets: [{ ticket_type_id: typeOf("Comps").id }] }, key("comps")))).toMatchObject({ status: 409, code: "CAPACITY_FULL" });
        // The transfer the buyer confirmed, paid in full, is paid.
        const waiting = (await box.list("orders", { where: [{ column: "email", eq: "jo.contract@example.com" }] })).rows[0]!;
        await box.recordPayment(waiting.id, Number(waiting["balance"]), "bank_transfer");
        expect((await box.move(waiting.id, "paid"))["status"]).toBe("paid");
        // One ticket of the paid sale cancelled: the money for it is due back, then recorded as given back.
        await box.cancelTickets([sale.tickets[0]!.id], "box_office");
        const after = (await box.list("orders", { where: [{ column: "id", eq: sale.data.id }] })).rows[0]!;
        expect([after["status"], Number(after["balance"])]).toEqual(["paid", -28]);
        await box.recordRefund(sale.data.id, 28, "card", "cancelled_tickets");
        expect(Number((await box.list("orders", { where: [{ column: "id", eq: sale.data.id }] })).rows[0]!["balance"])).toBe(0);
      }, 180_000);

      it("takes a refund request through the order's own link: one approved, one declined", async (ctx) => {
        needsWrites(() => ctx.skip());
        const aud = await audience();
        const venue = await aud.venue();
        const cinder = venue.events.find((e) => e["name"] === "Cinder")!;
        const std = venue.types.find((t) => t["event_id"] === cinder.id && t["name"] === "Standard")!;
        const body = { values: { event_id: cinder.id, room_id: cinder["room_id"], buyer_name: "Kai Renner", email: "kai.contract@example.com", language: "en-US" }, tickets: [{ ticket_type_id: std.id }, { ticket_type_id: std.id }] };
        const total = Number((await aud.quote(body)).data["total"]);
        const made = await aud.buy({ ...body, expect: { total } }, key("ask"));
        await aud.choose("door");
        const [a, b] = (await aud.order()).tickets;
        // Nothing paid yet (pay at the door): nothing to ask back.
        expect(await refusal(() => aud.askRefund(a!.id))).not.toBeNull();
        const box = await staffPort(ADMIN);
        await box.recordPayment(made.data.id, total, "card");
        await box.move(made.data.id, "paid", { paid_method: "card" });
        expect([(await aud.askRefund(a!.id))["status"], (await aud.askRefund(b!.id))["status"]]).toEqual(["refund_asked", "refund_asked"]);
        await box.cancelTickets([a!.id], "request");
        expect((await box.declineRefund(b!.id))["status"]).toBe("valid");
        const now = (await box.list("tickets", { where: [{ column: "id", in: [a!.id, b!.id] }], sort: [{ column: "id" }] })).rows;
        expect(now.map((t) => [t["status"], t["cancel_cause"]])).toEqual([
          ["cancelled", "request"],
          ["valid", null],
        ]);
      }, 180_000);

      it("claims part of a waitlist offer through its own link: one kept, one back for the next in line", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const offer = (await box.list("orders", { where: [{ column: "number", eq: "WV-S8814" }] })).rows[0]!;
        touched.add(offer.id);
        const aud = await audience();
        await aud.openOrder(String(offer["link_token"]));
        expect((await aud.order()).tickets.length).toBe(2);
        expect((await aud.choose("door", 1))["status"]).toBe("door");
        const tickets = (await box.list("tickets", { where: [{ column: "order_id", eq: offer.id }], sort: [{ column: "id" }] })).rows;
        expect(tickets.map((t) => t["status"])).toEqual(["valid", "returned"]);
      }, 120_000);

      it("releases an overdue transfer at Tuesday 18:00", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        await moveClock(venueAt("2026-07-28T18:01"));
        await until(async () => ((await box.list("orders", { where: [{ column: "number", eq: "WV-S8793" }] })).rows[0]?.["status"] === "released" ? true : undefined), "WV-S8793 released", 180_000);
      }, 240_000);

      it("runs the door at 19:58 as a door person: let in, again, money first, wrong show, a late replay, undo, a sale — and nothing past the door's role", async (ctx) => {
        needsWrites(() => ctx.skip());
        const roles = ok(await staff.get<{ data?: { id: string; slug: string }[]; roles?: { id: string; slug: string }[] }>("/api/v1/roles"));
        const doorRole = (roles.data ?? roles.roles ?? []).find((r) => r.slug === "events-door")!;
        const invited = await staff.post("/api/v1/users", { email: DOOR_PERSON.email, name: "Sam", roleIds: [doorRole.id] });
        const token = JSON.stringify(invited.body).match(/\/reset\/([A-Za-z0-9_-]+)/)![1]!;
        ok(await new Caller(server.base, { origin: server.base }).post("/api/v1/auth/password/reset", { token, newPassword: DOOR_PERSON.password }));
        await moveClock(venueAt("2026-07-28T19:58"));
        const door = await staffPort(DOOR_PERSON);
        expect((await door.me()).roles).toEqual(["door"]);
        const neon = (await door.rows("events")).find((e) => e["name"] === "Neon Circuit")!;
        const day = (await door.rows("event_days")).find((d) => d["event_id"] === neon.id)!;
        const find = async (code: string) => {
          const hit = (await door.find(code, day.id))!;
          touched.add(hit.order.id);
          return hit;
        };
        const first = await door.checkIn((await find("NG7T-6G8C")).ticket.id, day.id, 1);
        expect(first["scanned_by"]).toBe("Sam");
        expect(await refusal(async () => door.checkIn((await find("ng7t6g8c")).ticket.id, day.id, 1))).toMatchObject({ status: 409, code: "UNIQUE_VIOLATION" });
        expect(await refusal(async () => door.checkIn((await find("H3TW-9CXR")).ticket.id, day.id, 1))).toMatchObject({ status: 409, code: "STATE_MOVE_REFUSED", params: { requires: "linked", column: "settled" } });
        await door.collect((await find("H3TW-9CXR")).ticket.id, "card", 1);
        await door.collect((await find("P4MA-7VKE")).ticket.id, "cash", 1);
        expect((await find("P4MA-7VKE")).order["status"]).toBe("paid");
        expect((await door.checkIn((await find("H3TW-9CXR")).ticket.id, day.id, 1))["status"]).toBe("in");
        expect(await refusal(async () => door.checkIn((await find("YDG2-C508")).ticket.id, day.id, 1))).toMatchObject({ status: 409, code: "STATE_MOVE_REFUSED", params: { requires: "right_show" } });
        const now = Date.parse((await door.config()).now!);
        const replay = await door.checkIn((await find("328V-F2CK")).ticket.id, day.id, 1, now - 10 * 60_000);
        expect(Math.abs(Date.parse(String(replay["scanned_at"])) - (now - 10 * 60_000))).toBeLessThan(2_000);
        expect(await refusal(async () => door.checkIn((await find("W9S9-QH7R")).ticket.id, day.id, 1, now - 7 * 3_600_000))).toMatchObject({ status: 422, code: "VALIDATION_FAILED" });
        await door.undo(first.id);
        expect((await find("NG7T-6G8C")).checkIn).toBeNull();
        const std = (await door.rows("ticket_types")).find((t) => t["event_id"] === neon.id && t["name"] === "Standard")!;
        const sale = await door.newOrder({ values: { event_id: neon.id, buyer_name: "Door sale", channel: "door", email: null }, tickets: [{ ticket_type_id: std.id }, { ticket_type_id: std.id }] }, key("door-sale"));
        // A door sale takes each ticket's money on the held order; the last one pays it.
        for (const t of sale.tickets) await door.collect(t.id, "card", 1);
        for (const t of sale.tickets) await door.checkIn(t.id, day.id, 1);
        expect((await door.list("orders", { where: [{ column: "id", eq: sale.data.id }] })).rows[0]!["status"]).toBe("paid");
        expect(await refusal(() => door.list("waitlist", { limit: 1 }))).toMatchObject({ status: 403, code: "TABLE_FORBIDDEN" });
        expect(await refusal(() => door.move(sale.data.id, "cancelled"))).toMatchObject({ status: 403, code: "COLUMN_FORBIDDEN" });
        expect(await refusal(() => door.recordPayment(sale.data.id, 1, "cash"))).toMatchObject({ status: 403, code: "TABLE_FORBIDDEN" });
      }, 240_000);

      it("sells the last Balcony seat once, lets one code in once from two phones, and takes a ticket's money once from two", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const door = await staffPort(DOOR_PERSON);
        const neon = (await box.rows("events")).find((e) => e["name"] === "Neon Circuit")!;
        const types = await box.rows("ticket_types");
        const balcony = types.find((t) => t["event_id"] === neon.id && String(t["name"]).startsWith("Balcony"))!;
        // The box office takes all but one Balcony seat, then two buyers ask for the last at once.
        for (let guard = 0; guard < 10; guard += 1) {
          const left = (await box.counts(neon.id)).find((p) => p.ticket_type_id === balcony.id)!.left;
          if (left <= 1) break;
          const n = Math.min(left - 1, Number(balcony["max_per_order"] ?? 4));
          const taken = await box.newOrder({ values: { event_id: neon.id, channel: "box_office" }, tickets: Array.from({ length: n }, () => ({ ticket_type_id: balcony.id })) }, key("balcony"));
          await box.move(taken.data.id, "door");
        }
        const [a, b] = [await audience(), await audience()];
        const line = (who: string) => ({ values: { event_id: neon.id, room_id: neon["room_id"], buyer_name: who, email: `${who.toLowerCase().replace(" ", ".")}@example.com`, language: "en-US" }, tickets: [{ ticket_type_id: balcony.id }] });
        const race = await Promise.allSettled([a.buy({ ...line("Lee Tan"), expect: { total: 34 } }, key("last-a")), b.buy({ ...line("Sam Idris"), expect: { total: 34 } }, key("last-b"))]);
        expect(race.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
        expect((race.find((r) => r.status === "rejected") as PromiseRejectedResult).reason).toMatchObject({ code: "PUBLIC_SOLD_OUT" });

        // One code, two phones at the same moment: in once.
        const day = (await box.rows("event_days")).find((d) => d["event_id"] === neon.id)!;
        const paid = (await box.list("tickets", { where: [{ column: "event_id", eq: neon.id }, { column: "order_status", eq: "paid" }, { column: "times_in", eq: 0 }, { column: "status", eq: "valid" }], limit: 1 })).rows[0]!;
        touched.add(paid["order_id"] as number);
        const twice = await Promise.allSettled([door.checkIn(paid.id, day.id, 1), box.checkIn(paid.id, day.id, 2)]);
        expect(twice.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
        expect((twice.find((r) => r.status === "rejected") as PromiseRejectedResult).reason).toMatchObject({ code: "UNIQUE_VIOLATION" });

        // One ticket's door money, two phones at once: taken once.
        const owed = (await box.list("tickets", { where: [{ column: "event_id", eq: neon.id }, { column: "order_status", eq: "door" }, { column: "collected", eq: 0 }, { column: "status", eq: "valid" }], limit: 1 })).rows[0]!;
        touched.add(owed["order_id"] as number);
        const money2 = await Promise.allSettled([door.collect(owed.id, "card", 1), box.collect(owed.id, "cash", 2)]);
        expect(money2.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
        expect((money2.find((r) => r.status === "rejected") as PromiseRejectedResult).reason).toMatchObject({ code: "CAPACITY_FULL" });
        const after = (await box.list("tickets", { where: [{ column: "id", eq: owed.id }] })).rows[0]!;
        expect(Number(after["collected"])).toBe(Number(after["due"]));
      }, 240_000);

      it("lets a buyer cancel a pay-at-the-door ticket only before the door takes it, and hands a waitlist show's place to the waitlist", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        // 19:58, Neon's doors at 20:00: A's own ticket, its money taken at the door, cannot be cancelled by its buyer now.
        const own = (await rows("tickets")).find((t) => t["order_id"] === pair.a.id && t["holder_name"] === "Rui Costa")!;
        await box.collect(own.id, "cash", null);
        const byLink = await audience();
        await byLink.openOrder(pair.a.token);
        await byLink.order();
        expect(await refusal(() => byLink.cancelTicket(own.id))).not.toBeNull();
        const after = (await rows("tickets")).find((t) => t.id === own.id)!;
        expect([after["status"], Number(after["collected"])]).toEqual(["valid", Number(after["due"])]);
        // Velvet Hour keeps a waitlist: a buyer's own cancel hands the place to it, never straight back on sale.
        const velvet = (await box.rows("events")).find((e) => e["name"] === "Velvet Hour")!;
        // A door order with a ticket its buyer still holds, untouched (the sample's first one gave both places back).
        const velvetTickets = await rows("tickets");
        const untouched = (t: Row) => t["status"] === "valid" && (t["holder_customer_id"] ?? null) === null && Number(t["collected"] ?? 0) === 0 && Number(t["times_in"] ?? 0) === 0;
        const velvetDoor = (await rows("orders")).find((o) => o["event_id"] === velvet.id && o["status"] === "door" && !touched.has(o.id) && velvetTickets.some((t) => t["order_id"] === o.id && untouched(t)))!;
        const ticket = velvetTickets.find((t) => t["order_id"] === velvetDoor.id && untouched(t))!;
        // The show's waitlist switch is on the ticket itself, copied when the ticket was made.
        expect([Boolean(ticket["waitlist_on"]), Date.parse(String(ticket["doors_at"]))]).toEqual([true, Date.parse(String(velvet["doors_at"]))]);
        touched.add(velvetDoor.id);
        const v = await audience();
        await v.openOrder(String(velvetDoor["link_token"]));
        await v.order();
        expect(await refusal(() => v.cancelTicket(ticket.id))).not.toBeNull();
        expect((await v.cancelTicket(ticket.id, true))["status"]).toBe("returned");
        const back = (await rows("tickets")).find((t) => t.id === ticket.id)!;
        expect([back["status"], back["cancel_cause"]]).toEqual(["returned", "buyer"]);
      }, 180_000);

      it("a day on: the door money nobody paid is marked, and the waitlist is offered in joining order", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        await moveClock(venueAt("2026-07-29T16:30"));
        await until(async () => ((await box.count("orders", [{ column: "status", eq: "not_collected" }])) > 0 ? true : undefined), "Neon's uncollected orders marked", 180_000);
        const velvet = (await box.rows("events")).find((e) => e["name"] === "Velvet Hour")!;
        const offers = await box.offerWaitlist(velvet.id);
        expect(offers.length).toBeGreaterThan(0);
        expect(offers.every((o) => o["status"] === "offered")).toBe(true);
        expect(offers[0]!["email"]).toBe("kai.renner@example.com");
      }, 240_000);

      it("a day on: an offer nobody accepted came back to its buyer, and its link opens nothing", async (ctx) => {
        needsWrites(() => ctx.skip());
        expect(lapsing).not.toBeNull();
        const box = await staffPort(ADMIN);
        const back = await until(async () => {
          const row = (await box.list("tickets", { where: [{ column: "id", eq: lapsing!.ticket }] })).rows[0];
          return row !== undefined && row["status"] === "valid" ? row : undefined;
        }, "the unanswered offer back with its buyer", 180_000);
        expect([back["pending_email"] ?? null, back["holder_customer_id"] ?? null]).toEqual([null, null]);
        expect(await refusal(async () => (await audience()).openTicket(lapsing!.link))).not.toBeNull();
      }, 240_000);

      it("postpones a show and cancels another, one write an order; a message to a show's buyers queues their emails", async (ctx) => {
        needsWrites(() => ctx.skip());
        const box = await staffPort(ADMIN);
        const events = await box.rows("events");
        const quiet = events.find((e) => e["name"] === "Quiet Engines")!;
        const low = events.find((e) => e["name"] === "Low Ceiling: new material night")!;
        const qday = (await box.rows("event_days")).find((d) => d["event_id"] === quiet.id)!;
        const moved = await box.update("events", quiet.id, { doors_at: "2026-10-03T23:30:00.000Z", starts_at: "2026-10-04T00:30:00.000Z", was_starts_at: quiet["starts_at"] });
        await box.update("event_days", qday.id, { doors_at: "2026-10-03T23:30:00.000Z" });
        expect(moved["was_starts_at"]).not.toBeNull();
        await box.cancelShow(low.id);
        const lows = (await box.list("orders", { where: [{ column: "event_id", eq: low.id }], limit: 500 })).rows;
        expect(lows.filter((o) => ["door", "paid", "awaiting_transfer", "overdue", "no_charge"].includes(String(o["status"])))).toEqual([]);
        expect(lows.some((o) => o["cancel_cause"] === "show")).toBe(true);
        const buyers = (await box.list("orders", { where: [{ column: "event_id", eq: quiet.id }, { column: "status", in: ["door", "paid", "awaiting_transfer", "overdue", "no_charge"] }], limit: 2 })).rows;
        const sent = await box.broadcast({ event_id: quiet.id, audience: "everyone", template: "other", subject: "A note", body: "See you there.", people: buyers.length, order_count: buyers.length }, buyers.map((o) => ({ order_id: o.id, to_address: o["email"] })), true);
        expect((await box.list("messages", { where: [{ column: "broadcast_id", eq: sent.id }] })).total).toBe(buyers.length);
      }, 240_000);

      // Runs on the sample's own shows and settings, at Wednesday 29 July 16:30 (the clock the steps above left):
      // before the sample is removed. Every order here is its own.
      describe("rules fixes", () => {
        /** A show of this block's own, published, in the Main Hall: doors `doors` (venue time), one Standard at $20 with the pay choices given. */
        const ownShow = async (slug: string, doors: string, pay: { pay_door: boolean; pay_transfer: boolean } = { pay_door: true, pay_transfer: true }) => {
          const box = await staffPort(ADMIN);
          const room = (await box.rows("rooms"))[0]!;
          const at = (h: number) => new Date(venueAt(doors) + h * 3_600_000).toISOString();
          const show = await box.create("events", { slug: `${slug}-${engine}`, name: `Rules ${slug}`, room_id: room.id, doors_at: at(0), starts_at: at(1), curfew_at: at(4), ends_at: at(4) });
          await box.create("event_days", { event_id: show.id, day: 1, doors_at: at(0), curfew_at: at(4) });
          const type = await box.create("ticket_types", { event_id: show.id, name: "Standard", price: 20, capacity: 50, ...pay });
          await box.update("events", show.id, { status: "published" });
          return { box, show, type };
        };
        const lines = (typeId: number, n = 1) => Array.from({ length: n }, () => ({ ticket_type_id: typeId }));
        const kinds = async (orderId: number) => (await (await staffPort(ADMIN)).list("messages", { where: [{ column: "order_id", eq: orderId }], limit: 50 })).rows.map((m) => String(m["kind"]));
        /** The kinds an order's emails are, once `kind` is among them. */
        const once = async (orderId: number, kind: string) => until(async () => ((await kinds(orderId)).includes(kind) ? kinds(orderId) : undefined), `the ${kind} email of order ${String(orderId)}`, 150_000);

        it("refuses an order for a cancelled show, from the box office and the public alike, and one for a show that is over", async (ctx) => {
          needsWrites(() => ctx.skip());
          const box = await staffPort(ADMIN);
          const events = await box.rows("events");
          const types = await box.rows("ticket_types");
          const dust = events.find((e) => e["name"] === "Dust Parade")!;
          const dustStd = types.find((t) => t["event_id"] === dust.id && t["name"] === "Standard")!;
          const staffTry = await refusal(() => box.newOrder({ values: { event_id: dust.id, buyer_name: "Late caller", channel: "box_office" }, tickets: lines(dustStd.id) }, key("dust-box")));
          expect(staffTry).toMatchObject({ status: 409, code: "STATE_MOVE_REFUSED", params: { requires: "linked", via: "event_id" } });
          const buyer = await audience();
          const body = { values: { event_id: dust.id, room_id: dust["room_id"], buyer_name: "Page left open", email: `open.${engine}@waveform.dev`, language: "en-US" }, tickets: lines(dustStd.id) };
          expect(await refusal(() => buyer.buy(body, key("dust-public")))).toMatchObject({ status: 400, code: "PUBLIC_WRITE_REFUSED" });
          // Neon Circuit's night ended last night.
          const neon = events.find((e) => e["name"] === "Neon Circuit")!;
          const neonStd = types.find((t) => t["event_id"] === neon.id && t["name"] === "Standard")!;
          expect(await refusal(() => box.newOrder({ values: { event_id: neon.id, buyer_name: "Too late", channel: "box_office" }, tickets: lines(neonStd.id) }, key("neon-over")))).toMatchObject({
            status: 409,
            code: "STATE_MOVE_REFUSED",
            params: { requires: "time", bound: "before" },
          });
        }, 240_000);

        it("keeps a door-only type from a transfer and a transfer-only one from the door", async (ctx) => {
          needsWrites(() => ctx.skip());
          const doorOnly = await ownShow("door-only", "2026-08-20T19:30", { pay_door: true, pay_transfer: false });
          const held = await doorOnly.box.newOrder({ values: { event_id: doorOnly.show.id, buyer_name: "Door only", email: `door.${engine}@waveform.dev`, channel: "box_office" }, tickets: lines(doorOnly.type.id) }, key("door-only"));
          expect(await refusal(() => doorOnly.box.move(held.data.id, "confirming"))).toMatchObject({ status: 409, code: "STATE_MOVE_REFUSED", params: { requires: "no_transfer" } });
          expect(await refusal(() => doorOnly.box.move(held.data.id, "awaiting_transfer"))).toMatchObject({ status: 409, code: "STATE_MOVE_REFUSED" });
          // The buyer's own page is refused the same.
          const buyer = await audience();
          await buyer.buy({ values: { event_id: doorOnly.show.id, room_id: doorOnly.show["room_id"], buyer_name: "Door only", email: `door2.${engine}@waveform.dev`, language: "en-US" }, tickets: lines(doorOnly.type.id) }, key("door-only-public"));
          expect(await refusal(() => buyer.choose("confirming"))).toMatchObject({ status: 400, code: "PUBLIC_WRITE_REFUSED" });
          expect((await buyer.choose("door"))["status"]).toBe("door");
          const transferOnly = await ownShow("transfer-only", "2026-08-21T19:30", { pay_door: false, pay_transfer: true });
          const other = await audience();
          await other.buy({ values: { event_id: transferOnly.show.id, room_id: transferOnly.show["room_id"], buyer_name: "Transfer only", email: `xfer.${engine}@waveform.dev`, language: "en-US" }, tickets: lines(transferOnly.type.id) }, key("transfer-only"));
          expect(await refusal(() => other.choose("door"))).toMatchObject({ status: 400, code: "PUBLIC_WRITE_REFUSED" });
          expect((await other.choose("confirming"))["status"]).toBe("confirming");
        }, 240_000);

        it("takes no transfer inside the cut-off: three days before the doors, from the buyer or the box office", async (ctx) => {
          needsWrites(() => ctx.skip());
          // Doors Friday 20:00: transfers closed on Tuesday at 20:00.
          const soon = await ownShow("soon", "2026-07-31T20:00");
          const phone = await soon.box.newOrder({ values: { event_id: soon.show.id, buyer_name: "Phone", email: `phone.${engine}@waveform.dev`, channel: "box_office" }, tickets: lines(soon.type.id) }, key("soon-box"));
          expect(await refusal(() => soon.box.move(phone.data.id, "awaiting_transfer"))).toMatchObject({ status: 409, code: "STATE_MOVE_REFUSED", params: { requires: "time", bound: "before" } });
          const buyer = await audience();
          await buyer.buy({ values: { event_id: soon.show.id, room_id: soon.show["room_id"], buyer_name: "Online", email: `soon.${engine}@waveform.dev`, language: "en-US" }, tickets: lines(soon.type.id) }, key("soon-public"));
          expect(await refusal(() => buyer.choose("confirming"))).toMatchObject({ status: 409, code: "PUBLIC_TOO_LATE" });
          expect((await buyer.choose("door"))["status"]).toBe("door");
        }, 240_000);

        it("sends a friend holding a ticket their own postponement email, to their own address, opening their ticket", async (ctx) => {
          needsWrites(() => ctx.skip());
          const later = await ownShow("moved", "2026-08-22T19:30");
          const buyer = await audience();
          await buyer.buy({ values: { event_id: later.show.id, room_id: later.show["room_id"], buyer_name: "Mo Ruiz", email: `mo.${engine}@waveform.dev`, language: "en-US" }, tickets: lines(later.type.id, 2) }, key("moved"));
          await buyer.choose("door");
          const second = (await buyer.order()).tickets[1]!;
          const friendEmail = `nia.${engine}@waveform.dev`;
          await buyer.sendTicket(second.id, friendEmail, "Nia Holm");
          const token = String((await later.box.list("tickets", { where: [{ column: "id", eq: second.id }] })).rows[0]!["link_token"]);
          await (await audience()).acceptTicket(token, "Nia Holm");
          const ticket = (await later.box.list("tickets", { where: [{ column: "id", eq: second.id }] })).rows[0]!;
          expect(ticket["holder_customer_id"]).not.toBeNull();
          const before = await sinkCount();
          const sent = await later.box.broadcast(
            { event_id: later.show.id, audience: "everyone", template: "moved", subject: "Moved", body: "A new date.", people: 1, order_count: 1 },
            [{ ticket_id: ticket.id, customer_id: ticket["holder_customer_id"] }],
            true,
          );
          const row = await until(
            async () => (await later.box.list("messages", { where: [{ column: "broadcast_id", eq: sent.id }] })).rows.find((m) => m["status"] !== "queued" && m["status"] !== "held"),
            "the friend's copy of the postponement",
            150_000,
          );
          expect([row["kind"], row["status"], row["error"] ?? null]).toEqual(["moved-holder", "sent", null]);
          const mail = (await mailTo(friendEmail, before, /has moved to/)) as unknown as { text: string };
          // The friend's own ticket link, never the buyer's order link.
          expect(mail.text).toContain(String(ticket["link_token"]));
        }, 240_000);

        it("sends the tickets once when an order is paid, by what the buyer has not had yet", async (ctx) => {
          needsWrites(() => ctx.skip());
          const show = await ownShow("paid", "2026-08-23T19:30");
          const phoneOrder = async (label: string) =>
            (await show.box.newOrder({ values: { event_id: show.show.id, buyer_name: label, email: `${label}.${engine}@waveform.dev`, channel: "box_office" }, tickets: lines(show.type.id) }, key(label))).data.id;
          // A phone order by transfer, paid by transfer: the payment's email, and no second one with the tickets.
          const byTransfer = await phoneOrder("phone-xfer");
          await show.box.move(byTransfer, "awaiting_transfer");
          await show.box.recordPayment(byTransfer, 20, "bank_transfer");
          await show.box.move(byTransfer, "paid", { paid_method: "bank_transfer" });
          expect((await once(byTransfer, "payment-received")).filter((k) => k === "tickets-paid" || k === "payment-received")).toEqual(["payment-received"]);
          // A phone order to pay at the door, paid later: its tickets went out when it chose the door, and nothing more goes.
          const atDoor = await phoneOrder("phone-door");
          await show.box.move(atDoor, "door");
          await once(atDoor, "tickets");
          await show.box.recordPayment(atDoor, 20, "cash");
          await show.box.move(atDoor, "paid", { paid_method: "cash" });
          const paidDoor = await show.box.list("orders", { where: [{ column: "id", eq: atDoor }] });
          expect([paidDoor.rows[0]!["status"], Number(paidDoor.rows[0]!["paid_email"])]).toEqual(["paid", 0]);
          expect((await kinds(atDoor)).filter((k) => k === "tickets-paid" || k === "payment-received")).toEqual([]);
          // An online transfer settled by card at the box office: the tickets, whose codes were held back until now.
          const buyer = await audience();
          const online = (await buyer.buy({ values: { event_id: show.show.id, room_id: show.show["room_id"], buyer_name: "Web", email: `web.${engine}@waveform.dev`, language: "en-US" }, tickets: lines(show.type.id) }, key("web"))).data.id;
          await buyer.choose("confirming");
          const confirm = String((await show.box.list("orders", { where: [{ column: "id", eq: online }] })).rows[0]!["confirm_token"]);
          await (await audience()).confirmTransfer(confirm);
          await show.box.recordPayment(online, 20, "card");
          await show.box.move(online, "paid", { paid_method: "card" });
          expect((await once(online, "tickets-paid")).filter((k) => k === "tickets-paid" || k === "payment-received")).toEqual(["tickets-paid"]);
        }, 240_000);

        it("emails each refund, with its own amount", async (ctx) => {
          needsWrites(() => ctx.skip());
          const show = await ownShow("refunds", "2026-08-24T19:30");
          const order = (await show.box.newOrder({ values: { event_id: show.show.id, buyer_name: "Two refunds", email: `refunds.${engine}@waveform.dev`, channel: "box_office" }, tickets: lines(show.type.id, 2) }, key("refunds"))).data.id;
          await show.box.recordPayment(order, 40, "card");
          await show.box.move(order, "paid", { paid_method: "card" });
          const first = await show.box.recordRefund(order, 5, "card", "goodwill");
          const second = await show.box.recordRefund(order, 7, "card", "goodwill");
          const rowsOf = async () => (await show.box.list("messages", { where: [{ column: "order_id", eq: order }, { column: "kind", eq: "refund-recorded" }], limit: 10 })).rows;
          const both = await until(async () => ((await rowsOf()).length >= 2 ? rowsOf() : undefined), "two refund emails", 150_000);
          expect(both.map((m) => m["refund_id"]).sort()).toEqual([first.id, second.id].sort());
        }, 240_000);

        it("finds no code past its last day, at the box office either", async (ctx) => {
          needsWrites(() => ctx.skip());
          const box = await staffPort(ADMIN);
          const studio = (await box.rows("events")).find((e) => e["name"] === "Home Studio Basics")!;
          const place = (await box.rows("ticket_types")).find((t) => t["event_id"] === studio.id)!;
          // STUDENT10 ran out on Tuesday at 23:59.
          expect(await refusal(() => box.newOrder({ values: { event_id: studio.id, buyer_name: "Student", channel: "box_office", code_text: "STUDENT10" }, tickets: lines(place.id) }, key("expired-code")))).toMatchObject({
            status: 422,
            code: "VALIDATION_FAILED",
          });
        }, 120_000);
      });

      describe("box fixes", () => {
        /** A show of this block's own, in the sample's Main Hall, on sale: nothing the other steps read. */
        const ownShow = async (box: AdminiumStaff, name: string, extra: Record<string, unknown> = {}, types: Record<string, unknown>[] = [{ name: "Standard", price: 20, capacity: 400 }]) => {
          const room = (await box.rows("rooms")).find((r) => r["name"] === "Main Hall")!;
          const at = (h: number) => new Date(venueAt("2026-09-20T19:00") + h * 3_600_000).toISOString();
          const made = await box.saveEvent(
            null,
            { name, slug: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${engine}`, kind: "gig", room_id: room.id, doors_at: at(0), starts_at: at(1), curfew_at: at(4), ends_at: at(4), ...extra },
            { event_days: [{ day: 1, doors_at: at(0), curfew_at: at(4) }], ticket_types: types.map((t, i) => ({ kind: "standard", max_per_order: 8, visibility: "public", position: i, ...t })), acts: [], questions: [] },
          );
          await box.update("events", made.id, { status: "published" }, "draft");
          const typeRows = (await box.list("ticket_types", { where: [{ column: "event_id", eq: made.id }], sort: [{ column: "position" }] })).rows;
          return { id: made.id, types: typeRows };
        };
        /** A box-office person of this block's own: their own requests-a-minute. */
        const BOX_PERSON = { email: `bo.fix.${engine}@waveform.test`, password: `box-${Math.random().toString(36).slice(2)}-${String(Date.now())}` };
        const boxPerson = async () => {
          const roles = ok(await staff.get<{ data?: { id: string; slug: string }[]; roles?: { id: string; slug: string }[] }>("/api/v1/roles"));
          const role = (roles.data ?? roles.roles ?? []).find((r) => r.slug === "events-box-office")!;
          const invited = await staff.post("/api/v1/users", { email: BOX_PERSON.email, name: "Priya", roleIds: [role.id] });
          const token = JSON.stringify(invited.body).match(/\/reset\/([A-Za-z0-9_-]+)/)![1]!;
          ok(await new Caller(server.base, { origin: server.base }).post("/api/v1/auth/password/reset", { token, newPassword: BOX_PERSON.password }));
          return staffPort(BOX_PERSON);
        };

        it("reads every yes/no as a yes/no: a code turned off stays off, a required question stays required, a voided payment counts for nothing, a waitlist show's cancel returns its tickets", async (ctx) => {
          needsWrites(() => ctx.skip());
          const box = await staffPort(ADMIN);
          const code = await box.create("codes", { code: `BOXFIX${engine.toUpperCase()}`, kind: "percent", value: 10 });
          expect(code["active"]).toBe(true);
          const off = await box.update("codes", code.id, { active: false });
          expect(off["active"]).toBe(false);
          expect((await box.list("codes", { where: [{ column: "id", eq: code.id }] })).rows[0]!["active"]).toBe(false);

          const show = await ownShow(box, `Yes No ${engine}`, { waitlist_on: true });
          await box.saveEvent(show.id, {}, { questions: [{ text: "Dietary needs?", kind: "text", per: "order", required: true, position: 0 }] });
          const q = (await box.list("questions", { where: [{ column: "event_id", eq: show.id }] })).rows[0]!;
          expect(q["required"]).toBe(true);
          expect((await box.list("events", { where: [{ column: "id", eq: show.id }] })).rows[0]!["waitlist_on"]).toBe(true);

          const order = await box.newOrder({ values: { event_id: show.id, buyer_name: "Yes No", email: "yes.no@example.com" }, tickets: [{ ticket_type_id: show.types[0]!.id }, { ticket_type_id: show.types[0]!.id }] }, key("yesno"));
          await box.move(order.data.id, "door", {}, "held");
          const pay = await box.recordPayment(order.data.id, 5, "cash", null, key("pay"));
          await box.update("payments", pay.id, { voided: true });
          const paid = (await box.list("payments", { where: [{ column: "id", eq: pay.id }] })).rows[0]!;
          expect(paid["voided"]).toBe(true);
          expect(Number((await box.list("orders", { where: [{ column: "id", eq: order.data.id }] })).rows[0]!["paid_in"])).toBe(0);
          await box.cancelTickets([order.tickets[0]!.id], "box_office");
          expect((await box.list("tickets", { where: [{ column: "id", eq: order.tickets[0]!.id }] })).rows[0]!["status"]).toBe("returned");
        }, 240_000);

        it("records money once per press, and never takes a let-go order's replay for a made one", async (ctx) => {
          needsWrites(() => ctx.skip());
          const box = await staffPort(ADMIN);
          const show = await ownShow(box, `Retry ${engine}`);
          const k = key("retry");
          const first = await box.newOrder({ values: { event_id: show.id, buyer_name: "Rae Try" }, tickets: [{ ticket_type_id: show.types[0]!.id }] }, k);
          // The step after the create failed: the order is let go.
          await box.move(first.data.id, "let_go", {}, "held");
          const again = await box.newOrder({ values: { event_id: show.id, buyer_name: "Rae Try" }, tickets: [{ ticket_type_id: show.types[0]!.id }] }, k);
          expect([again.replayed, again.data.id, again.data["status"]]).toEqual([true, first.data.id, "let_go"]);
          // A new press is a new key: a new order.
          const fresh = await box.newOrder({ values: { event_id: show.id, buyer_name: "Rae Try" }, tickets: [{ ticket_type_id: show.types[0]!.id }] }, key("retry"));
          expect(fresh.data.id).not.toBe(first.data.id);
          expect(await refusal(() => box.newOrder({ values: { event_id: show.id, buyer_name: "Rae Try" }, tickets: [{ ticket_type_id: show.types[0]!.id }], expect: { total: 1 } }, key("retry")))).toMatchObject({ code: "PRICE_CHANGED" });
          await box.move(fresh.data.id, "door", {}, "held");
          const pk = key("pay");
          const one = await box.recordPayment(fresh.data.id, 20, "cash", null, pk);
          const two = await box.recordPayment(fresh.data.id, 20, "cash", null, pk);
          expect(two.id).toBe(one.id);
          expect((await box.list("payments", { where: [{ column: "order_id", eq: fresh.data.id }] })).rows).toHaveLength(1);
        }, 240_000);

        it("claims a message before sending it: a second sender is refused, and a send picked up later reaches only those not reached", async (ctx) => {
          needsWrites(() => ctx.skip());
          const box = await staffPort(ADMIN);
          const show = await ownShow(box, `Message ${engine}`);
          const buyers: Row[] = [];
          for (let i = 0; i < 3; i += 1) {
            const o = await box.newOrder({ values: { event_id: show.id, buyer_name: `Buyer ${String(i)}`, email: `buyer${String(i)}.${engine}@example.com` }, tickets: [{ ticket_type_id: show.types[0]!.id }] }, key("msg"));
            buyers.push(await box.move(o.data.id, "door", {}, "held"));
          }
          const to = buyers.map((o) => ({ order_id: o.id, to_address: o["email"] }));
          const waiting = await box.broadcast({ event_id: show.id, audience: "everyone", template: "other", subject: "Doors at 19:00", body: "See you.", people: 3, order_count: 3 }, [], false);
          expect(waiting["status"]).toBe("waiting");
          const both = await Promise.allSettled([box.sendBroadcast(waiting.id, {}, to), box.sendBroadcast(waiting.id, {}, to)]);
          expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
          // Adminium answers the second claim that the message is going out already; the box office says someone else is sending it.
          const second = (both.find((r) => r.status === "rejected") as PromiseRejectedResult).reason as { code?: string; params?: Record<string, unknown> };
          // Which way the second loses is the runner's timing: it reads the row before the first claims it and its own
          // claim is refused while the row is sending; or it reads the row once claimed, takes the stopped-part-way
          // path and is refused at the end, the row sent; or it meets the first's emails mid-write and its read of
          // them stops (`TOO_MANY_ROWS`). Each way the message goes out once, to each person once (below).
          expect(["STATE_UNCHANGED", "TOO_MANY_ROWS"]).toContain(second.code);
          if (second.code === "STATE_UNCHANGED") {
            expect(second.params).toMatchObject({ column: "status" });
            expect(["sending", "sent"]).toContain(second.params?.["state"]);
            expect(sentByAnother(second)).toBe(true);
          }
          expect((await box.list("broadcasts", { where: [{ column: "id", eq: waiting.id }] })).rows[0]?.["status"]).toBe("sent");
          const reached = (await box.list("messages", { where: [{ column: "broadcast_id", eq: waiting.id }] })).rows.map((m) => String(m["to_address"]));
          expect(new Set(reached).size).toBe(reached.length);
          expect((await box.list("messages", { where: [{ column: "broadcast_id", eq: waiting.id }] })).total).toBe(3);
          // One that stopped part-way (claimed, one email written): finishing it writes the other two.
          const part = await box.broadcast({ event_id: show.id, audience: "everyone", template: "other", subject: "Set times", body: "Up.", people: 3, order_count: 3 }, [], false);
          await box.update("broadcasts", part.id, { status: "sending" }, "waiting");
          await box.mail("broadcast", [{ event_id: show.id, broadcast_id: part.id, ...to[0]! }]);
          expect((await box.sendBroadcast(part.id, {}, to))["status"]).toBe("sent");
          expect((await box.list("messages", { where: [{ column: "broadcast_id", eq: part.id }] })).total).toBe(3);
        }, 240_000);

        it("keeps a waitlist offer's order on the place, ends the offer by its order, and puts someone back at the end of the list", async (ctx) => {
          needsWrites(() => ctx.skip());
          const box = await staffPort(ADMIN);
          const show = await ownShow(box, `Waitlist ${engine}`, { waitlist_on: true }, [{ name: "Standard", price: 20, capacity: 2 }, { name: "Balcony", price: 30, capacity: 2 }]);
          const [std, bal] = show.types;
          const sold = await box.newOrder({ values: { event_id: show.id, buyer_name: "Full House", email: `full.${engine}@example.com` }, tickets: [{ ticket_type_id: std!.id }, { ticket_type_id: bal!.id }] }, key("wl"));
          await box.move(sold.data.id, "door", {}, "held");
          const people: Row[] = [];
          for (const who of ["kai", "ana"]) {
            const c = await box.create("customers", { email: `${who}.${engine}@example.com`, name: who });
            people.push(await box.create("waitlist", { event_id: show.id, customer_id: c.id, email: `${who}.${engine}@example.com`, qty: 2 }));
          }
          // A Standard and a Balcony come back: both are offered, each as its own type.
          await box.cancelTickets(sold.tickets.map((t) => t.id), "box_office");
          const offers = await box.offerWaitlist(show.id);
          expect(offers).toHaveLength(1);
          const offered = (await box.list("tickets", { where: [{ column: "order_id", eq: offers[0]!.id }] })).rows.map((t) => t["ticket_type_id"]).sort();
          expect(offered).toEqual([std!.id, bal!.id].sort());
          const place = (await box.list("waitlist", { where: [{ column: "id", eq: people[0]!.id }] })).rows[0]!;
          expect([place["status"], place["order_id"]]).toEqual(["offered", offers[0]!.id]);
          // Removed while offered: the offer's order runs out, and the place is missed.
          await box.move(offers[0]!.id, "expired", {}, "offered");
          const missed = await until(async () => {
            const row = (await box.list("waitlist", { where: [{ column: "id", eq: people[0]!.id }] })).rows[0]!;
            return row["status"] === "missed" ? row : undefined;
          }, "the place missed", 60_000);
          // Put back: waiting again, joined now (at the end of the list).
          const back = await box.update("waitlist", missed.id, { status: "waiting", qty: 1, order_id: null }, "missed");
          expect(back["status"]).toBe("waiting");
          // Stamped again on the move back (MySQL keeps whole seconds, so it can share the last join's second).
          expect(Date.parse(String(back["joined_at"]))).toBeGreaterThanOrEqual(Date.parse(String(people[1]!["joined_at"])));
        }, 240_000);

        it("moves a show and its days in one write, and a save sends only what changed, keeping a colleague's new type", async (ctx) => {
          needsWrites(() => ctx.skip());
          const box = await staffPort(ADMIN);
          const show = await ownShow(box, `Moved ${engine}`);
          const day = (await box.list("event_days", { where: [{ column: "event_id", eq: show.id }] })).rows[0]!;
          const later = (iso: unknown) => new Date(Date.parse(String(iso)) + 7 * 86_400_000).toISOString();
          const ev = (await box.list("events", { where: [{ column: "id", eq: show.id }] })).rows[0]!;
          await box.saveEvent(show.id, { doors_at: later(ev["doors_at"]), starts_at: later(ev["starts_at"]), curfew_at: later(ev["curfew_at"]), ends_at: later(ev["curfew_at"]), was_starts_at: ev["starts_at"] }, { event_days: [{ id: day.id, doors_at: later(day["doors_at"]), curfew_at: later(day["curfew_at"]) }] });
          const moved = (await box.list("event_days", { where: [{ column: "event_id", eq: show.id }] })).rows;
          expect(moved.map((d) => [d.id, Date.parse(String(d["doors_at"]))])).toEqual([[day.id, Date.parse(later(day["doors_at"]))]]);
          // A colleague adds a type; this save changes only the show's words and sends the list as it is now.
          await box.saveEvent(show.id, {}, { ticket_types: [...show.types.map((t) => ({ id: t.id })), { name: "Late", kind: "standard", price: 15, capacity: 20, max_per_order: 8, visibility: "public", position: 1 }] });
          const now = (await box.list("ticket_types", { where: [{ column: "event_id", eq: show.id }] })).rows;
          await box.saveEvent(show.id, { about: "New words." }, { ticket_types: now.map((t) => ({ id: t.id })) });
          const after = (await box.list("ticket_types", { where: [{ column: "event_id", eq: show.id }] })).rows.map((t) => t["name"]).sort();
          expect(after).toEqual(["Late", "Standard"]);
          const still = (await box.list("events", { where: [{ column: "id", eq: show.id }] })).rows[0]!;
          expect([still["about"], Date.parse(String(still["doors_at"]))]).toEqual(["New words.", Date.parse(later(ev["doors_at"]))]);
        }, 240_000);

        it("cancels a show with more orders than a minute's requests at the pace Adminium allows, and a cancel stopped part-way is finished: every order, every email once", async (ctx) => {
          needsWrites(() => ctx.skip());
          const admin = await staffPort(ADMIN);
          const show = await ownShow(admin, `Big Cancel ${engine}`);
          const N = 160;
          for (let i = 0; i < N; i += 1) {
            const o = await admin.newOrder({ values: { event_id: show.id, buyer_name: `Guest ${String(i)}`, email: `guest${String(i)}.${engine}@example.com` }, tickets: [{ ticket_type_id: show.types[0]!.id }] }, key("big"));
            await admin.move(o.data.id, "door", {}, "held");
          }
          // Another person's own requests-a-minute: the cancel alone is more than one minute's (an order and an email each).
          const box = await boxPerson();
          const words = { subject: "Big Cancel is off", body: "Sorry — the show is cancelled." };
          await expect(cancelRun(box, show.id, words, { stopAfter: 60 })).rejects.toThrow("stopped");
          const midway = await cancelLeft(box, show.id);
          expect(midway.orders.length).toBeGreaterThan(0);
          expect(midway.message?.["status"]).toBe("waiting");
          // Over a minute's requests for one person: the rate limit is waited out, never met with a stop.
          const done = await cancelRun(box, show.id, { subject: "other words", body: "never sent" });
          expect(done.orders).toBe(N);
          const left = await cancelLeft(box, show.id);
          expect([left.orders.length, left.emails.length, left.message?.["status"]]).toEqual([0, 0, "sent"]);
          const orders = new Set((await box.list("orders", { where: [{ column: "event_id", eq: show.id }], limit: 1000 })).rows.map((o) => o.id));
          const mails = (await box.list("messages", { where: [{ column: "kind", in: ["cancelled-paid", "cancelled-unpaid"] }], limit: 20_000 })).rows.filter((m) => orders.has(m["order_id"] as number));
          // Each order's email once, none still held, with the first words typed.
          expect(new Set(mails.map((m) => m["order_id"])).size).toBe(mails.length);
          expect(mails.length).toBe(N);
          expect(mails.filter((m) => m["status"] === "held")).toEqual([]);
          expect(mails.every((m) => m["subject_override"] === words.subject)).toBe(true);
        }, 900_000);
      });

      // "Send it again" on a transfer's confirm email, asked through the order's own link, and a signed-in buyer's
      // account name judged where the order fills it in. On a show and orders of this block's own.
      describe("send it again", () => {
        /** A show of this block's own, published, weeks off (a transfer is open): one Standard at $20. */
        const againShow = async (slug: string) => {
          const box = await staffPort(ADMIN);
          const room = (await box.rows("rooms"))[0]!;
          const at = (h: number) => new Date(venueAt("2026-09-24T19:30") + h * 3_600_000).toISOString();
          const show = await box.create("events", { slug: `${slug}-${engine}`, name: `Again ${slug}`, room_id: room.id, doors_at: at(0), starts_at: at(1), curfew_at: at(4), ends_at: at(4) });
          await box.create("event_days", { event_id: show.id, day: 1, doors_at: at(0), curfew_at: at(4) });
          const type = await box.create("ticket_types", { event_id: show.id, name: "Standard", price: 20, capacity: 50, pay_door: true, pay_transfer: true });
          await box.update("events", show.id, { status: "published" });
          return { box, show, type };
        };

        it("makes the confirm link again from the order's own link: the old code dead, a new email; once a minute, five a day; only while the order waits", async (ctx) => {
          needsWrites(() => ctx.skip());
          const { box, show, type } = await againShow("send-again");
          const email = `ana.again.${engine}@waveform.dev`;
          const buyer = await audience();
          const body = { values: { event_id: show.id, room_id: show["room_id"], buyer_name: "Ana Ruiz", email, language: "en-US" }, tickets: [{ ticket_type_id: type.id }] };
          const total = Number((await buyer.quote(body)).data["total"]);
          const made = await buyer.buy({ ...body, expect: { total } }, key("again"));
          await buyer.nameTicket(made.tickets[0]!.id, "Ana Ruiz");
          expect((await buyer.choose("confirming"))["status"]).toBe("confirming");
          const tokenNow = async () => String((await box.list("orders", { where: [{ column: "id", eq: made.data.id }] })).rows[0]!["confirm_token"]);
          const confirmMails = async () => (await box.list("messages", { where: [{ column: "order_id", eq: made.data.id }, { column: "kind", eq: "transfer-confirm" }], limit: 50 })).rows;
          await until(async () => ((await confirmMails()).length === 1 ? true : undefined), "the first confirm email", 60_000);
          const first = await tokenNow();

          // 202: a new confirm code, the old one opens nothing at once; the new one only in the email, to the order's address.
          await buyer.confirmAgain();
          const second = await tokenNow();
          expect(second).not.toBe(first);
          expect(await refusal(async () => (await audience()).openConfirm(first))).toMatchObject({ code: "PUBLIC_REF_NOT_FOUND" });
          expect((await confirmMails()).length).toBe(2);
          const mail = await until(
            async () => ((await (await fetch(`${server.sink}/messages`)).json()) as { to: string[]; text: string }[]).find((m) => m.to.includes(email) && m.text.includes(second)),
            "the confirm email sent again, with the new link",
            150_000,
          );
          expect(mail.text).not.toContain(first);
          // A second press within the minute: answered the same, nothing new made or sent.
          await buyer.confirmAgain();
          expect([await tokenNow(), (await confirmMails()).length]).toEqual([second, 2]);

          // Five a day for one order: the server's clock a minute on between asks; the sixth is refused, nothing sent.
          let clock = Date.parse((await box.config()).now!);
          for (let i = 0; i < 4; i += 1) {
            clock += 61_000;
            await server.moveClock(clock);
            await buyer.confirmAgain();
          }
          expect((await confirmMails()).length).toBe(6);
          const fifth = await tokenNow();
          clock += 61_000;
          await server.moveClock(clock);
          expect(await refusal(() => buyer.confirmAgain())).toMatchObject({ status: 409, code: "PUBLIC_LIMIT_REACHED" });
          expect([await tokenNow(), (await confirmMails()).length]).toEqual([fifth, 6]);

          // The newest link confirms the order; then it no longer waits, and a send-again is refused.
          expect((await (await audience()).confirmTransfer(fifth))["status"]).toBe("awaiting_transfer");
          expect(await refusal(() => buyer.confirmAgain())).toMatchObject({ status: 409, code: "PUBLIC_WRITE_REFUSED" });
          // An order confirmed to pay at the door is refused the same.
          const other = await audience();
          const doorBody = { ...body, values: { ...body.values, email: `jo.again.${engine}@waveform.dev`, buyer_name: "Jo Petrak" } };
          await other.buy({ ...doorBody, expect: { total } }, key("again-door"));
          await other.choose("door");
          expect(await refusal(() => other.confirmAgain())).toMatchObject({ status: 409, code: "PUBLIC_WRITE_REFUSED" });
        }, 300_000);

        it("judges a signed-in buyer's account name where the order fills it in, and on the account's own change", async (ctx) => {
          needsWrites(() => ctx.skip());
          const { box, show, type } = await againShow("plain-name");
          const email = `mia.plain.${engine}@waveform.dev`;
          // On file from an order of hers, under her own name.
          const guest = await audience();
          const first = { values: { event_id: show.id, room_id: show["room_id"], buyer_name: "Mia Okada", email, language: "en-US" }, tickets: [{ ticket_type_id: type.id }] };
          await guest.buy({ ...first, expect: { total: Number((await guest.quote(first)).data["total"]) } }, key("plain-first"));
          await guest.choose("door");
          const sent = new Map<string, string>();
          const buyer = await signInAs(email, sent);
          const account = (await box.list("customers", { where: [{ column: "email", eq: email }] })).rows[0]!;
          await box.update("customers", account.id, { name: "Mia okada.com" });
          const body = { values: { event_id: show.id, room_id: show["room_id"], buyer_name: "", email, language: "en-US" }, tickets: [{ ticket_type_id: type.id }] };
          const typed = { ...body, values: { ...body.values, buyer_name: "Mia Okada" } };
          const total = Number((await buyer.quote(typed)).data["total"]);
          // The name the order would take from the account: refused on the order's own name, which the checkout shows.
          expect(await refusal(() => buyer.buy({ ...body, expect: { total } }, key("plain-account")))).toMatchObject({ status: 400, code: "PUBLIC_WRITE_REFUSED", params: { column: "buyer_name" } });
          // A name typed instead goes on the order.
          const made = await buyer.buy({ ...typed, expect: { total } }, key("plain-typed"));
          expect((await box.list("orders", { where: [{ column: "id", eq: made.data.id }] })).rows[0]!["buyer_name"]).toBe("Mia Okada");
          // The account's own change of its name is judged the same.
          const k = await keys();
          const session = sent.get(k.customer)!;
          const refs = publicRefs(real);
          const changed = await publicCall("customer", session, `/api/v1/public/records/${refs.account}/${String(account.id)}`, { method: "PATCH", body: { values: { name: "Mia at okada.com" } } });
          expect([changed.status, (changed.body as { error?: { code?: string; params?: { column?: string } } }).error?.code, (changed.body as { error?: { params?: { column?: string } } }).error?.params?.column]).toEqual([400, "PUBLIC_WRITE_REFUSED", "name"]);
        }, 300_000);
      });

      describe("payments online", () => {
        /** A person of this block's own, in one of the app's roles: their own requests-a-minute. */
        const SELLER = { email: `bo.pay.${engine}@waveform.test`, password: `box-${Math.random().toString(36).slice(2)}-${String(Date.now())}` };
        const MANAGER = { email: `mgr.pay.${engine}@waveform.test`, password: `mgr-${Math.random().toString(36).slice(2)}-${String(Date.now())}` };
        const person = async (who: { email: string; password: string }, slug: string) => {
          const roles = ok(await staff.get<{ data?: { id: string; slug: string }[]; roles?: { id: string; slug: string }[] }>("/api/v1/roles"));
          const role = (roles.data ?? roles.roles ?? []).find((r) => r.slug === `events-${slug}`)!;
          expect(role, `the ${slug} role`).toBeDefined();
          const invited = await staff.post("/api/v1/users", { email: who.email, name: slug === "box-office" ? "Theo" : "Priya", roleIds: [role.id] });
          const token = JSON.stringify(invited.body).match(/\/reset\/([A-Za-z0-9_-]+)/)![1]!;
          ok(await new Caller(server.base, { origin: server.base }).post("/api/v1/auth/password/reset", { token, newPassword: who.password }));
          return staffPort(who);
        };

        it("arrives switched off: no Pay now, no pay link, and an order paying online keeps its hold and its places", async (ctx) => {
          needsWrites(() => ctx.skip());
          // The app's payable is made, and waits for someone who manages payments to switch it on.
          const apps = ok(await staff.get<{ data: { apps: { appKey: string; enabled: boolean; tables: { valid: boolean }[] }[] } }>("/api/v1/payments/apps")).data.apps;
          expect(apps.filter((a) => a.appKey === "events").map((a) => [a.enabled, a.tables.map((t) => t.valid)])).toEqual([[false, [true]]]);
          const aud = await audience();
          expect(await aud.payments()).toEqual({ online: false, test: false });
          const venue = await aud.venue();
          const cinder = venue.events.find((e) => e["name"] === "Cinder")!;
          const std = venue.types.find((t) => t["event_id"] === cinder.id && t["name"] === "Standard")!;
          const body = { values: { event_id: cinder.id, room_id: cinder["room_id"], buyer_name: "Lee Tan", email: `lee.pay.${engine}@waveform.dev`, language: "en-US" }, tickets: [{ ticket_type_id: std.id }, { ticket_type_id: std.id }] };
          const total = Number((await aud.quote(body)).data["total"]);
          const made = await aud.buy({ ...body, expect: { total } }, key("pay"));
          const before = await aud.order();
          // Paying online: the order waits as paying, with the hold it had; how it was paid is written only when it is.
          const paying = await aud.choose("paying");
          expect([paying["status"], paying["held_until"], paying["paid_method"]]).toEqual(["paying", before.order["held_until"], null]);
          const box = await staffPort(ADMIN);
          const read = (await box.list("orders", { where: [{ column: "id", eq: made.data.id }] })).rows[0]!;
          expect([read["status"], Number(read["total"]), Number(read["balance"])]).toEqual(["paying", total, total]);
          // Its places count by its state while it pays: the show's pool holds them as taken, not as a hold the clock ends.
          const pool = (await box.counts(cinder.id)).find((p) => p.ticket_type_id === std.id)!;
          expect(pool.taken).toBeGreaterThanOrEqual(2);
          // Nobody switched the app on: no pay link, for the buyer or the box office.
          const refused = await refusal(() => aud.payLink());
          expect([refused?.status, refused?.code, refused?.params["reason"]]).toEqual([409, "PUBLIC_PAY_REFUSED", "off"]);
          // Where its payment stands, as the buyer back from the pay page asks it: none was started.
          expect(await aud.payState()).toEqual({ state: "none", test: false });
          // Another way to pay, while the hold runs: at the door.
          expect((await aud.choose("door"))["status"]).toBe("door");
        }, 180_000);

        it("sends money back online only for a role that may: the box office is refused before anything is written", async (ctx) => {
          needsWrites(() => ctx.skip());
          const seller = await person(SELLER, "box-office");
          const manager = await person(MANAGER, "box-office-manager");
          expect((await seller.payments())?.refund).toBe(false);
          expect((await manager.payments())?.refund).toBe(true);
          // A paid order of the sample, its payment taken by hand.
          const paid = (await manager.list("orders", { where: [{ column: "status", eq: "paid" }, { column: "paid_method", eq: "card" }], limit: 1 })).rows[0]!;
          const payment = (await manager.list("payments", { where: [{ column: "order_id", eq: paid.id }], limit: 1 })).rows[0]!;
          touched.add(paid.id);
          const before = (await manager.list("refunds", { where: [{ column: "order_id", eq: paid.id }] })).rows.length;
          const no = await refusal(() => seller.refundOnline(paid.id, payment.id, 1, "goodwill", null, key("r-seller")));
          expect([no?.status, no?.code]).toEqual([403, "PAYMENT_REFUND_NOT_ALLOWED"]);
          expect((await manager.list("refunds", { where: [{ column: "order_id", eq: paid.id }] })).rows.length).toBe(before);
          // The manager's row is written; the payment was not taken online, so nothing is sent and the row says so,
          // and the order counts nothing back.
          const row = await manager.refundOnline(paid.id, payment.id, 1, "goodwill", null, key("r-manager"));
          const stamped = await until(async () => (await manager.list("refunds", { where: [{ column: "id", eq: row.id }] })).rows.find((r) => r["refund_state"] === "not-sent"), "the refund stamped not sent", 120_000);
          expect([stamped["method"], Number(stamped["counted"])]).toEqual(["online", 0]);
          const after = (await manager.list("orders", { where: [{ column: "id", eq: paid.id }] })).rows[0]!;
          expect([Number(after["refunded"]), Number(after["total"])]).toEqual([Number(paid["refunded"] ?? 0), Number(paid["total"])]);
        }, 240_000);

        /**
         * The emails of these kinds the outbox holds for a row, once it is done with each (sent, or skipped for an
         * address it does not write to — never failed): one entry per email made. Reminders due later stay queued
         * and are not asked about.
         */
        const mails = async (where: { column: string; eq: unknown }, kinds: readonly string[]) => {
          const box = await staffPort(ADMIN);
          return until(async () => {
            const list = (await box.list("messages", { where: [where] })).rows.filter((m) => kinds.includes(String(m["kind"])));
            return list.every((m) => m["status"] !== "queued") ? list.map((m) => `${String(m["kind"])} ${m["status"] === "failed" ? "failed" : "made"}`).sort() : undefined;
          }, `the emails of ${where.column} ${String(where.eq)}`, 150_000);
        };
        const PAID_MAILS = ["tickets", "tickets-paid", "tickets-online", "payment-received"];
        const REFUND_MAILS = ["refund-recorded", "refund-sent"];

        it("sends the tickets paid online once: the move to paid queues one, and a later change to the order none", async (ctx) => {
          needsWrites(() => ctx.skip());
          const aud = await audience();
          const venue = await aud.venue();
          const cinder = venue.events.find((e) => e["name"] === "Cinder")!;
          const std = venue.types.find((t) => t["event_id"] === cinder.id && t["name"] === "Standard")!;
          const email = `paid.once.${engine}@waveform.dev`;
          const body = { values: { event_id: cinder.id, room_id: cinder["room_id"], buyer_name: "Ana Ruiz", email, language: "en-US" }, tickets: [{ ticket_type_id: std.id }] };
          const total = Number((await aud.quote(body)).data["total"]);
          const made = await aud.buy({ ...body, expect: { total } }, key("paid-once"));
          const held = await aud.order();
          await aud.nameTicket(held.tickets[0]!.id, "Ana Ruiz");
          expect((await aud.choose("paying"))["status"]).toBe("paying");
          // The money as the pay page lands it, written here by the box office's hand (no payment service runs in
          // the contract): one payment taken online, then the order's move to paid, as Adminium makes it.
          const box = await staffPort(ADMIN);
          await box.create("payments", { order_id: made.data.id, amount: total.toFixed(2), method: "online" });
          const paid = await box.move(made.data.id, "paid", { paid_method: "online" }, "paying");
          expect([paid["status"], Number(paid["paid_email"])]).toEqual(["paid", 3]);
          // A later change to the paid order (a note) queues nothing more.
          await box.update("orders", made.data.id, { note: "Seen at the box office" });
          expect(await mails({ column: "order_id", eq: made.data.id }, PAID_MAILS)).toEqual(["tickets-online made"]);
        }, 240_000);

        it("tells a refund the box office records once, and none sent back online until Adminium has it done", async (ctx) => {
          needsWrites(() => ctx.skip());
          const manager = await staffPort(MANAGER);
          // A sample order paid by bank transfer, its payment recorded by the box office.
          const payment = (await manager.list("payments", { where: [{ column: "method", eq: "bank_transfer" }, { column: "voided", eq: false }], limit: 1 })).rows[0]!;
          const paid = (await manager.list("orders", { where: [{ column: "id", eq: payment["order_id"] }] })).rows[0]!;
          touched.add(paid.id);
          // Recorded by hand: "Refund recorded", once, at the moment it is made.
          const byHand = await manager.recordRefund(paid.id, 1, "bank_transfer", "goodwill", key("r-hand"));
          expect(await mails({ column: "refund_id", eq: byHand.id }, REFUND_MAILS)).toEqual(["refund-recorded made"]);
          // Sent back online: nothing when it is made, and none while it is not sent (the payment was not taken online).
          const online = await manager.refundOnline(paid.id, payment.id, 1, "goodwill", null, key("r-online"));
          await until(async () => (await manager.list("refunds", { where: [{ column: "id", eq: online.id }] })).rows.find((r) => r["refund_state"] === "not-sent"), "the refund stamped not sent", 120_000);
          expect(await mails({ column: "refund_id", eq: online.id }, REFUND_MAILS)).toEqual([]);
          // Where it stands is Adminium's alone to write: nobody else can mark it done (and so send "Refund sent").
          const forged = await refusal(() => staffPort(ADMIN).then((box) => box.update("refunds", online.id, { refund_state: "done" })));
          expect(forged?.status).toBe(403);
          expect(await mails({ column: "refund_id", eq: online.id }, REFUND_MAILS)).toEqual([]);
        }, 240_000);
      });

      it("removes the sample", async (ctx) => {
        needsWrites(() => ctx.skip());
        const plan = ok(await staff.post<{ tables: { count: number }[]; kept: { ref: string; label: string }[] }>("/api/v1/apps/events/sample-data/remove-plan"));
        expect(plan.tables.reduce((a, t) => a + t.count, 0)).toBeGreaterThan(0);
        // The sample's orders a later row uses (a check-in, money, a claim) stay: the plan names them.
        const used = new Set(plan.kept.filter((k) => k.ref === "orders").map((k) => `WV-S${k.label.replace(/^order:/, "")}`));
        ok(await staff.post("/api/v1/apps/events/sample-data/remove", { keepChanged: false }));
        expect(ok(await staff.get<{ loaded: boolean }>("/api/v1/apps/events/sample-data")).loaded).toBe(false);
        // Only the sample's orders the evening wrote rows under stay (their rows are not the sample's to take).
        const left = (await rows("orders")).filter((o) => String(o["number"]).startsWith("WV-S"));
        expect(left.filter((o) => !used.has(String(o["number"]))).map((o) => o["number"])).toEqual([]);
        // The evening's own writes are among them.
        expect(left.filter((o) => touched.has(o.id)).length).toBeGreaterThan(0);
      }, 120_000);

      describe("door fixes", () => {
        /** A show of the door's own, doors in half an hour (check-in open now), its own room and types: nothing of the sample's. */
        const night = async () => {
          const box = await staffPort(ADMIN);
          const now = Date.parse((await box.config()).now!);
          const iso = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
          const room = await box.create("rooms", { name: `Door fixes ${engine}`, capacity: 200 });
          const made = await box.saveEvent(
            null,
            { slug: key("door-fixes").toLowerCase(), name: "Door fixes", room_id: room.id, doors_at: iso(30), starts_at: iso(60), curfew_at: iso(240), ends_at: iso(240), status: "draft" },
            {
              event_days: [{ day: 1, doors_at: iso(30), curfew_at: iso(240) }],
              ticket_types: [
                { name: "Walk-up", price: "20.00", capacity: 40 },
                { name: "Guest", price: "0.00", capacity: 10 },
              ],
              acts: [],
              questions: [],
            },
          );
          await box.update("events", made.id, { status: "published" });
          const types = (await box.rows("ticket_types")).filter((t) => t["event_id"] === made.id);
          const day = (await box.rows("event_days")).find((d) => d["event_id"] === made.id)!;
          return { box, door: await staffPort(DOOR_PERSON), show: made, day, walkUp: types.find((t) => t["name"] === "Walk-up")!, guest: types.find((t) => t["name"] === "Guest")! };
        };
        const orderOf = async (port: AdminiumStaff, id: number) => (await port.list("orders", { where: [{ column: "id", eq: id }] })).rows[0]!;

        it("sells at the door with Pay at the door switched off: the money on the held order, then paid, then in", async (ctx) => {
          needsWrites(() => ctx.skip());
          const { box, door, show, day, walkUp } = await night();
          // The sample's settings row went with the sample: a venue without one gets its own.
          const settings = (await box.rows("settings"))[0] ?? (await box.create("settings", { venue_name: "Door fixes", address: "1 Door Street", contact_email: "door@example.com", door_on: true }));
          await box.update("settings", settings.id, { door_on: false });
          try {
            const sale = await door.newOrder({ values: { event_id: show.id, buyer_name: "Door sale", channel: "door", email: null }, tickets: [{ ticket_type_id: walkUp.id }, { ticket_type_id: walkUp.id }] }, key("door-off"));
            expect(sale.data["status"]).toBe("held");
            // The door's role never needs "pay at the door" (and may not move an order there).
            expect(await refusal(() => door.move(sale.data.id, "door"))).toMatchObject({ status: 403 });
            for (const t of sale.tickets) await door.collect(t.id, "cash", null);
            const paid = await orderOf(door, sale.data.id);
            expect([paid["status"], paid["paid_method"], money(paid["balance"]), money(paid["collected"])]).toEqual(["paid", "cash", "0.00", "40.00"]);
            for (const t of sale.tickets) expect((await door.checkIn(t.id, day.id, null))["status"]).toBe("in");
          } finally {
            await box.update("settings", settings.id, { door_on: true });
          }
        }, 240_000);

        it("issues a ticket with nothing to pay at the door as paid (the door's role has no 'no charge')", async (ctx) => {
          needsWrites(() => ctx.skip());
          const { door, show, guest } = await night();
          const sale = await door.newOrder({ values: { event_id: show.id, buyer_name: "Door sale", channel: "door", email: null }, tickets: [{ ticket_type_id: guest.id }] }, key("door-free"));
          expect(money(sale.data["total"])).toBe("0.00");
          expect((await door.move(sale.data.id, "paid"))["status"]).toBe("paid");
          expect(await refusal(() => door.move(sale.data.id, "no_charge"))).toMatchObject({ status: 403 });
        }, 240_000);

        it("takes no door money on an order let go, and keeps the door's role from voiding money or renaming a buyer", async (ctx) => {
          needsWrites(() => ctx.skip());
          const { box, door, show, walkUp } = await night();
          const gone = await box.newOrder({ values: { event_id: show.id, channel: "box_office" }, tickets: [{ ticket_type_id: walkUp.id }] }, key("let-go"));
          await box.move(gone.data.id, "let_go");
          expect(await refusal(() => door.collect(gone.tickets[0]!.id, "card", null))).toMatchObject({ status: 409, code: "STATE_MOVE_REFUSED", params: { requires: "linked" } });
          const sale = await door.newOrder({ values: { event_id: show.id, buyer_name: "Door sale", channel: "door", email: null }, tickets: [{ ticket_type_id: walkUp.id }] }, key("door-void"));
          const taken = await door.collect(sale.tickets[0]!.id, "card", null);
          expect(await refusal(() => door.update("door_collections", taken.id, { state: "voided" }))).toMatchObject({ status: 403, code: "TABLE_FORBIDDEN" });
          expect(await refusal(() => door.update("orders", sale.data.id, { buyer_name: "Someone else" }))).toMatchObject({ status: 403, code: "COLUMN_FORBIDDEN" });
          // The box office still can.
          expect((await box.update("door_collections", taken.id, { state: "voided" }))["state"]).toBe("voided");
        }, 240_000);
      });
    });
  });
});
