/**
 * The review e-mails and who may touch a review, as the manifest says them: the request at 10:00 the day after the
 * show and one reminder four days on, heard when a check-in that opens the order's asking is made, both behind the
 * venue's switch and the Reviews feature, dropped once the order is no longer to be asked or is reviewed; in every
 * language the stars as links, the write button, the stop link with words for a mail that has none, the "alike" line
 * only while the site shows reviews, the postal address in the footer; no template asks for the two links the engine
 * fills. And the columns: decided by the server, said at the sale, the buyer's own no.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { buildManifest } from "./build.ts";
import { LOCALES } from "./labels.ts";
import { REVIEW_KINDS, REVIEW_REMINDER_DAYS } from "./outbox.ts";
import { BUYERS_OWN, REVIEW_SETTINGS, SAID_AT_SALE } from "./roles.ts";

const manifest = buildManifest() as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const template = (kind: string) => manifest.emailTemplates.find((t: { key: string }) => t.key === `events-${kind}`);
const producer = (kind: string) => manifest.outbox.producers.find((p: { kind: string }) => p.kind === kind);
const role = (key: string) => manifest.roles.find((r: { key: string }) => r.key === key);
const table = (ref: string) => manifest.requiredSchema.tables.find((t: { ref: string }) => t.ref === ref);
const column = (tableRef: string, ref: string) => table(tableRef).columns.find((c: { ref: string }) => c.ref === ref);

describe("the review e-mails' producers", () => {
  it.each([
    ["review-request", 1],
    ["review-reminder", 1 + REVIEW_REMINDER_DAYS],
  ])("%s goes at 10:00 on day %i after the show, heard on the check-in that opens the asking, behind the switch and the feature", (kind, days) => {
    const p = producer(kind);
    expect(p.gate).toEqual({ feature: "reviews", setting: { table: "settings", column: "reviews_on" } });
    // A check-in being made: the trigger hears no computed column move. Only the order's first scan opens it.
    expect(p.onCreate).toEqual({ table: "check_ins", via: "order_id", where: { column: "opens", eq: 1 } });
    // The show's end, as the order keeps it: the engine reads `due` on the order the check-in links.
    expect(p.due).toEqual({ date: "ends_at", days, at: "10:00" });
    // One a spell of coming: a first scan undone and made again asks again, never twice for the same spell.
    expect([p.repeatBy, p.supersede, p.link]).toEqual(["came_spell", "review", "order_id"]);
    expect(p.dropWhen).toEqual([
      { column: "review_ask", eq: 0, reason: "no-longer-needed" },
      { column: "reviewed_at", isNull: false, reason: "no-longer-needed" },
    ]);
  });

  it("names the review links' kinds, the page they open and the purpose a stop link stops", () => {
    expect(manifest.outbox.reviewLinks).toEqual({ kinds: [...REVIEW_KINDS], link: "order", page: "/review" });
    for (const kind of REVIEW_KINDS) expect(manifest.outbox.purposes[kind]).toBe("surveys");
  });

  it("reviews the show, from an order that may be asked, as the buyer, its own link only for a proved order", () => {
    expect(table("orders").review).toEqual({
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "event_id", name: ["event_id", "name"] },
      when: { path: ["review_ask"], in: [1] },
      person: ["customer_id"],
      proved: ["customer_proved"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
      publish: { mode: { table: "settings", column: "reviews_publish" }, site: { table: "settings", column: "reviews_public" } },
    });
    expect(manifest.addOns.suggests.find((s: { key: string }) => s.key === "forms")).toMatchObject({ range: "^1.0.34", checked: true });
    expect(manifest.addOns.features.find((f: { id: string }) => f.id === "reviews")).toMatchObject({ requires: ["forms"] });
    expect(manifest.frontends.find((f: { side: string }) => f.side === "customer").routes).toMatchObject({ reviews: "/reviews", review: "/review" });
  });
});

describe.each(LOCALES)("the review e-mails in %s", (tag) => {
  it.each(REVIEW_KINDS)("%s: stars that open the page with that star, the button, the stop link or words to write, the address", (kind) => {
    const t = template(kind);
    expect(t).toBeDefined();
    const mail = t.locales[tag];
    const block = (id: string) => mail.blocks.find((b: { id: string }) => b.id === id);
    expect(block("stars").data.links.map((l: { url: string }) => l.url)).toEqual([1, 2, 3, 4, 5].map((n) => `{{reviewLink}}&star=${String(n)}`));
    expect(block("stars").data.links.map((l: { label: string }) => (l.label.match(/★/g) ?? []).length)).toEqual([1, 2, 3, 4, 5]);
    expect(block("write")).toMatchObject({ block: "email.button", data: { url: "{{reviewLink}}" } });
    expect(block("stop")).toMatchObject({ block: "email.social", showWhen: { var: "stopLink" }, data: { links: [{ url: "{{stopLink}}" }] } });
    const note = block("stop-note");
    expect(note).toMatchObject({ block: "email.text", showWhen: { var: "stopLink" } });
    // No stop link (a buyer the venue keeps no people row for): the words to write instead.
    expect(note.otherwise).toContain("{{practice.contact_email}}");
    expect(block("alike").data.onlyWith).toBe("practice.reviews_shown");
    expect(mail.subject).toContain("{{order.event.name}}");
    expect(mail.footer).toContain("{{legal.business.address|}}");
    // The engine fills these two: a template that asked for them would be refused.
    expect(t.vars).not.toContain("reviewLink");
    expect(t.vars).not.toContain("stopLink");
    expect(JSON.stringify(mail)).not.toMatch(/\{\{(?!reviewLink|stopLink|appName|legal\.|order\.|practice\.)/);
  });

  it("asks once and reminds once, in other words", () => {
    expect(template("review-request").locales[tag].subject).not.toBe(template("review-reminder").locales[tag].subject);
  });
});

describe("the review columns", () => {
  const orders = (key: string) => role(key).limits.orders as { writable?: string[]; creatable?: string[] };

  it("name the opening check-in's moment with no filter: an update adds `opens` as a column that may be empty", () => {
    // Adminium refuses a total filtered by a column that may be empty, and an update adds every new column that way.
    // The newest check-in read by `opens` is the newest opening one: 1 outranks 0, and of two the greater key wins.
    // Its moment, not its key: SQLite gives a deleted row's key to the next row, so a scan undone and made again would
    // repeat the key the request was asked for.
    expect(column("orders", "came_spell").rules.rollup).toEqual({ from: "check_ins", via: "order_id", latest: { of: "scanned_at", by: "opens" } });
    expect([column("orders", "came_spell").type, column("orders", "came_spell").nullable, column("check_ins", "scanned_at").type]).toEqual(["timestamptz", true, "timestamptz"]);
    expect(column("check_ins", "opens").default).toBe(0);
  });

  it("are the server's to decide, but for the tick the box office sets at the sale and the buyer's own no", () => {
    for (const ref of ["made_via", "review_ask_from", "customer_proved", "reviewed_at", "review_ask", "review_may", "came", "came_spell"]) {
      for (const key of ["box-office", "box-office-manager", "door"]) {
        expect(orders(key).writable ?? [], `${key} ${ref}`).not.toContain(ref);
        expect(orders(key).creatable ?? [], `${key} ${ref}`).not.toContain(ref);
      }
    }
    expect(SAID_AT_SALE).toEqual(["told_reviews"]);
    for (const key of ["box-office", "box-office-manager"]) {
      expect(orders(key).creatable).toContain("told_reviews");
      expect(orders(key).writable).not.toContain("told_reviews");
      expect(orders(key).writable).not.toContain("no_review_request");
    }
    expect(BUYERS_OWN).toEqual(["no_review_request"]);
    const linkEntry = manifest.publicAccess.find((e: { table: string; key?: string }) => e.table === "orders" && e.key === "link");
    expect(linkEntry.writable).toContain("no_review_request");
  });

  it("stamp who made the order, the asking's start at the create, and the settings' defaults", () => {
    expect(column("orders", "made_via").rules.stamp).toEqual({ set: { byOrigin: { public: "online", staff: "staff" } }, on: "create", strict: true });
    expect(column("orders", "review_ask_from").rules.stamp).toEqual({ set: "now", on: "create", strict: true });
    expect(column("orders", "review_ask_from").default).toBeUndefined();
    expect(column("orders", "customer_proved")).toMatchObject({ type: "bool", nullable: true });
    // The columns' defaults are what an updated venue reads: asking off, every review checked first, the note to come.
    expect(column("settings", "reviews_on").default).toBe(false);
    expect(column("settings", "reviews_public").default).toBe(true);
    expect(column("settings", "reviews_publish")).toMatchObject({ type: "enum", enum: ["check", "hold", "open"], default: "check" });
    expect(column("settings", "reviews_publish_asked")).toMatchObject({ type: "bool", default: false });
    expect(column("settings", "reviews_public_since").rules.stamp).toMatchObject({ on: { column: "reviews_public", values: [true] } });
    // A check-in opens the asking only while its order may be asked and has not come yet: not nullable, so the
    // producer's `where` reads it on every engine.
    expect(column("check_ins", "opens")).toMatchObject({ type: "int", default: 0 });
    expect(column("check_ins", "opens").nullable).toBeUndefined();
  });

  it("seed a new install's settings row: asking on, published at once but held when flagged, and nothing of the owner's", () => {
    expect(manifest.seeds).toEqual([{ table: "settings", rows: [{ reviews_on: true, reviews_publish: "hold", reviews_publish_asked: true }] }]);
    // Every column the seed leaves out has a default or may be empty, so the row goes in on every engine.
    const settings = manifest.requiredSchema.tables.find((t: { ref: string }) => t.ref === "settings");
    const bare = settings.columns.filter((c: { ref: string; role?: string; nullable?: boolean; default?: unknown; rules?: { formula?: unknown } }) => c.role !== "pk" && c.nullable !== true && c.default === undefined && c.rules?.formula === undefined);
    expect(bare.map((c: { ref: string }) => c.ref)).toEqual([]);
    for (const ref of ["venue_name", "address", "contact_email"]) expect(column("settings", ref).nullable).toBe(true);
    // The sample's row fills the owner's columns of that row, and goes again with the sample.
    const sample = JSON.parse(readFileSync(new URL("../../seeds/events.sample.json", import.meta.url), "utf8")) as { tables: { ref: string; rows: Record<string, unknown>[] }[] };
    expect(sample.tables.find((t) => t.ref === "settings")?.rows[0]).toMatchObject({ "@onlyIfEmpty": true, "@fillEmpty": true });
  });

  it("let only the box office manager read and move reviews, and set the review settings", () => {
    const grants = (key: string) => (role(key).tables ?? []).filter((t: { addOn?: string }) => t.addOn === "forms");
    expect(grants("box-office")).toEqual([]);
    expect(grants("door")).toEqual([]);
    expect(grants("box-office-manager")).toEqual([
      { addOn: "forms", table: "reviews", actions: ["read", "update"], limit: { writable: ["state", "hide_reason", "reply"] } },
      { addOn: "forms", table: "review_totals", actions: ["read"] },
    ]);
    const boxSettings = role("box-office").limits.settings.writable as string[];
    for (const ref of [...REVIEW_SETTINGS, "reviews_public_since"]) expect(boxSettings).not.toContain(ref);
  });

  it("never asks a free order, an order with no buyer, one made before the update, or one whose buyer said no", () => {
    const may = column("orders", "review_may").rules.formula;
    const text = JSON.stringify(may);
    for (const part of ['{"isNull":"review_ask_from"}', '{"isNull":"customer_id"}', '{"eq":["no_review_request",true]}', '{"gt":[{"coalesce":["total",0]},0]}', '{"eq":["made_via","online"]}', '{"eq":["told_reviews",true]}']) expect(text).toContain(part);
    expect(column("orders", "review_ask").rules.formula).toEqual({ if: [{ and: [{ eq: ["review_may", 1] }, { gte: [{ coalesce: ["came", 0] }, 1] }] }, 1, 0] });
  });
});

describe("the pages' forms", () => {
  // Adminium refuses a whole install over one form past its limits: a field's help is at most 200 characters, its
  // label at most 80, and a form has one to twelve sections with no column twice.
  it("keep inside Adminium's limits, the box office's read-out line included", () => {
    const pages = (buildManifest() as { pages: { ref: string; config?: { form?: { sections: { fields: { column?: string; help?: string; label?: string }[] }[] } } }[] }).pages;
    for (const page of pages) {
      const form = page.config?.form;
      if (form === undefined) continue;
      expect(form.sections.length, page.ref).toBeGreaterThanOrEqual(1);
      expect(form.sections.length, page.ref).toBeLessThanOrEqual(12);
      const columns = form.sections.flatMap((s) => s.fields.map((f) => f.column).filter((c) => c !== undefined));
      expect(new Set(columns).size, page.ref).toBe(columns.length);
      for (const field of form.sections.flatMap((s) => s.fields)) {
        expect((field.help ?? "").trim().length, `${page.ref} ${String(field.column)}`).toBeLessThanOrEqual(200);
        expect((field.label ?? "").trim().length, `${page.ref} ${String(field.column)}`).toBeLessThanOrEqual(80);
      }
    }
    const orders = pages.find((p) => p.ref === "events-orders")!.config!.form!.sections.flatMap((s) => s.fields);
    expect(orders.find((f) => f.column === "told_reviews")?.help).toMatch(/^Read it out first: .+ Then tick it\.$/);
  });
});
