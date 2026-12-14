/**
 * THE VENUE'S LEGAL TEXTS, KEPT BY ADMINIUM, ON A BUILT ADMINIUM (SQLite, Postgres, MySQL).
 *
 * A venue on this build, with Waveform's sample, its EU switch left unsaid (the EU's parts show):
 *   - its config names the column the hold, "Order and pay" (signed in and by the order's own link) and the
 *     transfer's confirm page take the version in; while nothing is published the buyer reads no texts, an order is
 *     taken with no version, and Studio says the three texts are missing (the business named from the venue's own
 *     settings), the terms only while the EU's parts show;
 *   - published in Studio, version 1 is what the buyer reads (the texts, the business), and an order through this
 *     build's door keeps it, accepted now; its tickets e-mail prints that version's terms, its number, when it was
 *     accepted, and that a ticket for an event on a set date carries no right of withdrawal;
 *   - published again: the version before is taken for two hours (a tab left open), then refused with the newest
 *     (`LEGAL_VERSION_MOVED`, read through public-client), as a number never published is; nothing is ordered by a
 *     refused hold; an order sent with none takes the newest, marked assumed; one the box office makes the newest,
 *     never accepted;
 *   - "Order and pay" under a newer version than the hold's: taken and stamped again (Adminium 0.3.89); an older one
 *     refused `LEGAL_VERSION_FIXED`; the box office never accepts for a buyer; the confirm page's press takes it too;
 *   - "Cancel a contract": a declaration taken as typed, answered with its reference, its receipt sent to the address
 *     typed.
 *
 * The update from the last release, and two installs a release apart, are `multi-install.test.ts`.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { NO_WITHDRAWAL } from "../legal/texts.ts";
import { appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";

type Row = Record<string, unknown> & { id: number };

const why = missing();
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the legal texts contract must run here, and cannot: ${why}`);
// Files run one at a time, each server stopped before the next boots: every file takes the same ports.
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const HOURS = 3_600_000;

const TERMS_1 = "## Tickets\nA ticket is for the show it names. Version one of the venue's terms.";
const TERMS_2 = "## Tickets\nVersion two of the venue's terms.";
const TERMS_3 = "## Tickets\nVersion three of the venue's terms.";
const NOTICE = "Waveform Venue Ltd\n12 Mill Lane, Bellhaven";
const PRIVACY = "We keep your name and e-mail to sell you tickets.";

/** A version's own id, as Adminium keeps it on a row. */
const LGV = /^lgv_[0-9a-z]{26}$/i;
const yes = (value: unknown) => [true, 1, "1", "true"].includes(value as never);
const no = (value: unknown) => value === null || value === undefined || [false, 0, "0", "false"].includes(value as never);

describe.skipIf(why !== null)(`the venue's legal texts, kept by Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`a venue on this build, on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let tableIds: Record<string, string> = {};
      let prefix = "";
      /** What each write of this build's door sent, by the door's ref. */
      const sent: { ref: string; values: Row }[] = [];
      const kept: { v2?: string } = {};

      const one = () => `?connectionId=${encodeURIComponent(connectionId)}`;
      const data = (ref: string) => `/api/v1/data/${connectionId}/${encodeURIComponent(tableIds[ref]!)}`;
      const rows = async (ref: string): Promise<Row[]> => {
        const out: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = ok(await staff.get<{ data: Row[] }>(`${data(ref)}?limit=200&offset=${String(offset)}`)).data;
          out.push(...page);
          if (page.length < 200) return out;
        }
      };
      const row = async (ref: string, id: unknown) => ok(await staff.get<{ data: Row }>(`${data(ref)}/${String(id)}`)).data;
      const served = async () => ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys: Record<string, string>; tables: Record<string, string> }>("/apps/events/customer/surface-config.json"));
      /** Each browser key's public config: its refs and its legal part. */
      const configOf = async (key: "customer" | "link" | "confirm") => {
        const c = await served();
        const bearer = key === "customer" ? c.publishableKey : c.publicKeys[key]!;
        return ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${bearer}` }).get<{ data: { refs: Record<string, { writable?: string[] }>; legal?: { scope: string; version: number | null; legalVersion?: Record<string, string> } } }>("/api/v1/public/config")).data;
      };
      /** This build's audience door, as a fresh tab boots it; every write it sends kept. */
      const door = async () => {
        const c = await served();
        const fetcher = ((input: RequestInfo | URL, init?: RequestInit) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          const url = new URL(String(input), server.base);
          const method = (init?.method ?? "GET").toUpperCase();
          const write = /\/public\/records\/([^/]+)(?:\/[^/]+)?$/.exec(url.pathname);
          if ((method === "POST" || method === "PATCH") && write !== null && typeof init?.body === "string") {
            const body = JSON.parse(init.body) as { values?: Row };
            if (body.values !== undefined) sent.push({ ref: decodeURIComponent(write[1]!), values: body.values });
          }
          return fetch(url, { ...init, headers });
        }) as typeof fetch;
        return new AdminiumAudience({ baseUrl: server.base, publishableKey: c.publishableKey, publicKeys: c.publicKeys, tables: c.tables, receipts: false }, { fetch: fetcher, storage: null });
      };
      /** A Standard ticket held through this build's door (Neon Circuit, tonight), as the page showed `version`; the order's row. */
      const hold = async (version: number | null, email: string, showName = "Neon Circuit") => {
        const aud = await door();
        const venue = await aud.venue();
        const neon = venue.events.find((e) => e["name"] === showName)!;
        const standard = venue.types.find((t) => t["event_id"] === neon.id && String(t["name"]).startsWith("Standard"))!;
        const body = { values: { event_id: neon.id, room_id: neon["room_id"], buyer_name: "Legal Texts", email, language: "en-US" }, tickets: [{ ticket_type_id: standard.id }] };
        const total = Number((await aud.quote(body)).data["total"]);
        const made = await aud.buy({ ...body, expect: { total }, legalVersion: version }, email.replace(/[^a-z0-9]/gi, "").padEnd(43, "k"));
        return { aud, order: await row("orders", made.data.id) };
      };
      /** The same hold, refused: its code and the newest number the door hands on. */
      const refused = async (version: number, email: string) => {
        const error = await hold(version, email).then(() => null, (e: unknown) => e as { code?: string; params?: { latest?: unknown } });
        return { code: error?.code ?? null, latest: error?.params?.["latest"] ?? null };
      };
      /** The owner writes texts in Studio › Legal texts and publishes the install's next version. */
      const publish = async (texts: Record<string, string>): Promise<number> => {
        for (const [kind, body] of Object.entries(texts)) ok(await staff.put(`/api/v1/legal/apps/events/drafts/${kind}${one()}`, { body }));
        return ok(await staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/events/publish${one()}`, {})).data.number;
      };
      const needs = async () => ok(await staff.get<{ data: { reads?: boolean; needs?: { missing?: string[]; identityMissing?: boolean; importFailed?: boolean } | null } }>(`/api/v1/legal/apps/events${one()}`)).data;
      const versions = async () => ok(await staff.get<{ data: { versions: { number: number }[] } }>(`/api/v1/legal/apps/events/versions${one()}`)).data.versions;
      const sinkCount = async () => ((await (await fetch(`${server.sink}/messages`)).json()) as unknown[]).length;
      /** The first e-mail to `to` since the `after`-th whose subject matches (tonight's show sends "See you tonight" too). */
      const mailTo = async (to: string, after: number, subject = /./) =>
        until(async () => {
          const all = (await (await fetch(`${server.sink}/messages`)).json()) as { to: string[]; subject: string; text: string }[];
          return all.slice(after).find((m) => m.to.includes(to) && subject.test(m.subject));
        }, `an email to ${to} (${subject.source})`, 150_000);

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START, { database: `events_legal_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        const app = appBundle();
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer));
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { installable: boolean; checksum: string } }>("/api/v1/apps/plan", body)).plan;
        expect(plan.installable).toBe(true);
        const installed = ok(await staff.post<{ schema: { created: string[] } }>("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [] }));
        prefix = installed.schema.created.find((name) => name.endsWith("door_collections"))!.slice(0, -"door_collections".length);
        const schema = ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${connectionId}/schema`));
        tableIds = Object.fromEntries(schema.model.tables.filter((t) => t.name.startsWith(prefix)).map((t) => [t.name.slice(prefix.length), t.id]));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        // Waveform's sample: Postgres and MySQL take several minutes over its rows and their rules.
        const added = await staff.post<{ jobId?: string }>(`/api/v1/apps/events/sample-data${one()}`);
        if (![200, 202].includes(added.status)) throw new Error(`the sample: ${JSON.stringify(added.body).slice(0, 1500)}`);
        await until(async () => {
          const job = added.body.jobId === undefined ? null : ok(await staff.get<{ data: { status: string; lastError: string | null } }>(`/api/v1/jobs/${encodeURIComponent(added.body.jobId)}`)).data;
          if (job !== null && (job.status === "failed" || job.status === "cancelled")) throw new Error(`the sample: ${String(job.lastError)}`);
          if (job !== null) return job.status === "succeeded" ? true : undefined;
          return ok(await staff.get<{ loaded: boolean }>(`/api/v1/apps/events/sample-data${one()}`)).loaded ? true : undefined;
        }, "the sample to be added", 900_000);
      }, 1_200_000);
      afterAll(async () => {
        await server?.stop();
      });

      it("names the column on every door a buyer orders or presses a contract button through, reads no texts while none is published, and takes an order with none", async () => {
        const [customer, link, confirm] = [await configOf("customer"), await configOf("link"), await configOf("confirm")];
        const doors = (c: typeof customer) => Object.entries(c.refs).filter(([ref, e]) => ref.startsWith(`${prefix}orders`) && (e.writable ?? []).includes("legal_version")).map(([ref]) => ref);
        // The hold and the signed-in "Order and pay"; the order's own link; the confirm page.
        expect(doors(customer).length).toBe(2);
        expect(doors(link).length).toBe(1);
        expect(doors(confirm).length).toBe(1);
        for (const c of [customer, link, confirm]) {
          expect(c.legal).toMatchObject({ version: null });
          for (const ref of doors(c)) expect(c.legal?.legalVersion?.[ref], ref).toBe("legal_version");
        }
        const aud = await door();
        expect(await aud.legal()).toMatchObject({ version: null, texts: {} });
        const { order } = await hold(null, `none.${engine}@legal.dev`);
        expect([order["legal_version"] ?? null, order["terms_accepted_at"] ?? null]).toEqual([null, null]);
        // Studio says what the venue still needs: each text (the EU's parts show: the switch is unsaid); the business is
        // named from the venue's own settings.
        const said = await needs();
        expect(said.reads).toBe(true);
        expect([...(said.needs?.missing ?? [])].sort()).toEqual(["legal_notice", "privacy", "terms"]);
        expect(said.needs?.identityMissing ?? false).toBe(false);
        expect(await versions()).toEqual([]);
        // The terms only while the EU's parts show: a venue that sells to no consumers in the EU is told of two texts.
        const settings = (await rows("settings"))[0]!;
        ok(await staff.patch(`${data("settings")}/${String(settings.id)}`, { values: { sells_eu: false } }));
        expect([...((await needs()).needs?.missing ?? [])].sort()).toEqual(["legal_notice", "privacy"]);
        ok(await staff.patch(`${data("settings")}/${String(settings.id)}`, { values: { sells_eu: null } }));
        expect([...((await needs()).needs?.missing ?? [])].sort()).toEqual(["legal_notice", "privacy", "terms"]);
      }, 300_000);

      it("reads version 1 once published, keeps it on an order held under it, and prints its terms, number and acceptance in the tickets e-mail", async () => {
        expect(await publish({ legal_notice: NOTICE, privacy: PRIVACY, terms: TERMS_1 })).toBe(1);
        const read = await (await door()).legal();
        expect(read).toMatchObject({ version: 1, texts: { legal_notice: NOTICE, privacy: PRIVACY, terms: TERMS_1 } });
        expect(read.business?.name).toBe("Waveform");
        expect((await needs()).needs?.missing ?? []).toEqual([]);
        const email = `one.${engine}@legal.dev`;
        const { aud, order } = await hold(1, email);
        expect(String(order["legal_version"])).toMatch(LGV);
        expect(order["terms_accepted_at"]).toBeTruthy();
        expect(no(order["legal_assumed"])).toBe(true);
        expect(sent.at(-1)!.values["legal_version"]).toBe("1");
        // "Order and pay" (pay at the door): the same version sent again is dropped, the order keeps its acceptance.
        const held = await aud.order();
        await aud.nameTicket(held.tickets[0]!.id, "Legal Texts");
        await aud.updateOrder({ opt_in: false, legalVersion: 1 });
        const before = await sinkCount();
        expect((await aud.choose("door"))["status"]).toBe("door");
        expect(String((await row("orders", order.id))["legal_version"])).toBe(String(order["legal_version"]));
        const mail = await mailTo(email, before, /^Your tickets/);
        expect(mail.text).toContain("Version one of the venue's terms.");
        expect(mail.text).toContain("The legal texts that apply are version 1.");
        expect(mail.text).toContain("You accepted them on");
        expect(mail.text).toContain(NO_WITHDRAWAL["en-US"]);
        expect(mail.text).toContain("This e-mail confirms the contract.");
        // The venue as Adminium keeps it for this install, in every e-mail's foot.
        expect(mail.text).toContain("Waveform");
      }, 300_000);

      it("takes the version before a publish for two hours, then refuses it with the newest, as a number never published", async () => {
        expect(await publish({ terms: TERMS_2 })).toBe(2);
        const grace = await hold(1, `grace.${engine}@legal.dev`);
        expect(String(grace.order["legal_version"])).toMatch(LGV);
        expect(await refused(99, `unknown.${engine}@legal.dev`)).toEqual({ code: "LEGAL_VERSION_MOVED", latest: 2 });
        await server.moveClock(DEMO_START + 3 * HOURS);
        expect(await refused(1, `stale.${engine}@legal.dev`)).toEqual({ code: "LEGAL_VERSION_MOVED", latest: 2 });
        // Nothing held by a refused press.
        expect((await rows("orders")).some((o) => String(o["email"]).startsWith(`stale.${engine}`))).toBe(false);
        // Read again, as the page does on that refusal: the newest is shown and taken.
        expect((await (await door()).legal()).version).toBe(2);
        const fresh = await hold(2, `fresh.${engine}@legal.dev`);
        expect(String(fresh.order["legal_version"])).not.toBe(String(grace.order["legal_version"]));
        kept.v2 = String(fresh.order["legal_version"]);
      }, 300_000);

      it("gives an order sent with none the newest version, marked assumed; and one the box office makes the newest, never accepted", async () => {
        const assumed = await hold(null, `assumed.${engine}@legal.dev`);
        expect([String(assumed.order["legal_version"]), yes(assumed.order["legal_assumed"])]).toEqual([kept.v2, true]);
        const neon = (await rows("events")).find((e) => e["name"] === "Neon Circuit")!;
        const made = await staff.post<{ data: Row }>(data("orders"), { values: { event_id: neon.id, room_id: neon["room_id"], buyer_name: "Box Office", email: `box.${engine}@legal.dev`, channel: "box_office" } });
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        const boxMade = await row("orders", made.body.data.id);
        expect([String(boxMade["legal_version"]), boxMade["terms_accepted_at"] ?? null, no(boxMade["legal_assumed"])]).toEqual([kept.v2, null, true]);
      }, 300_000);

      it("takes a newer version at Order and pay, stamped again; refuses an older one, and the box office's change", async () => {
        const { aud, order } = await hold(2, `newer.${engine}@legal.dev`);
        expect(String(order["legal_version"])).toBe(kept.v2);
        expect(await publish({ terms: TERMS_3 })).toBe(3);
        await aud.updateOrder({ opt_in: false, legalVersion: 3 });
        const three = await row("orders", order.id);
        expect(String(three["legal_version"])).toMatch(LGV);
        expect(String(three["legal_version"])).not.toBe(kept.v2);
        expect(three["terms_accepted_at"]).toBeTruthy();
        expect(no(three["legal_assumed"])).toBe(true);
        // Back to version 2, though still taken for a new hold for two hours: refused, the order as it was.
        const back = await aud.updateOrder({ opt_in: false, legalVersion: 2 }).then(() => null, (e: { code?: string }) => e.code ?? "?");
        expect(back).toBe("LEGAL_VERSION_FIXED");
        expect(String((await row("orders", order.id))["legal_version"])).toBe(String(three["legal_version"]));
        // The box office never accepts for a buyer.
        const box = await staff.patch(`${data("orders")}/${String(order.id)}`, { values: { legal_version: kept.v2 } });
        expect(box.status).toBe(409);
        expect(String((await row("orders", order.id))["legal_version"])).toBe(String(three["legal_version"]));
      }, 300_000);

      it("takes the version the transfer's confirm page showed with its press", async () => {
        // Cinder, weeks out: a show still open to paying by transfer.
        const { aud, order } = await hold(3, `confirm.${engine}@legal.dev`, "Cinder");
        const held = await aud.order();
        await aud.nameTicket(held.tickets[0]!.id, "Legal Texts");
        expect((await aud.choose("confirming"))["status"]).toBe("confirming");
        const token = String((await row("orders", order.id))["confirm_token"]);
        const before = sent.length;
        const moved = await (await door()).confirmTransfer(token, 3);
        expect(moved["status"]).toBe("awaiting_transfer");
        expect(sent.slice(before).at(-1)!.values).toMatchObject({ status: "awaiting_transfer", legal_version: "3" });
        expect(String((await row("orders", order.id))["legal_version"])).toBe(String(order["legal_version"]));
      }, 300_000);

      it("takes a cancellation as typed, answers with its reference, and sends its receipt to the address typed", async () => {
        const email = `cancel.${engine}@legal.dev`;
        const before = await sinkCount();
        const reply = await (await door()).withdraw({ name: "Ana Ruiz", order_ref: "WV-1001", scope: "some", which: "the workshop", email, language: "en-US" }, `cancel-${engine}`.padEnd(43, "k"));
        expect(reply.number).toMatch(/^WD-\d{4,}$/);
        const kept = (await rows("withdrawals")).find((w) => w["email"] === email)!;
        expect([kept["name"], kept["order_ref"], kept["scope"], kept["which"], kept["number"]]).toEqual(["Ana Ruiz", "WV-1001", "some", "the workshop", reply.number]);
        const receipt = await mailTo(email, before);
        expect(receipt.text).toContain(reply.number);
        expect(receipt.text).toContain("the workshop");
      }, 300_000);
    });
  });
});
