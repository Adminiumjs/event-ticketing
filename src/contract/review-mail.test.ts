/**
 * THE REVIEW E-MAIL, ON A BUILT ADMINIUM (SQLite, Postgres, MySQL).
 *
 * A venue on this build with Forms & surveys ticked at the install, Waveform's sample added at 16:30 on Tuesday 28
 * July. Orders bought through the audience's own door for tonight's Neon Circuit (paid at the door), others made by
 * the box office; at 19:58 the door takes the money and scans them. Then:
 *
 *   - the sample adds no review and asks no sample order; a new install's first settings row (the app's seed) asks
 *     buyers, shows reviews and publishes at once, holding flagged ones, and the sample fills in only what the seed
 *     left empty; while the venue asks nobody, a scan queues nothing;
 *   - asking, the first scan of an order bought on the site queues the request at 10:00 the morning after the show
 *     and the reminder four days on; its second ticket scanned queues nothing more;
 *   - none for an order whose box said no (its yes/no read as such on every engine); none for a free order; none for
 *     a box-office order without the "told them" tick; a box-office order for a known buyer with it is asked; the box
 *     office cannot tick it afterwards;
 *   - a scan undone drops both; scanned again, the order is asked again, once;
 *   - at the request's hour, on a public https address (Adminium sends no review mail it cannot give a stop link), the
 *     e-mail goes with its stars, the "alike" line, the venue's address and the stop link; its link names the show,
 *     refuses a review with an address in it, takes one review into Forms & surveys, published at once (the reply
 *     says so), stamps the order, and refuses a second; the site reads it and the totals;
 *   - one with a phone number in it waits, and the box office manager reads why; she may not delete it, Adminium's
 *     admin deletes it with a reason; while the site shows no reviews the site's read is refused, Publish is refused,
 *     and a review sent then stays with the venue, and says so;
 *   - once the order is reviewed, the reminder is never sent.
 *
 * It runs with `ADMINIUM_CONTRACT=1` where a built Adminium and a built add-ons checkout (with Forms & surveys) are,
 * and says why it skipped otherwise. Files run one at a time: it takes the same ports as the others.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { AdminiumStaff } from "../data/adminiumStaff.ts";
import { createSessionTransport } from "@adminiumjs/app-kit/staff";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { venueDay, wallTime } from "../lib/venueTime.ts";
import { EMAIL_EN } from "../manifest/emails.ts";
import { REVIEW_REMINDER_DAYS } from "../manifest/outbox.ts";
import type { StaffConfig } from "../staffConnection.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";

type Row = Record<string, unknown> & { id: number };

const why = missing() ?? missingAddOn("forms");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review mail contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };

const venueAt = (local: string) => Date.parse(`${local}:00-04:00`);
/** 10:00 at the venue, `days` after the day of a moment. */
const tenAfter = (moment: unknown, days: number) => wallTime(venueDay(Date.parse(String(moment)), DEMO_ZONE, days), "10:00", DEMO_ZONE);
const yes = (value: unknown) => [true, 1, "1", "true"].includes(value as never);
const no = (value: unknown) => value === null || value === undefined || [false, 0, "0", "false"].includes(value as never);
const flat = (text: string) => text.replace(/[\s  ]+/g, " ").trim();

describe.skipIf(why !== null)(`the review e-mail on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let ids: Record<string, string> = {};
      const address = (who: string) => `${who}.review.${engine}@waveform-buyers.dev`;
      const VENUE_EMAIL = `boxoffice.${engine}@waveform-venue.dev`;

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
      const reviewMails = async (orderId: unknown): Promise<Row[]> => (await rows("messages")).filter((m) => String(m["order_id"]) === String(orderId) && String(m["kind"]).startsWith("review-"));
      const inbox = async () => (await (await fetch(`${server.sink}/messages`)).json()) as { to: string[]; subject: string; text: string; html: string }[];
      /** Long enough for a producer to have queued one, if it would. */
      const nothingFor = async (orderId: unknown) => {
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        expect(await reviewMails(orderId)).toEqual([]);
      };
      const queuedFor = (orderId: unknown, n = 2) =>
        until(async () => {
          const found = (await reviewMails(orderId)).filter((m) => m["status"] === "queued");
          return found.length >= n ? found : undefined;
        }, "the review request and its reminder queued", 60_000);

      /** The audience's own door, as a page on the server's origin opens it. */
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
      /** The box office's and the door's own door, as a person signed in to Adminium; signed in again after the clock moves. */
      const ports = new Map<string, Promise<AdminiumStaff>>();
      const staffPort = (who: { email: string; password: string }): Promise<AdminiumStaff> => {
        const known = ports.get(who.email);
        if (known !== undefined) return known;
        const made = (async () => {
          const caller = new Caller(server.base, { origin: server.base });
          ok(await caller.post("/api/v1/auth/login", who));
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
        })();
        ports.set(who.email, made);
        made.catch(() => ports.delete(who.email));
        return made;
      };
      /** The clock moved on a day or more: every session signed in before starts again. */
      const moveClock = async (at: number) => {
        ports.clear();
        await server.moveClock(at);
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
      };
      /** Somebody holding one of the app's roles, by its key (never Forms & surveys' own "Forms manager"). */
      const person = async (roleKey: string, who: string) => {
        const roles = ok(await staff.get<{ data?: { id: string; slug: string }[]; roles?: { id: string; slug: string }[] }>("/api/v1/roles"));
        const role = (roles.data ?? roles.roles ?? []).find((r) => r.slug === `events-${roleKey}`);
        expect(role, JSON.stringify(roles).slice(0, 600)).toBeDefined();
        const email = `${who}.${engine}@waveform-staff.dev`;
        const invited = await staff.post("/api/v1/users", { email, name: who, roleIds: [role!.id] });
        const token = JSON.stringify(invited.body).match(/\/reset\/([A-Za-z0-9_-]+)/)?.[1] ?? (invited.body as { invite?: { token?: string } }).invite?.token ?? "";
        const password = `pw-${Math.random().toString(36).slice(2)}-${String(Date.now())}Aa1!`;
        ok(await new Caller(server.base, { origin: server.base }).post("/api/v1/auth/password/reset", { token, newPassword: password }));
        return { email, password };
      };
      const key = (what: string) => `${what}-${engine}-${String(Date.now())}-${Math.random().toString(36).slice(2, 14)}`.padEnd(43, "k");
      const refusal = async (run: () => Promise<unknown>) => {
        try {
          await run();
          return null;
        } catch (error) {
          const x = error as { status?: number; code?: string };
          return { status: x.status ?? 0, code: x.code ?? "" };
        }
      };

      /** Neon Circuit tonight, its Standard type and its night. */
      const neon = async () => {
        const show = (await rows("events")).find((e) => e["name"] === "Neon Circuit")!;
        const standard = (await rows("ticket_types")).find((t) => t["event_id"] === show.id && t["name"] === "Standard")!;
        const night = (await rows("event_days")).find((d) => d["event_id"] === show.id)!;
        return { show, standard, night };
      };
      /** Bought through the audience's door, paid at the door: the order's row. */
      const online = async (who: string, n = 1, opts: { noReview?: boolean; show?: string } = {}): Promise<Row> => {
        const aud = await audience();
        const venue = await aud.venue();
        const show = venue.events.find((e) => e["name"] === (opts.show ?? "Neon Circuit"))!;
        const type = venue.types.find((t) => t["event_id"] === show.id && (opts.show === undefined ? t["name"] === "Standard" : true))!;
        const body = { values: { event_id: show.id, room_id: show["room_id"], buyer_name: who, email: address(who.toLowerCase()), language: "en-US" }, tickets: Array.from({ length: n }, () => ({ ticket_type_id: type.id })) };
        const total = Number((await aud.quote(body)).data["total"]);
        const made = await aud.buy({ ...body, expect: { total } }, key(`buy-${who}`));
        // "Order and pay", as the checkout sends it: the buyer's no with it, when ticked.
        await aud.updateOrder(opts.noReview === true ? { no_review_request: true } : {});
        await aud.choose(total > 0 ? "door" : "no_charge");
        return row("orders", made.data.id);
      };
      const ticketsOf = async (orderId: unknown) => (await rows("tickets")).filter((t) => String(t["order_id"]) === String(orderId)).sort((a, b) => a.id - b.id);
      /** At the door: the ticket's money (if any is due), then the scan. The check-in's row. */
      const scan = async (ticket: Row): Promise<Row> => {
        const door = await staffPort(ADMIN);
        const { night } = await neon();
        // A total reads back as text on Postgres and MySQL ("0.00"): compared as numbers.
        if (Number(ticket["collected"] ?? 0) < Number(ticket["due"] ?? 0)) await door.collect(ticket.id, "card", null);
        return door.checkIn(ticket.id, night.id, null);
      };

      beforeAll(async () => {
        const began = Date.now();
        const step = (what: string) => console.log(`[review-mail ${engine}] ${what} at ${String(Math.round((Date.now() - began) / 1000))} s`);
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START, { database: `events_review_${engine}${SUFFIX}` });
        step("booted");
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        // Forms & surveys goes in with the app only when the install lists it (the box the operator ticks).
        const forms = addOnBundle("forms");
        const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(forms.integrity)}`, forms.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`forms upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        const app = appBundle();
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer));
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { installable: boolean; checksum: string; addOns?: { key: string; checked: boolean }[] } }>("/api/v1/apps/plan", body)).plan;
        expect(plan.installable, JSON.stringify((plan as { problems?: unknown }).problems ?? plan).slice(0, 3000)).toBe(true);
        expect(plan.addOns?.find((a) => a.key === "forms")?.checked, JSON.stringify(plan.addOns).slice(0, 3000)).toBe(true);
        const installed = ok(await staff.post<{ schema: { created: string[] }; rules: { skipped: unknown[] } }>("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [{ key: forms.key, version: forms.version }] }));
        expect(installed.rules.skipped).toEqual([]);
        step("installed with Forms & surveys");
        const prefix = installed.schema.created.find((name) => name.endsWith("door_collections"))!.slice(0, -"door_collections".length);
        const schema = ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${connectionId}/schema`));
        // The app's own tables win a name the connection's other tables share (northwind has an `orders` too).
        const tables = [...schema.model.tables].sort((a, b) => Number(a.name.startsWith(prefix)) - Number(b.name.startsWith(prefix)));
        ids = Object.fromEntries(tables.map((t) => [t.name.startsWith(prefix) ? t.name.slice(prefix.length) : t.name, t.id]));
        expect(Object.keys(ids)).toEqual(expect.arrayContaining(["forms_reviews", "forms_review_totals"]));
        // Where the links in its e-mails point: a stand's only address, http://127.0.0.1 (so no stop link is made).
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
        step("the sample added");
      }, 2_400_000);
      afterAll(async () => {
        await server?.stop();
      });

      it("adds no review with the sample, and asks no sample order", async () => {
        expect(await rows("forms_reviews")).toEqual([]);
        expect(await rows("forms_review_totals")).toEqual([]);
        const sample = await rows("orders");
        expect(sample.length).toBeGreaterThan(50);
        // The sample keeps what it says: no moment asking started, so never asked.
        for (const o of sample) expect([o["review_ask_from"] ?? null, Number(o["review_may"] ?? 0), Number(o["review_ask"] ?? 0)], String(o["number"])).toEqual([null, 0, 0]);
        expect((await rows("messages")).filter((m) => String(m["kind"]).startsWith("review-"))).toEqual([]);
      }, 120_000);

      const made: Record<string, Row> = {};
      it("starts from the seed: asking, showing, publishing at once and holding flagged ones; the sample filled the rest", async () => {
        const all = await rows("settings");
        expect(all).toHaveLength(1);
        const s = all[0]!;
        expect([yes(s["reviews_on"]), yes(s["reviews_public"]), s["reviews_public_since"] ?? null, s["reviews_publish"], yes(s["reviews_publish_asked"])]).toEqual([true, true, null, "hold", true]);
        // What the owner types, the sample's (the seed holds none of it).
        expect([s["venue_name"], typeof s["address"], typeof s["contact_email"]]).toEqual(["Waveform", "string", "string"]);
        // The rest of this case starts where an updated venue starts: asking nobody until a manager turns it on.
        ok(await staff.patch(`${data("settings")}/${String(s.id)}`, { values: { reviews_on: false } }));
      }, 60_000);

      it("takes each order's yes/no as one on every engine", async () => {
        const s = await settings();
        expect([no(s["reviews_on"]), yes(s["reviews_public"]), s["reviews_public_since"] ?? null]).toEqual([true, true, null]);
        made["ada"] = await online("Ada");
        made["bea"] = await online("Bea", 2);
        made["cy"] = await online("Cy", 1, { noReview: true });
        made["dee"] = await online("Dee");
        made["eli"] = await online("Eli", 2);
        for (const who of ["ada", "bea", "dee", "eli"]) {
          const o = made[who]!;
          expect([o["status"], o["made_via"], o["customer_id"] === null, no(o["no_review_request"]), no(o["told_reviews"]), Number(o["review_may"]), Number(o["review_ask"]), o["review_ask_from"] === null], who).toEqual(["door", "online", false, true, true, 1, 0, false]);
        }
        // The box said no: read as a yes on SQLite and MySQL too (0/1 there).
        expect([yes(made["cy"]!["no_review_request"]), Number(made["cy"]!["review_may"])]).toEqual([true, 0]);
        // Through the app's own door, the yes/no reads as one.
        const box = await staffPort(ADMIN);
        const cy = (await box.list("orders", { where: [{ column: "id", eq: made["cy"]!.id }] })).rows[0]!;
        expect([cy["no_review_request"], cy["told_reviews"], cy["customer_proved"] ?? null]).toEqual([true, false, null]);
        // A free order is never asked: First Listen, just register.
        const listen = await online("Fay", 1, { show: "First Listen: Hollow Tide's new record" });
        expect([listen["status"], Number(listen["total"]), Number(listen["review_may"])]).toEqual(["no_charge", 0, 0]);
      }, 300_000);

      it("queues nothing for a scan while the venue asks nobody", async () => {
        await moveClock(venueAt("2026-07-28T19:58"));
        const [ticket] = await ticketsOf(made["ada"]!.id);
        const first = await scan(ticket!);
        expect(Number(first["opens"])).toBe(1);
        expect(Number((await row("orders", made["ada"]!.id))["review_ask"])).toBe(1);
        await nothingFor(made["ada"]!.id);
      }, 240_000);

      let asked: Row;
      it("asking, queues the request at 10:00 the morning after the show and the reminder four days on; the second ticket queues nothing more", async () => {
        const s = await settings();
        ok(await staff.patch(`${data("settings")}/${String(s.id)}`, { values: { reviews_on: true, contact_email: VENUE_EMAIL } }));
        // The e-mails' "alike" mark, worked out by the save that turned asking on.
        expect(Number((await settings())["reviews_shown"])).toBe(1);
        const [one, two] = await ticketsOf(made["bea"]!.id);
        expect(Number((await scan(one!))["opens"])).toBe(1);
        asked = await row("orders", made["bea"]!.id);
        const queued = await queuedFor(asked.id);
        expect(queued.map((m) => [m["kind"], Date.parse(String(m["due"])), m["to_address"]]).sort()).toEqual(
          [
            ["review-reminder", tenAfter(asked["ends_at"], 1 + REVIEW_REMINDER_DAYS), address("bea")],
            ["review-request", tenAfter(asked["ends_at"], 1), address("bea")],
          ].sort(),
        );
        expect(Number((await scan(two!))["opens"])).toBe(0);
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        expect(await reviewMails(asked.id)).toHaveLength(2);
      }, 240_000);

      it("queues none for an order whose box said no", async () => {
        const [ticket] = await ticketsOf(made["cy"]!.id);
        expect(Number((await scan(ticket!))["opens"])).toBe(0);
        await nothingFor(made["cy"]!.id);
      }, 240_000);

      it("drops both when the scan is undone, and asks once again when the ticket is scanned again", async () => {
        const door = await staffPort(ADMIN);
        const [ticket] = await ticketsOf(made["dee"]!.id);
        const first = await scan(ticket!);
        const before = await queuedFor(made["dee"]!.id);
        await door.undo(first.id);
        expect(Number((await row("orders", made["dee"]!.id))["review_ask"])).toBe(0);
        const left = await until(async () => {
          const found = await reviewMails(made["dee"]!.id);
          return found.every((m) => m["status"] !== "queued") ? found : undefined;
        }, "the review e-mails dropped", 60_000);
        expect(left.map((m) => m["status"])).toEqual(["skipped", "skipped"]);
        const again = await scan(await row("tickets", ticket!.id));
        expect(Number(again["opens"])).toBe(1);
        const queued = await queuedFor(made["dee"]!.id);
        expect(queued).toHaveLength(2);
        expect(queued.map((m) => String(m["repeat_key"]))).not.toEqual(before.map((m) => String(m["repeat_key"])));
        expect((await reviewMails(made["dee"]!.id)).length).toBe(4);
      }, 300_000);

      it("keeps one request when the order's first scan is undone while its second ticket is still in", async () => {
        const door = await staffPort(ADMIN);
        const [one, two] = await ticketsOf(made["eli"]!.id);
        const first = await scan(one!);
        await queuedFor(made["eli"]!.id);
        await scan(two!);
        await door.undo(first.id);
        // The order still came (the second ticket is in): it is still to be asked.
        expect(Number((await row("orders", made["eli"]!.id))["review_ask"])).toBe(1);
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        const mails = await reviewMails(made["eli"]!.id);
        console.info(`[review-mail, ${engine}] first scan undone, second in: ${JSON.stringify(mails.map((m) => [m["kind"], m["status"], m["repeat_key"], m["skip_reason"] ?? null]))}`);
        expect(mails.filter((m) => m["status"] === "queued").length).toBeLessThanOrEqual(2);
      }, 240_000);

      it("asks no box-office order without the tick, and one with it for a known buyer; the tick is said at the sale only", async () => {
        const box = await staffPort(await person("box-office", "theo"));
        const { show, standard } = await neon();
        const ada = (await rows("customers")).find((c) => c["email"] === address("ada"))!;
        const sale = async (values: Record<string, unknown>) => {
          const reply = await box.newOrder({ values: { event_id: show.id, buyer_name: "Ada", email: address("ada"), channel: "box_office", customer_id: ada.id, ...values }, tickets: [{ ticket_type_id: standard.id }] }, key("desk"));
          await box.recordPayment(reply.data.id, Number(reply.data["total"]), "card");
          await box.move(reply.data.id, "paid", { paid_method: "card" });
          return row("orders", reply.data.id);
        };
        const untold = await sale({});
        expect([untold["made_via"], no(untold["told_reviews"]), Number(untold["review_may"])]).toEqual(["staff", true, 0]);
        // …and nobody ticks it afterwards: it is said at the sale.
        expect(await refusal(() => box.update("orders", untold.id, { told_reviews: true }))).toMatchObject({ status: 403 });
        const told = await sale({ told_reviews: true });
        expect([told["made_via"], yes(told["told_reviews"]), Number(told["review_may"])]).toEqual(["staff", true, 1]);
        // Neither may the box office say where an order was made.
        expect(await refusal(() => box.update("orders", told.id, { made_via: "online" }))).toMatchObject({ status: 403 });
        await scan((await ticketsOf(untold.id))[0]!);
        await nothingFor(untold.id);
        await scan((await ticketsOf(told.id))[0]!);
        expect((await queuedFor(told.id)).map((m) => m["to_address"])).toEqual([address("ada"), address("ada")]);
      }, 300_000);

      let token = "";
      /** The review link of each request sent at the hour, by the buyer's address. */
      const tokens = new Map<string, string>();
      const tokenOf = (html: string) => /\/review#([A-Za-z0-9_.-]{40,})/.exec(html)?.[1] ?? "";
      it("sends the request at its hour, with its stars, the alike line, the address and the stop link; its link names the show", async () => {
        const before = (await inbox()).length;
        // Adminium sends a review mail only with a stop link, and makes one only on a public https address, as a live
        // venue's is; the stand's own address comes back once the requests are out.
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: "https://tickets.waveform-venue.dev" }));
        const subject = EMAIL_EN["review-request"].subject.replace("{{order.event.name}}", "Neon Circuit");
        let mail: Awaited<ReturnType<typeof inbox>>[number];
        try {
          await moveClock(tenAfter(asked["ends_at"], 1) + 60_000);
          mail = await until(async () => (await inbox()).slice(before).find((m) => m.to.includes(address("bea")) && m.subject === subject), "the review request to Bea", 180_000);
          // Dee's (asked again after the undone scan) and the box office's order for Ada go at the same hour.
          for (const who of ["dee", "ada"]) {
            const theirs = await until(async () => (await inbox()).slice(before).find((m) => m.to.includes(address(who)) && m.subject === subject), `the review request to ${who}`, 180_000);
            tokens.set(who, tokenOf(theirs.html));
          }
        } finally {
          ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        }
        const words = flat(mail.text);
        expect(words).toContain(String(asked["number"]));
        expect(words).toContain(EMAIL_EN.review.alike);
        // The stop link, and never the line to write instead: a mail that could carry none is not sent at all.
        expect(words).toContain(EMAIL_EN.review.stop);
        expect(words).not.toContain(EMAIL_EN.review.noStop.replace("{{practice.contact_email}}", VENUE_EMAIL));
        for (const star of [1, 2, 3, 4, 5]) expect(mail.html).toContain(`star=${String(star)}`);
        token = tokenOf(mail.html);
        expect(token, mail.html.slice(0, 2000)).not.toBe("");
        expect([...tokens.values()].every((t) => t !== "" && t !== token)).toBe(true);
        const open = await (await audience()).readReviewLink(token);
        expect([open.open, open.reviewedAt, open.about]).toEqual([true, null, "Neon Circuit"]);
        expect((await reviewMails(asked.id)).find((m) => m["kind"] === "review-request")!["status"]).toBe("sent");
      }, 300_000);

      it("refuses a review with an address in it, takes one, published at once, stamps the order, and refuses a second", async () => {
        // The venue asks again (the seed's mode stayed: publish at once, hold flagged ones).
        expect((await settings())["reviews_publish"]).toBe("hold");
        const aud = await audience();
        expect(await refusal(() => aud.sendReviewLink(token, { stars: 5, title: null, body: "See https://neon.example for more." }))).toMatchObject({ code: "PUBLIC_WRITE_REJECTED" });
        expect(await rows("forms_reviews")).toEqual([]);
        expect(await aud.sendReviewLink(token, { stars: 4, title: "Loud and good", body: "Great sound from the balcony stairs." })).toEqual({ state: "published" });
        const review = await until(async () => (await rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(asked.id)), "the review in Forms", 30_000);
        expect([review["state"], Number(review["stars"]), review["title"], review["about_name"], review["about_table"]]).toEqual(["published", 4, "Loud and good", "Neon Circuit", "events"]);
        expect((await row("orders", asked.id))["reviewed_at"]).not.toBeNull();
        expect((await refusal(() => aud.sendReviewLink(token, { stars: 1, title: null, body: null })))?.status).toBeGreaterThanOrEqual(400);
        expect((await aud.readReviewLink(token)).open).toBe(false);
        expect((await rows("forms_reviews")).filter((r) => String(r["subject_key"]) === String(asked.id))).toHaveLength(1);
      }, 120_000);

      let manager: AdminiumStaff;
      it("is on the site at once, with the totals; the box office manager reads it, and nobody else of the box office", async () => {
        manager = await staffPort(await person("box-office-manager", "priya"));
        const all = (await manager.reviews())!;
        expect(all.map((r) => [r["title"], r["state"]])).toEqual([["Loud and good", "published"]]);
        const clerk = await staffPort(await person("box-office", "ana"));
        expect(await clerk.reviews()).toBeNull();
        const source = (await audience()).reviewSource();
        const show = String((await neon()).show.id);
        const totals = await until(async () => (await source.totals(show)) ?? undefined, "the show's totals", 30_000);
        expect([totals.count, totals.sum]).toEqual([1, 4]);
        const page = await source.page({ about: null, stars: null, offset: 0, limit: 10, after: null });
        expect(page.list.map((r) => [r.stars, r.title, r.name])).toEqual([[4, "Loud and good", "Bea"]]);
      }, 120_000);

      let flagged: Row;
      it("holds one with a phone number for the manager, says why; only Adminium's admin deletes it, with a reason", async () => {
        const aud = await audience();
        expect(await aud.sendReviewLink(tokens.get("dee")!, { stars: 2, title: null, body: "Spare ticket for Friday? Text me on 0412 555 019." })).toEqual({ state: "waiting" });
        flagged = await until(async () => (await rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(made["dee"]!.id)), "Dee's review in Forms", 30_000);
        expect(flagged["state"]).toBe("waiting");
        const holds = await manager.reviewHolds([flagged.id]);
        expect(holds.get(String(flagged.id)), JSON.stringify([...holds])).toMatchObject({ reasons: ["phone"], held: true, mode: "hold" });
        // The manager may publish or hide it, never delete it: that is Adminium's Super Admin's and Admin's.
        expect(await refusal(() => manager.deleteReview(flagged.id, "looks-fake"))).toMatchObject({ status: 403 });
        const admin = await staffPort(ADMIN);
        await admin.deleteReview(flagged.id, "names-someone");
        expect((await rows("forms_reviews")).map((r) => String(r["subject_key"]))).toEqual([String(asked.id)]);
        // The order stays reviewed: its link takes no second review.
        expect((await aud.readReviewLink(tokens.get("dee")!)).open).toBe(false);
      }, 120_000);

      it("while the site shows no reviews: the site reads none, a review sent then stays with the venue, Publish is refused", async () => {
        const s = await settings();
        ok(await staff.patch(`${data("settings")}/${String(s.id)}`, { values: { reviews_public: false } }));
        try {
          const aud = await audience();
          const source = aud.reviewSource();
          // Bea's review is published, yet Adminium serves the site none of it, nor its stars.
          expect((await source.page({ about: null, stars: null, offset: 0, limit: 10, after: null })).list).toEqual([]);
          expect(await source.totals(String((await neon()).show.id))).toBeNull();
          expect(await aud.sendReviewLink(tokens.get("ada")!, { stars: 5, title: "Best night", body: "The sound was perfect." })).toEqual({ state: "waiting" });
          const kept = await until(async () => (await rows("forms_reviews")).find((r) => r["title"] === "Best night"), "Ada's review in Forms", 30_000);
          expect(await refusal(() => manager.setReview(kept.id, { state: "published" }))).toMatchObject({ status: expect.any(Number) });
          expect((await row("forms_reviews", kept.id))["state"]).toBe("waiting");
          expect((await manager.reviewHolds([kept.id])).get(String(kept.id))).toMatchObject({ private: "site-off" });
        } finally {
          ok(await staff.patch(`${data("settings")}/${String(s.id)}`, { values: { reviews_public: true } }));
        }
      }, 120_000);

      it("never sends the reminder once the order is reviewed", async () => {
        const before = (await inbox()).length;
        await moveClock(tenAfter(asked["ends_at"], 1 + REVIEW_REMINDER_DAYS) + 60_000);
        const reminder = await until(async () => {
          const found = (await reviewMails(asked.id)).find((m) => m["kind"] === "review-reminder");
          return found !== undefined && found["status"] !== "queued" ? found : undefined;
        }, "the reminder to leave the queue", 180_000);
        expect(reminder["status"], JSON.stringify(reminder)).toBe("skipped");
        const subject = EMAIL_EN["review-reminder"].subject.replace("{{order.event.name}}", "Neon Circuit");
        await new Promise((resolve) => setTimeout(resolve, 3_000));
        expect((await inbox()).slice(before).filter((m) => m.to.includes(address("bea")) && m.subject === subject)).toEqual([]);
      }, 300_000);
    });
  });
});
