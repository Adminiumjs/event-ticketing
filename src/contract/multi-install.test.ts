/**
 * TWO VENUES ON ONE SERVER, ONE A RELEASE BEHIND.
 *
 * On each engine: the app installed twice, on two databases of that engine,
 * both from the last release as it shipped (0.2.7, the published package from
 * downloads.adminium.dev held to RELEASES.json, `CONTRACT_LAST_TARBALL`) with
 * Waveform's sample; then one of them updated in place to this build, the
 * other left on 0.2.7. What a page may offer each one is what that install's
 * own served config says it can take:
 *
 *   - each install keeps its own version, and both are handed this build's
 *     audience site (a server serves the newest build of an app's pages): so
 *     the site asks each install's config what it may send and read;
 *   - the updated install's public settings carry the venue's logo, line and
 *     accent pair, and its orders what came in online (this build's new
 *     served fields); the other's don't, and this build's site reads that
 *     venue as its own look, with nothing missing;
 *   - this build's site sells tickets on both (held, named, paid at the
 *     door), sending only the columns each install's doors take: the version
 *     of the legal texts it showed goes to the updated install alone, whose
 *     config names the column on its doors (the update imports no text: 0.2.7
 *     kept none, and Studio says what is missing), never to the one behind;
 *   - the box office's Skin pane writes only the columns each install's row
 *     has: the updated venue's owner's theme reaches its site, the venue a
 *     release behind takes none (a write of the look is refused) and its site
 *     reads as its own;
 *   - a venue's own skin is worn only by the install whose build speaks the
 *     contract it was written for: attached to the one on 0.2.7, it is never
 *     handed out;
 *   - on a server with sites (the e2e boot's `E2E_EXPERIMENTAL_SITES`),
 *     Landing pages attached to the updated venue alone are named in its
 *     config only, and only when asked in the site page format (`?pages=2`,
 *     as this build asks; 0.2.7's build never asks, so it is named none): this
 *     build's site on the venue behind names no page, reads no pages folder,
 *     and its `/pages/<address>` is its own not-found page;
 *   - the venue's settings are open on every customer surface only where the
 *     updated install's manifest says so: the venue behind keeps its settings
 *     to its surfaces as 0.2.7 did, neither is served a gate (one surface, open
 *     to all), and this build's site draws no gate on either;
 *   - in a real browser both draw with no error: the venue a release behind
 *     in its own look, the updated one in its skin with the line its owner set.
 *
 * It runs with `ADMINIUM_CONTRACT=1` where a built Adminium is, after
 * `npm run build:surface`, with the released package beside it.
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { surfaceOf } from "../app/gate.ts";
import { settingsOf } from "../app/world.ts";
import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { THEME_SETTINGS } from "../manifest/tables.ts";
import { draftOf, saveOf, takes, withSkin } from "../app/skinDraft.ts";
import { announcementOf, ownerThemeOf, THEME_COLUMNS } from "../app/theme.ts";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { ADMINIUM_REPO, addOnBundle, appBundle, boot, Caller, ENGINES, LAST_TARBALL, missing, ok, PORTS_PER_ENGINE, releasedBundle, skinBundle, until, type Engine, type Server } from "../testing/contract-harness.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "events", "customer", "skin-contract.json"));
const why =
  missing() ??
  (built ? null : "no built audience surface (npm run build:surface)") ??
  (LAST_TARBALL === "" ? "CONTRACT_LAST_TARBALL is not set (the published package of the last release)" : existsSync(LAST_TARBALL) ? null : `no package at ${LAST_TARBALL}`);
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the two-install contract must run here, and cannot: ${why}`);
// Files run one at a time, each server stopped before the next boots: every file takes the same ports.
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 8670);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };

/** The last release (0.2.7): one install stays on it. */
const RELEASED = "0.2.7";
/** The columns this build's audience site may read that the release behind serves none of: the venue's own look, what came in online. */
const NEW_SERVED: Record<string, string[]> = { settings: ["logo", "tagline", "accent", "accent_dark", "skin", ...THEME_SETTINGS.map((c) => c.ref)], orders: ["online_in"] };

type Row = Record<string, unknown> & { id: number };
type Which = "next" | "last";
type Served = { publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; skin?: { key: string } };
type Refs = Record<string, { expose?: string[]; writable?: string[]; children?: Record<string, { writable?: string[] }>; everySurface?: true }>;

/** A database of its own on the engine's server, for the second venue (Postgres and MySQL; SQLite takes a file). */
async function makeDatabase(engine: Engine, name: string): Promise<string> {
  const load = createRequire(join(ADMINIUM_REPO, "apps", "e2e", "package.json"));
  const url = new URL(engine === "postgres" ? process.env["TEST_POSTGRES_URL"]! : process.env["TEST_MYSQL_URL"]!);
  if (engine === "postgres") {
    const pg = load("pg") as { Client: new (o: { connectionString: string }) => { connect(): Promise<void>; query(sql: string): Promise<unknown>; end(): Promise<void> } };
    const admin = new pg.Client({ connectionString: url.toString() });
    await admin.connect();
    try {
      await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.query(`CREATE DATABASE ${name}`);
    } finally {
      await admin.end();
    }
  } else {
    const mysql = load("mysql2/promise") as { createConnection(o: { uri: string }): Promise<{ query(sql: string): Promise<unknown>; end(): Promise<void> }> };
    const admin = await mysql.createConnection({ uri: url.toString() });
    try {
      await admin.query(`DROP DATABASE IF EXISTS \`${name}\``);
      await admin.query(`CREATE DATABASE \`${name}\``);
    } finally {
      await admin.end();
    }
  }
  url.pathname = `/${name}`;
  return url.toString();
}

describe.skipIf(why !== null)(`two venues on one server, one a release behind${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let next = "";
      const db: Record<Which, string> = { next: "", last: "" };
      /** Each venue's database, by name: the server's own (Postgres, MySQL) or a file (SQLite), and one more. */
      const named: Record<Which, string> = { next: engine === "sqlite" ? "venue-next" : "northwind", last: "venue-last" };
      const mount: Record<Which, string> = { next: "", last: "" };
      const files: string[] = [];
      /** What each write sent, by the door's ref: what this build's site offered the install. */
      const sent: { which: Which; ref: string; values: Row; children: Record<string, Row[]> }[] = [];

      const served = async (which: Which) => ok(await new Caller(server.base).get<Served>(`${mount[which]}surface-config.json`));
      /** Every ref this install's browser keys open, by its name: what each may read and write. */
      const refsOf = async (which: Which): Promise<Refs> => {
        const doc = await served(which);
        const out: Refs = {};
        for (const key of [doc.publishableKey, ...Object.values(doc.publicKeys ?? {})]) {
          const config = ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${key}` }).get<{ data: { refs: Refs } }>("/api/v1/public/config"));
          for (const [ref, spec] of Object.entries(config.data.refs)) {
            const had = out[ref];
            out[ref] = had === undefined ? spec : { expose: [...(had.expose ?? []), ...(spec.expose ?? [])], writable: [...(had.writable ?? []), ...(spec.writable ?? [])], children: { ...had.children, ...spec.children } };
          }
        }
        return out;
      };
      /** This build's audience door on an install, as a fresh tab boots it from that install's own config. */
      const doorOn = async (which: Which) => {
        const doc = await served(which);
        const fetcher = ((input: RequestInfo | URL, init?: RequestInit) => {
          const headers = new Headers(input instanceof Request ? input.headers : undefined);
          new Headers(init?.headers).forEach((v, k) => headers.set(k, v));
          headers.set("origin", server.base);
          const url = new URL(input instanceof Request ? input.url : String(input), server.base);
          const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
          const write = /\/public\/records\/([^/]+)(?:\/[^/]+)?$/.exec(url.pathname);
          if ((method === "POST" || method === "PATCH") && write !== null && typeof init?.body === "string") {
            const body = JSON.parse(init.body) as { values?: Row; children?: Record<string, { values: Row }[]> };
            if (body.values !== undefined) sent.push({ which, ref: decodeURIComponent(write[1]!), values: body.values, children: Object.fromEntries(Object.entries(body.children ?? {}).map(([k, list]) => [k, list.map((c) => c.values)])) });
          }
          return fetch(input, { ...init, headers });
        }) as typeof fetch;
        return new AdminiumAudience({ baseUrl: server.base, publishableKey: doc.publishableKey, publicKeys: doc.publicKeys ?? {}, ...(doc.tables === undefined ? {} : { tables: doc.tables }), receipts: false }, { fetch: fetcher, storage: null });
      };
      const tableId = async (which: Which, ref: string) => {
        const name = (await served(which)).tables?.[ref] ?? ref;
        const schema = ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${db[which]}/schema`));
        return schema.model.tables.find((t) => t.name === name)!.id;
      };
      const data = async (which: Which, ref: string) => `/api/v1/data/${db[which]}/${encodeURIComponent(await tableId(which, ref))}`;
      /** Every row of one of an install's tables, read page by page. */
      const rows = async (which: Which, ref: string): Promise<Row[]> => {
        const at = await data(which, ref);
        const out: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = ok(await staff.get<{ data: Row[] }>(`${at}?limit=200&offset=${String(offset)}`)).data;
          out.push(...page);
          if (page.length < 200) return out;
        }
      };
      const addSample = async (which: Which) => {
        const added = await staff.post<{ jobId?: string }>(`/api/v1/apps/events/sample-data?connectionId=${encodeURIComponent(db[which])}`);
        if (![200, 202].includes(added.status)) throw new Error(`the sample: ${JSON.stringify(added.body).slice(0, 1500)}`);
        // Postgres and MySQL take several minutes over the 4,500 rows and their rules.
        await until(async () => {
          const job = added.body.jobId === undefined ? null : ok(await staff.get<{ data: { status: string; lastError: string | null } }>(`/api/v1/jobs/${encodeURIComponent(added.body.jobId)}`)).data;
          if (job !== null && (job.status === "failed" || job.status === "cancelled")) throw new Error(`the sample: ${String(job.lastError)}`);
          if (job !== null) return job.status === "succeeded" ? true : undefined;
          return ok(await staff.get<{ loaded: boolean }>(`/api/v1/apps/events/sample-data?connectionId=${encodeURIComponent(db[which])}`)).loaded ? true : undefined;
        }, `the sample to be added to ${which}`, 900_000);
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START, { database: `events_multi_${engine}${SUFFIX}`, env: { E2E_EXPERIMENTAL_SITES: "true" } });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        // Two databases of this engine: the server's own and one more (SQLite: two files).
        const connect = async (name: string, dsn: string) => ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine, dsn }), 201).id;
        if (engine === "sqlite") {
          for (const which of ["next", "last"] as const) {
            const file = join(tmpdir(), `events_multi_${which}_${engine}${SUFFIX}-${String(PORT_BASE)}.db`);
            rmSync(file, { force: true });
            writeFileSync(file, "");
            files.push(file);
            db[which] = await connect(named[which], `sqlite:${file}`);
          }
        } else {
          db.next = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
          db.last = await connect(named.last, await makeDatabase(engine as Engine, `events_multi_last_${engine}${SUFFIX}`));
        }
        // Both venues on the last release as it shipped, each with Waveform's sample.
        const released = releasedBundle(LAST_TARBALL);
        expect(released.version).toBe(RELEASED);
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(released.integrity)}`, released.buffer));
        for (const which of ["next", "last"] as const) {
          ok(await staff.patch(`/api/v1/connections/${db[which]}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
          const body = { key: "events", version: RELEASED, connectionId: db[which] };
          const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
          if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
          ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [] }));
          await addSample(which);
        }
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        const apps = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "events");
        for (const which of ["next", "last"] as const) {
          const slug = apps.find((a) => a.connectionName === named[which])?.slug ?? "";
          mount[which] = slug === "" ? "/apps/events/customer/" : `/apps/events/${slug}/customer/`;
        }
        expect(mount.next).not.toBe(mount.last);
        // One venue takes this build; the other stays on the release.
        const build = appBundle({ built: true });
        next = build.version;
        expect(next).not.toBe(RELEASED);
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(build.integrity)}`, build.buffer));
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { key: "events", version: next, connectionId: db.next })).plan;
        expect(plan.installable, JSON.stringify(plan).slice(0, 2000)).toBe(true);
        const updated = ok(
          await staff.post<{ from: string; to: string }>(`/api/v1/apps/events/update?connectionId=${encodeURIComponent(db.next)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true }),
        );
        expect([updated.from, updated.to]).toEqual([RELEASED, next]);
      }, 2_400_000);

      afterAll(async () => {
        await server?.stop();
        for (const file of files) rmSync(file, { force: true });
      });

      it("keeps each venue on its own version, and hands both this build's audience site: why the site asks each config", async () => {
        const apps = ok(await staff.get<{ apps: { key: string; version: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "events");
        expect(apps.map((a) => [a.connectionName, a.version]).sort()).toEqual(
          [
            [named.next, next],
            [named.last, RELEASED],
          ].sort(),
        );
        // The server keeps one build of an app's pages, the newest it has: the venue a release behind is handed this
        // build's site and its skin contract too. So the site may send and read only what each install's own config
        // says its doors take.
        const page = async (which: Which, path: string) => (await fetch(`${server.base}${mount[which]}${path}`)).text();
        const own = await page("next", "");
        for (const which of ["next", "last"] as const) {
          expect(await page(which, ""), which).toBe(own);
          expect((JSON.parse(await page(which, "skin-contract.json")) as Row)["contract"], which).toBe("1.5");
        }
      });

      it("serves each venue's site only what its own install takes, and reads the one behind as its own look", async () => {
        const [nextRefs, lastRefs] = [await refsOf("next"), await refsOf("last")];
        const tables = { next: (await served("next")).tables ?? {}, last: (await served("last")).tables ?? {} };
        for (const [ref, columns] of Object.entries(NEW_SERVED)) {
          const read = (refs: Refs, prefix: string) => new Set(Object.entries(refs).filter(([name]) => name.startsWith(prefix)).flatMap(([, spec]) => spec.expose ?? []));
          const [n, l] = [read(nextRefs, tables.next[ref] ?? ref), read(lastRefs, tables.last[ref] ?? ref)];
          for (const column of columns) {
            expect(n.has(column), `next ${ref}.${column}`).toBe(true);
            expect(l.has(column), `last ${ref}.${column}`).toBe(false);
          }
        }
        // The updated venue's owner sets a line and an accent: its site reads them.
        const settings = await data("next", "settings");
        const row = (await rows("next", "settings"))[0]!;
        ok(await staff.patch(`${settings}/${String(row.id)}`, { values: { tagline: "Live music under the old mill", accent: "#7a2e1f" } }));
        const fresh = await (await doorOn("next")).venue();
        const look = settingsOf(fresh.settings, fresh.logoUrl);
        expect([look.venueName, look.tagline, look.accent, look.logo]).toEqual(["Waveform", "Live music under the old mill", "#7a2e1f", null]);
        // This build's site reads the venue a release behind as its own look, with nothing missing.
        const behind = await (await doorOn("last")).venue();
        for (const column of NEW_SERVED["settings"]!) expect(column in behind.settings, column).toBe(false);
        const old = settingsOf(behind.settings, behind.logoUrl);
        expect([old.venueName, old.logo, old.tagline, old.accent, old.accentDark]).toEqual(["Waveform", null, null, null, null]);
        expect(behind.events.length).toBe(fresh.events.length);
        expect(behind.types.length).toBe(fresh.types.length);
      });

      it("lets the Skin pane write only what each install's row has: the updated venue's look reaches its site, the one behind takes none", async () => {
        const [nextRow, lastRow] = [(await rows("next", "settings"))[0]!, (await rows("last", "settings"))[0]!];
        // The pane's own reading of each row: every column of the theme layer on the updated venue, none on the other.
        expect([...takes(nextRow)].sort()).toEqual(["skin", "tagline", ...THEME_COLUMNS].sort());
        expect([...takes(lastRow)]).toEqual([]);
        const base = draftOf(nextRow);
        const values = saveOf({ ...withSkin(base, "poster"), annText: "Summer passes are on sale", shape: "square" }, base, takes(nextRow));
        expect(Object.keys(values).sort()).toEqual(["announcement_text", "shape", "skin"]);
        const nextSettings = await data("next", "settings");
        ok(await staff.patch(`${nextSettings}/${String(nextRow.id)}`, { values }));
        const s = settingsOf((await (await doorOn("next")).venue()).settings);
        expect([s.skin, announcementOf(s.look)?.text, ownerThemeOf(s.look).shape]).toEqual(["poster", "Summer passes are on sale", "square"]);
        // On the install a release behind the pane writes nothing, a write of the look is refused, and its site reads
        // as its own.
        const old = draftOf(lastRow);
        expect(saveOf({ ...withSkin(old, "poster"), annText: "Summer passes" }, old, takes(lastRow))).toEqual({});
        const refused = await staff.patch(`${await data("last", "settings")}/${String(lastRow.id)}`, { values: { skin: "poster" } });
        expect(refused.status, JSON.stringify(refused.body).slice(0, 300)).toBeGreaterThanOrEqual(400);
        const behind = settingsOf((await (await doorOn("last")).venue()).settings);
        expect([behind.skin, announcementOf(behind.look), ownerThemeOf(behind.look).shape]).toEqual([null, null, null]);
        // The updated venue back as it was: the browser's walk below reads its skin package and its line.
        ok(await staff.patch(`${nextSettings}/${String(nextRow.id)}`, { values: Object.fromEntries(Object.keys(values).map((k) => [k, nextRow[k] ?? null])) }));
      });

      it("keeps legal texts on the updated venue alone: nothing imported, Studio says what is missing, the one behind takes no version", async () => {
        const one = (which: Which) => `?connectionId=${encodeURIComponent(db[which])}`;
        const configs = async (which: Which) => {
          const doc = await served(which);
          return Promise.all([doc.publishableKey, ...Object.values(doc.publicKeys ?? {})].map(async (key) => ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${key}` }).get<{ data: { refs: Refs; legal?: { version: number | null; legalVersion?: Record<string, string> } } }>("/api/v1/public/config")).data));
        };
        // 0.2.7 kept no legal text of its own: the update makes no version, and Studio says all three are needed (the
        // EU's parts show while the switch is unsaid); the business is the venue's own settings.
        const said = ok(await staff.get<{ data: { reads?: boolean; needs?: { missing?: string[]; identityMissing?: boolean } | null } }>(`/api/v1/legal/apps/events${one("next")}`)).data;
        expect([said.reads, [...(said.needs?.missing ?? [])].sort(), said.needs?.identityMissing ?? false]).toEqual([true, ["legal_notice", "privacy", "terms"], false]);
        expect(ok(await staff.get<{ data: { versions: unknown[] } }>(`/api/v1/legal/apps/events/versions${one("next")}`)).data.versions).toEqual([]);
        for (const order of await rows("next", "orders")) expect([order["number"], order["legal_version"] ?? null]).toEqual([order["number"], null]);
        // Published in Studio on the updated venue: its keys name the column on the order's doors; the one behind's none.
        for (const [kind, body] of Object.entries({ legal_notice: "Waveform Venue Ltd", privacy: "We keep your name and e-mail.", terms: "Version one of the venue's terms." })) {
          ok(await staff.put(`/api/v1/legal/apps/events/drafts/${kind}${one("next")}`, { body }));
        }
        expect(ok(await staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/events/publish${one("next")}`, {})).data.number).toBe(1);
        const next = await configs("next");
        expect(next.map((c) => c.legal?.version)).toEqual(next.map(() => 1));
        expect(next.flatMap((c) => Object.values(c.legal?.legalVersion ?? {}))).toContain("legal_version");
        for (const c of await configs("last")) {
          expect(c.legal).toBeUndefined();
          for (const [ref, spec] of Object.entries(c.refs)) expect(spec.writable ?? [], ref).not.toContain("legal_version");
        }
        expect((await (await doorOn("next")).legal()).version).toBe(1);
        expect((await (await doorOn("last")).legal()).version).toBeNull();
      }, 300_000);

      it("sells tickets through this build's site on both, sending only what each install's doors take", async () => {
        for (const which of ["next", "last"] as const) {
          const aud = await doorOn(which);
          const venue = await aud.venue();
          const neon = venue.events.find((e) => e["name"] === "Neon Circuit")!;
          const standard = venue.types.find((t) => t["event_id"] === neon.id && t["name"] === "Standard")!;
          const email = `two.${which}.${engine}@waveform.test`;
          const body = { values: { event_id: neon.id, room_id: neon["room_id"], buyer_name: "Two Venues", email, language: "en-US" }, tickets: [{ ticket_type_id: standard.id }] };
          const total = Number((await aud.quote(body)).data["total"]);
          expect(total, which).toBe(28);
          // The page showed version 1 (the updated venue's): sent only where the install takes it.
          const made = await aud.buy({ ...body, expect: { total }, legalVersion: 1 }, `two-${which}-${engine}`.padEnd(43, "k"));
          const held = await aud.order();
          await aud.nameTicket(held.tickets[0]!.id, "Two Venues");
          await aud.updateOrder({ opt_in: false, legalVersion: 1 });
          expect((await aud.choose("door"))["status"], which).toBe("door");
          const order = ok(await staff.get<{ data: Row }>(`${await data(which, "orders")}/${String(made.data.id)}`)).data;
          expect([order["email"], order["status"]], which).toEqual([email, "door"]);
          if (which === "next") {
            expect(String(order["legal_version"]), which).toMatch(/^lgv_[0-9a-z]{26}$/i);
            expect(order["terms_accepted_at"], which).toBeTruthy();
          } else {
            expect("legal_version" in order, which).toBe(false);
          }
        }
        // Every create to the updated venue carried "1"; nothing sent to the one behind named a version.
        // (A create carries its retry key; the price's dry run before it none, and no version.)
        const creates = sent.filter((s) => s.which === "next" && s.ref.includes("orders") && "client_key" in s.values);
        expect(creates.length).toBeGreaterThan(0);
        for (const write of creates) expect(write.values["legal_version"]).toBe("1");
        for (const write of sent.filter((s) => s.which === "last")) expect(write.values).not.toHaveProperty("legal_version");
        // What the site sent each install is what that install's own doors let a browser write.
        for (const which of ["next", "last"] as const) {
          const refs = await refsOf(which);
          const mine = sent.filter((s) => s.which === which);
          expect(mine.length, which).toBeGreaterThan(2);
          for (const write of mine) {
            for (const column of Object.keys(write.values)) expect(refs[write.ref]?.writable ?? [], `${which} ${write.ref} ${column}`).toContain(column);
            for (const [child, list] of Object.entries(write.children)) {
              const writable = refs[write.ref]?.children?.[child]?.writable;
              if (writable === undefined) continue;
              for (const values of list) for (const column of Object.keys(values)) expect(writable, `${which} ${write.ref} ${child}.${column}`).toContain(column);
            }
          }
        }
        // Each venue's order is in its own database only.
        const holds = async (which: Which, email: string) => (await rows(which, "orders")).filter((o) => o["email"] === email).length;
        expect([await holds("next", `two.next.${engine}@waveform.test`), await holds("next", `two.last.${engine}@waveform.test`)]).toEqual([1, 0]);
        expect([await holds("last", `two.last.${engine}@waveform.test`), await holds("last", `two.next.${engine}@waveform.test`)]).toEqual([1, 0]);
      }, 300_000);

      it("hands a venue's own skin only to the install whose build speaks its contract", async () => {
        const rename = (key: string, name: string) => (files: Record<string, Buffer>) => {
          for (const [path, field] of [["manifest.json", "key"], ["skin.json", "name"]] as const) {
            const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Row;
            doc[field] = field === "key" ? key : name;
            if (path === "manifest.json") doc["name"] = name;
            files[path] = Buffer.from(JSON.stringify(doc));
          }
        };
        for (const [which, key] of [
          ["next", "local-next-skin"],
          ["last", "local-last-skin"],
        ] as const) {
          const skin = skinBundle("skins/fernlight", rename(key, which));
          ok(await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(skin.integrity)}`, skin.buffer));
          const attached = await staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["events"], connectionId: db[which] });
          if (which === "next") ok(attached);
          // The release speaks no contract: refused at attach, or attached and never handed out.
          if (which === "last") console.info(`[two installs, ${engine}] a skin attached to ${RELEASED}: ${String(attached.status)} ${JSON.stringify(attached.body).slice(0, 300)}`);
          if (which === "last" && attached.status === 422) {
            expect(JSON.stringify(attached.body)).toContain("SKIN_CONTRACT");
            continue;
          }
          const state = ok(await staff.get<{ shops: { wears: boolean }[] }>(`/api/v1/add-ons/${key}/skin`));
          expect(state.shops[0]?.wears, which).toBe(which === "next");
        }
        expect((await served("next")).skin?.key).toBe("local-next-skin");
        expect((await served("last")).skin).toBeUndefined();
      }, 120_000);

      it("names Landing pages only where they are attached: the venue behind serves none, and its site asks for none", async () => {
        // The Landing pages add-on on the updated venue's database alone, attached to its install, and a live page there.
        const pages = addOnBundle("pages");
        const upload = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(pages.integrity)}`, pages.buffer);
        expect([200, 201], JSON.stringify(upload.body).slice(0, 800)).toContain(upload.status);
        ok(await staff.post("/api/v1/add-ons", { key: pages.key, version: pages.version, attachTo: ["events"], connectionId: db.next }));
        ok(await staff.put("/api/v1/privacy/notice", { businessName: "Waveform", noticeUrl: "https://waveform.example/privacy" }));
        const schema = JSON.stringify(ok(await staff.get<unknown>(`/api/v1/connections/${db.next}/schema`)));
        const table = [...new Set([...schema.matchAll(/"([a-z0-9_]*pages)"/g)].map((m) => m[1]!))].find((name) => !name.startsWith("events_") && !name.startsWith("adminium")) ?? "";
        expect(table, schema.slice(0, 800)).not.toBe("");
        const story = { v: 1, title: "Our story", description: "How Waveform began.", blocks: [{ id: "h", kind: "hero", heading: "Our story", text: "Two rooms of live music." }] };
        const added = ok(await staff.post<{ data: Row }>(`/api/v1/data/${db.next}/${table}`, { values: { name: "Our story", slug: "our-story", language: "en-US", draft: JSON.stringify(story) } }), 201).data;
        ok(await staff.patch(`/api/v1/data/${db.next}/${table}/${String(added.id)}`, { values: { state: "live", published: JSON.stringify(story), published_at: "2026-07-14 09:00:00" }, from: "draft" }));
        // Only the updated venue's config names pages, and only asked in the site format (as this build asks); the one
        // behind names none either way, and has no pages folder to read.
        const asked = async (which: Which, pages: boolean) => ok(await new Caller(server.base).get<{ pages?: { base: string; list: string } }>(`${mount[which]}surface-config.json${pages ? "?pages=2" : ""}`));
        const nextConfig = await asked("next", true);
        expect(nextConfig.pages).toEqual({ base: `${mount.next}_pages/`, list: `${mount.next}_pages/index.json?v=2` });
        expect((await asked("next", false)).pages, "asked as 0.2.7's build asks").toBeUndefined();
        expect([(await asked("last", true)).pages, (await asked("last", false)).pages]).toEqual([undefined, undefined]);
        const list = ok(await new Caller(server.base).get<{ pages: { address: string }[] }>(nextConfig.pages!.list));
        expect(list.pages.map((p) => p.address)).toEqual(["our-story"]);
        const live = await fetch(`${server.base}${mount.next}_pages/our-story?v=2`);
        expect(live.status).toBe(200);
        expect(((await live.json()) as { v?: unknown }).v).toBe(2);
        expect((await fetch(`${server.base}${mount.next}_pages/our-story`)).status, "read as 0.2.7's build reads it").toBe(404);
        for (const path of ["_pages/our-story", "_pages/our-story?v=2"]) expect((await fetch(`${server.base}${mount.last}${path}`)).status, path).not.toBe(200);
        // In a browser, this build's site on the venue behind names no page, reads no pages folder, and its
        // `/pages/our-story` is its own not-found page; the updated venue's draws the page.
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          page.setDefaultTimeout(45_000);
          const asked: string[] = [];
          page.on("request", (r) => asked.push(new URL(r.url()).pathname));
          await page.goto(`${server.base}${mount.last}pages/our-story`);
          await page.waitForSelector(`main#wv-main h1:has-text("This page doesn't exist")`, { timeout: 30_000 });
          expect(await page.locator('[data-slot="header"] nav button', { hasText: "Our story" }).count()).toBe(0);
          expect(asked.filter((path) => path.includes("/_pages/"))).toEqual([]);
          await page.goto(`${server.base}${mount.next}pages/our-story`);
          await page.waitForSelector("main#wv-main .kit-page h1", { timeout: 30_000 });
          expect(await page.locator("main#wv-main .kit-page h1").textContent()).toBe("Our story");
          expect(await page.locator("main#wv-main .kit-page").getAttribute("data-format")).toBe("2");
        } finally {
          await browser.close();
        }
      }, 300_000);

      it("opens the settings on every surface only for the updated venue, and serves neither venue a gate", async () => {
        const tables = { next: (await served("next")).tables ?? {}, last: (await served("last")).tables ?? {} };
        const [nextRefs, lastRefs] = [await refsOf("next"), await refsOf("last")];
        // The public settings read: open on every surface where this build's manifest is installed, as 0.2.7 kept it on the other.
        expect(nextRefs[tables.next["settings"] ?? "settings"]?.everySurface, "next settings").toBe(true);
        expect(lastRefs[tables.last["settings"] ?? "settings"]?.everySurface, "last settings").toBeUndefined();
        for (const which of ["next", "last"] as const) {
          // Each install is served its one surface, open to all: the site draws no gate.
          const doc = (await served(which)) as Served & { surface?: unknown };
          expect(surfaceOf(doc.surface) ?? { open: true, audience: "open" }, which).toMatchObject({ open: true, audience: "open" });
        }
        // This build's site hears no refusal for a surface's reason on either venue: nothing is read as none.
        for (const which of ["next", "last"] as const) {
          const heard: string[] = [];
          const doc = await served(which);
          const door = new AdminiumAudience({ baseUrl: server.base, publishableKey: doc.publishableKey, publicKeys: doc.publicKeys ?? {}, ...(doc.tables === undefined ? {} : { tables: doc.tables }) }, { storage: null, ears: { refused: (gate) => heard.push(gate) }, fetch: ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers).entries()), origin: server.base } })) as typeof fetch });
          const venue = await door.venue();
          expect([heard, venue.events.length > 0, venue.settings["venue_name"]], which).toEqual([[], true, "Waveform"]);
        }
      });

      it("draws both in a real browser with no error: the one behind in its own look, the updated one in its skin", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          page.setDefaultTimeout(45_000);
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          await page.goto(`${server.base}${mount.last}`);
          await page.waitForSelector("[data-wv-root] header", { timeout: 30_000 });
          await page.waitForSelector("main#wv-main h1, main#wv-main h2", { timeout: 30_000 });
          expect(await page.locator("[data-wv-root] header").innerText()).toContain("Waveform");
          expect(await page.locator('[data-brand="tagline"]').count()).toBe(0);
          expect(await page.getAttribute("html", "data-kit-skin")).toBeNull();
          // No gate: the venue behind draws What's on as it always did.
          expect(await page.locator(".wv-gate").count()).toBe(0);
          await page.goto(`${server.base}${mount.next}`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 30_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-next-skin");
          // The header draws before the venue has answered; its owner's line arrives with the venue.
          await page.locator('[data-kit-slot="header"]', { hasText: "Live music under the old mill" }).waitFor({ timeout: 30_000 });
          expect(await page.locator('[data-kit-slot="header"]').textContent()).toContain("Waveform");
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 300_000);
    });
  });
});
