/**
 * The legal texts in the manifest: the kinds the audience site shows (a legal notice and a privacy notice wherever the
 * venue is, the terms only while the EU's consumer parts show), the EU switch the venue keeps, the business read from
 * the venue's own settings while Studio names none, nothing to import (0.2.7 kept no legal text), the version an order
 * was placed under kept by Adminium on every door a buyer orders or presses "Order and pay" through, "Cancel a
 * contract" from the legal kit, and the venue's own texts written by its box office manager alone. Product research,
 * not legal advice.
 */
import { euOnFormula } from "@adminiumjs/legal-kit";
import { RECEIPT_DAILY_CAP, withdrawEntry } from "@adminiumjs/legal-kit/manifest";
import { describe, expect, it } from "vitest";

import { NO_WITHDRAWAL } from "../legal/texts.ts";
import { buildManifest, LEGAL } from "./build.ts";
import { mustCarry } from "./emails.ts";
import { KINDS } from "./outbox.ts";
import { ROLES } from "./roles.ts";
import { TABLES } from "./tables.ts";

const manifest = buildManifest() as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const table = (ref: string) => TABLES.find((t) => t.ref === ref)!;
const column = (ref: string, col: string) => table(ref).columns.find((c) => c.ref === col) as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
const access = manifest["publicAccess"] as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("the legal texts in the manifest", () => {
  it("shows a legal notice and a privacy notice wherever the venue is, the terms only in the EU, and no withdrawal text to write", () => {
    expect(manifest["legal"]).toEqual(LEGAL);
    expect(LEGAL.kinds).toEqual(["legal_notice", "privacy", "terms"]);
    // Owner 2026-12-04: the terms are needed while the site shows the EU's consumer parts.
    expect(LEGAL.whenEu).toEqual(["terms"]);
    expect(LEGAL.eu).toEqual({ table: "settings", column: "eu_on" });
  });

  it("keeps the EU switch the legal kit's way: the owner's yes or no, unsaid showing the parts (the venue keeps no country)", () => {
    expect(column("settings", "sells_eu")).toMatchObject({ type: "bool", nullable: true });
    expect(column("settings", "sells_eu")).not.toHaveProperty("default");
    expect(column("settings", "eu_on")).toMatchObject({ type: "int", nullable: true, rules: { personal: false, formula: euOnFormula({ switch: "sells_eu", country: null }) } });
    // The site reads the owner's answer and works the rule out itself (an install that serves none reads as on): a
    // worked-out `eu_on` is empty both for "no" and before the row's first write after the update.
    const site = access.find((e) => e["table"] === "settings" && e["key"] === undefined && e["level"] === undefined)!;
    expect(site["select"]).toContain("sells_eu");
    expect(site["select"]).not.toContain("eu_on");
  });

  it("names the business from the venue's own settings, every column one the settings have", () => {
    const refs = table("settings").columns.map((c) => c.ref);
    const { table: from, name, address, email } = LEGAL.identity;
    expect(from).toBe("settings");
    for (const ref of [name, ...address, email]) expect(refs).toContain(ref);
  });

  it("imports nothing: 0.2.7 kept no legal text in its settings (its Good to know is the venue's house rules)", () => {
    expect(manifest["legal"]).not.toHaveProperty("import");
    const texts = table("settings").columns.map((c) => c.ref).filter((ref) => /terms|privacy|legal|imprint|withdraw/.test(ref));
    expect(texts).toEqual([]);
  });

  it("keeps the version an order was placed under, with when it was accepted and whether it was assumed", () => {
    expect(column("orders", "legal_version")).toMatchObject({ type: "text", nullable: true, maxLength: 30, rules: { personal: false, legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } });
    expect(column("orders", "terms_accepted_at")).toMatchObject({ type: "timestamptz", nullable: true });
    expect(column("orders", "legal_assumed")).toMatchObject({ type: "bool", nullable: true });
    expect(column("orders", "legal_assumed")).not.toHaveProperty("default");
  });

  it("lets every door a buyer orders or presses a contract button through send the version, and none of the other two", () => {
    const orders = access.filter((e) => e["table"] === "orders");
    const naming = orders.filter((e) => ((e["writable"] ?? []) as string[]).includes("legal_version"));
    // The hold (create), "Order and pay" signed in and by the order's own link, and the transfer's confirm page.
    expect(naming.map((e) => [e["key"] ?? "customer", e["methods"]])).toEqual([
      ["customer", ["GET", "PATCH"]],
      ["customer", ["POST"]],
      ["link", ["GET", "PATCH"]],
      ["confirm", ["GET", "PATCH"]],
    ]);
    expect(naming).toHaveLength(orders.length);
    for (const door of orders) {
      expect(door["writable"] ?? []).not.toContain("terms_accepted_at");
      expect(door["writable"] ?? []).not.toContain("legal_assumed");
    }
  });

  it("gives the venue's own texts to its box office manager alone", () => {
    for (const role of ROLES) expect([role.key, role.permissions.includes("legal:@:edit")]).toEqual([role.key, role.key === "box-office-manager"]);
  });
});

describe("Cancel a contract", () => {
  it("takes the legal kit's table, kept for the contract's time, and its entry on every surface", () => {
    expect(table("withdrawals").keep).toEqual({ law: "contract" });
    expect(column("withdrawals", "order_id")).toMatchObject({ type: "fk", references: "orders" });
    expect(access.filter((e) => e["table"] === "withdrawals")).toEqual([withdrawEntry()]);
    expect(withdrawEntry()).toMatchObject({ everySurface: true, humanCheck: true, methods: ["POST"] });
  });

  it("sends the legal kit's receipt at once, capped a day, through the outbox's link to the declaration", () => {
    const outbox = manifest["outbox"] as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(outbox["links"]["withdrawal"]).toBe("withdrawal_id");
    expect(column("messages", "withdrawal_id")).toMatchObject({ type: "fk", references: "withdrawals" });
    // A receipt past the day's cap waits, held: the outbox's status offers it.
    expect(column("messages", "status")!["enum"]).toContain("held");
    const producer = (outbox["producers"] as Record<string, unknown>[]).find((p) => p["kind"] === "withdrawal-receipt")!;
    expect(producer).toMatchObject({ link: "withdrawal_id", onCreate: { table: "withdrawals" }, dailyCap: RECEIPT_DAILY_CAP });
    expect(outbox["kinds"]["withdrawal-receipt"]).toBe("events-withdrawal-receipt");
    const template = (manifest["emailTemplates"] as { key: string; locales: Record<string, { footer: string; blocks: unknown[] }> }[]).find((t) => t.key === "events-withdrawal-receipt")!;
    expect(Object.keys(template.locales).sort()).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
    // No link at all: a closed surface never stops it.
    expect(JSON.stringify(template)).not.toContain("email.button");
  });

  it("stays within Adminium's 64 templates (0.3.99): the friend's reminder the evening before shares the one at noon", () => {
    const templates = manifest["emailTemplates"] as { key: string }[];
    expect(templates.length).toBeLessThanOrEqual(64);
    const outbox = manifest["outbox"] as { kinds: Record<string, string> };
    expect(outbox.kinds["tomorrow-holder"]).toBe("events-tonight-holder");
    // Every kind has a template; every template a kind.
    const keys = new Set(templates.map((t) => t.key));
    for (const kind of [...KINDS, "withdrawal-receipt"]) expect([kind, keys.has(outbox.kinds[kind]!)]).toEqual([kind, true]);
    expect(new Set(Object.values(outbox.kinds))).toEqual(keys);
  });
});

describe("the order e-mails", () => {
  type Tpl = { key: string; mustCarry?: string[]; locales: Record<string, { blocks: { id: string; data: Record<string, unknown>; showWhen?: { var: string } }[]; footer: string }> };
  const templates = manifest["emailTemplates"] as Tpl[];

  it("name the venue as Adminium keeps it for this install in every footer, never another's", () => {
    for (const t of templates) for (const [tag, locale] of Object.entries(t.locales)) expect(locale.footer, `${t.key} ${tag}`).toContain("{{appName}} · {{legal.business.address|}} · {{legal.business.email|}}");
  });

  it("print in each confirmation the terms its order was placed under, the law's lines, the version and its acceptance, kept in an edited copy", () => {
    const confirmations = templates.filter((t) => t.mustCarry !== undefined).map((t) => t.key);
    expect(confirmations).toEqual(["events-tickets", "events-tickets-paid", "events-tickets-online", "events-transfer-waiting"]);
    for (const t of templates) {
      for (const [tag, locale] of Object.entries(t.locales)) {
        const ids = locale.blocks.map((b) => b.id);
        if (!confirmations.includes(t.key)) {
          expect(ids, t.key).not.toContain("terms");
          continue;
        }
        expect(t.mustCarry).toEqual(mustCarry("en-US"));
        for (const id of t.mustCarry!) expect(ids, `${t.key} ${tag}`).toContain(id);
        const block = (id: string) => locale.blocks.find((b) => b.id === id)!;
        // "Keep this e-mail" under the heading: the course's words for an order that keeps the right, else the others.
        expect(ids.slice(0, 3)).toEqual(["heading", "keep-it", "keep-it-no-withdrawal"]);
        expect(block("keep-it").data["onlyWith"]).toBe("order.withdrawal_right");
        expect(block("keep-it-no-withdrawal").data["onlyWith"]).toBe("order.no_withdrawal");
        expect(block("terms").data).toEqual({ paras: ["{{order.legal.terms}}"], onlyWith: "order.legal.terms" });
        expect(block("no-withdrawal").data).toEqual({ paras: [NO_WITHDRAWAL[tag as keyof typeof NO_WITHDRAWAL]], onlyWith: "order.no_withdrawal" });
        expect(block("legal-version").showWhen).toEqual({ var: "order.legal.version" });
        expect(JSON.stringify(block("legal-version").data)).toContain("{{order.legal.version}}");
        expect(block("legal-accepted").showWhen).toEqual({ var: "order.legal.accepted_at" });
        // The legal parts come after the order's tickets; the model form names the business Adminium keeps.
        expect(ids.indexOf("terms")).toBeGreaterThan(ids.indexOf("body"));
        expect(JSON.stringify(block("form").data)).toContain("{{legal.business.address|}}");
      }
    }
  });
});
