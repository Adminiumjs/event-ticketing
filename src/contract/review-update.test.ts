/**
 * HOW A REVIEW GOES OUT, UPDATED IN PLACE: THE LAST RELEASE (0.2.13) UPDATED TO MODES, HOLDS AND DELETE.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_REVIEW_FROM_TARBALL`: the bytes from
 * downloads.adminium.dev, checked against RELEASES.json) installed with Forms & surveys ticked and its sample at 16:30
 * on Tuesday 28 July, asking buyers. Two buyers for tonight through 0.2.13's own door, both scanned in; at 10:00 the
 * next morning both are asked, and one sends a review through 0.2.13's page. Then THIS build, staged one patch on as
 * its release will be, as an operator updates it:
 *
 *   - refused while the operator has not allowed the site's key to read how a review goes out (`publicWider`),
 *     nothing moved;
 *   - allowed: no seed is written (the settings row is the venue's), every review still waits to be checked first
 *     (`reviews_publish` "check", never asked, so the Reviews pane offers the change once), asking stays on, the
 *     venue's name, address and contact e-mail may now be empty and keep what they held, and the review from before
 *     is untouched;
 *   - a review sent after the update waits, as the reply says; the venue's answer to the note is kept; the review from
 *     before is published as ever.
 *
 * It runs where the plain contract runs, with the released package; `ADMINIUM_REQUIRE_CONTRACT=1` makes a missing one
 * a failure. Its servers take ports from `CONTRACT_PORT_BASE` + 60.
 */
import { existsSync, readFileSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { AdminiumStaff } from "../data/adminiumStaff.ts";
import { createSessionTransport } from "@adminiumjs/app-kit/staff";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import type { StaffConfig } from "../staffConnection.ts";
import { EMAIL_EN } from "../manifest/emails.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, rawTables, releasedBundle, until, type Engine, type Server } from "../testing/contract-harness.ts";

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
const flat = (text: string) => text.replace(/[\s  ]+/g, " ").trim();
const yes = (value: unknown) => [true, 1, "1", "true"].includes(value as never);
const no = (value: unknown) => value === null || value === undefined || [false, 0, "0", "false"].includes(value as never);

/** The last release, the one the update starts from. */
const LAST = "0.2.13";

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

describe.skipIf(why !== null)(`the last release updated to how a review goes out${why === null ? "" : ` — skipped: ${why}`}`, () => {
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

      const database = `events_review_update_${engine}${SUFFIX}`;
      const port = PORT_BASE + index * PORTS_PER_ENGINE;
      const inbox = async () => (await (await fetch(`${server.sink}/messages`)).json()) as { to: string[]; subject: string; text: string; html: string }[];
      const settingsCols = async () => (await rawTables(engine as Engine, port, database, "events_"))["events_settings"]!.columns;
      const reviewsKept = async () => (await rows("forms_reviews")).map((r) => [String(r.id), r["state"], Number(r["stars"]), r["title"] ?? null, r["body"] ?? null, r["about_name"]]);

      let before: Row[] = [];
      let settingsBefore: Row;
      let reviewsBefore: unknown[] = [];
      let columnsBefore: Record<string, string> = {};
      let refusedWithout: { status: number; body: string } = { status: 0, body: "" };
      const tokens = new Map<string, string>();

      beforeAll(async () => {
        server = await boot(engine as Engine, port, DEMO_START, { database });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        // The last release, its published bytes, with Forms & surveys ticked as its install suggests.
        const forms = addOnBundle("forms");
        const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(forms.integrity)}`, forms.buffer);
        expect([200, 201], JSON.stringify(stagedAddOn.body).slice(0, 800)).toContain(stagedAddOn.status);
        const earlier = releasedBundle(FROM_PATH);
        from = earlier.version;
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(earlier.integrity)}`, earlier.buffer));
        const first = { key: earlier.key, version: earlier.version, connectionId };
        const plan0 = ok(await staff.post<{ plan: { installable: boolean; checksum: string } }>("/api/v1/apps/plan", first)).plan;
        ok(await staff.post("/api/v1/apps/install", { ...first, planChecksum: plan0.checksum, addOns: [{ key: forms.key, version: forms.version }] }));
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
        // On the last release: asking on, two buyers for tonight, both in at the door.
        const s0 = await settings();
        ok(await staff.patch(`${data("settings")}/${String(s0.id)}`, { values: { reviews_on: true, contact_email: `boxoffice.${engine}@waveform-venue.dev` } }));
        before = [await online("Ada"), await online("Bo")];
        await server.moveClock(venueAt("2026-07-28T19:58"));
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        for (const order of before) await scan(order.id);
        // 10:00 the next morning, on a public https address (a review mail goes only with its stop link): both asked.
        const sent = (await inbox()).length;
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: "https://tickets.waveform-venue.dev" }));
        try {
          await server.moveClock(venueAt("2026-07-29T10:01"));
          staff = new Caller(server.base, { origin: server.base });
          await staff.signIn(ADMIN.email, ADMIN.password);
          const subject = EMAIL_EN["review-request"].subject.replace("{{order.event.name}}", "Neon Circuit");
          for (const who of ["ada", "bo"]) {
            const mail = await until(async () => (await inbox()).slice(sent).find((m) => m.to.includes(address(who)) && m.subject === subject), `the review request to ${who}`, 180_000);
            expect(flat(mail.text)).toContain(EMAIL_EN.review.stop);
            tokens.set(who, /\/review#([A-Za-z0-9_.-]{40,})/.exec(mail.html)?.[1] ?? "");
          }
        } finally {
          ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        }
        // Ada's review, through 0.2.13's page: it waits, as every review did.
        await (await audience()).sendReviewLink(tokens.get("ada")!, { stars: 5, title: "Loud and good", body: "Great sound from the balcony stairs." });
        await until(async () => ((await rows("forms_reviews")).length === 1 ? true : undefined), "Ada's review in Forms", 30_000);
        settingsBefore = await settings();
        reviewsBefore = await reviewsKept();
        columnsBefore = await settingsCols();

        // THIS build, as an operator updates it.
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
            roleTables: true,
            addOns: [{ key: forms.key, version: forms.version }],
            ...allow,
          });
        const refused = await update({});
        refusedWithout = { status: refused.status, body: JSON.stringify(refused.body).slice(0, 1500) };
        const reply = await update({ publicWider: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
        expect([reply.body.from, reply.body.to]).toEqual([from, NEXT.version]);
        await learn();
      }, 2_700_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("is refused without the public widening for how a review goes out, nothing moved", () => {
        expect(from).toBe(LAST);
        expect([refusedWithout.status, refusedWithout.body]).toEqual([422, expect.stringContaining("PUBLIC_WIDER")]);
        expect(refusedWithout.body).toContain("events_settings");
        expect(refusedWithout.body).toContain("reviews_publish");
      });

      it("writes no seed: asking stays on, every review is still checked first, and the venue was never asked", async () => {
        const all = await rows("settings");
        expect(all).toHaveLength(1);
        const s = all[0]!;
        expect([String(s.id), yes(s["reviews_on"]), yes(s["reviews_public"]), s["reviews_publish"], no(s["reviews_publish_asked"])]).toEqual([String(settingsBefore.id), true, true, "check", true]);
        expect([s["venue_name"], s["address"], s["contact_email"]]).toEqual([settingsBefore["venue_name"], settingsBefore["address"], settingsBefore["contact_email"]]);
      });

      it("lets the venue's name, address and contact e-mail be empty, and changes no other column", async () => {
        const now = await settingsCols();
        for (const column of ["venue_name", "address", "contact_email"]) {
          expect([column, columnsBefore[column]!.includes("NOT NULL"), now[column]!.includes("NOT NULL")]).toEqual([column, true, false]);
        }
        const others = Object.keys(columnsBefore).filter((c) => !["venue_name", "address", "contact_email"].includes(c));
        expect(Object.fromEntries(others.map((c) => [c, now[c]]))).toEqual(Object.fromEntries(others.map((c) => [c, columnsBefore[c]])));
        expect(Object.keys(now).filter((c) => !(c in columnsBefore)).sort()).toEqual(["reviews_publish", "reviews_publish_asked"]);
      });

      it("keeps the review from before as it was; one sent after waits, as the reply says; the note's answer is kept", async () => {
        expect(await reviewsKept()).toEqual(reviewsBefore);
        expect(await (await audience()).sendReviewLink(tokens.get("bo")!, { stars: 4, title: null, body: "Good night, long queue at the bar." })).toEqual({ state: "waiting" });
        const box = await door();
        const bo = await until(async () => (await rows("forms_reviews")).find((r) => r["body"] === "Good night, long queue at the bar."), "Bo's review in Forms", 30_000);
        // The one note's answer: publish at once, holding flagged ones; never asked again.
        const s = await settings();
        ok(await staff.patch(`${data("settings")}/${String(s.id)}`, { values: { reviews_publish: "hold", reviews_publish_asked: true } }));
        expect([(await settings())["reviews_publish"], yes((await settings())["reviews_publish_asked"])]).toEqual(["hold", true]);
        // The review from before is published as ever, and the site reads it.
        const ada = (await box.reviews())!.find((r) => r["title"] === "Loud and good")!;
        await box.setReview(ada.id, { state: "published" });
        const page = await until(async () => {
          const got = await (await audience()).reviewSource().page({ about: null, stars: null, offset: 0, limit: 10, after: null });
          return got.list.length > 0 ? got : undefined;
        }, "the site to read Ada's review", 30_000);
        expect(page.list.map((r) => [r.stars, r.title])).toEqual([[5, "Loud and good"]]);
        // Bo's review was taken under "check": its note says so, and it is not held.
        expect((await box.reviewHolds([bo.id])).get(String(bo.id))).toMatchObject({ mode: "check", held: false });
      }, 180_000);
    });
  });
});
