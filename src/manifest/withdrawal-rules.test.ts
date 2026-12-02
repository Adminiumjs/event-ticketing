/**
 * The order's withdrawal right and the early-start ask, worked out as Adminium works them out (the formulas the
 * manifest carries, run through the same exact evaluator the demo uses): who carries the 14-day right, when the buyer
 * must ask for the early start, and which line the e-mails print.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { workOut, type Formula } from "../data/sampleRows.ts";

type Json = Record<string, unknown>;
const manifest = JSON.parse(readFileSync(fileURLToPath(new URL("../../manifest.json", import.meta.url)), "utf8")) as Json;
const orders = (manifest["requiredSchema"] as { tables: Json[] }).tables.find((t) => t["ref"] === "orders")!;
const formula = (ref: string) => (((orders["columns"] as Json[]).find((c) => c["ref"] === ref)!["rules"] as Json)["formula"]) as Formula;

const HOUR = 3_600_000;
const AT = Date.parse("2026-07-28T16:30:00Z");
/** An order's worked columns, in the order Adminium works them out. */
function work(row: Json): Json {
  const out: Json = { ...row };
  for (const ref of ["withdrawal_right", "no_withdrawal", "early_start_needed", "early_start_missing", "early_start_record"]) out[ref] = workOut(formula(ref), out, 0);
  return out;
}
const order = (over: Json = {}): Json => ({
  training: false,
  total: "45.00",
  channel: "online",
  waitlist_id: null,
  offer_until: null,
  created_at: new Date(AT).toISOString(),
  doors_at: new Date(AT + 11 * 24 * HOUR).toISOString(),
  early_start: false,
  ...over,
});

describe("the withdrawal right an order carries", () => {
  it("is none for a priced show on a set date: the e-mail prints the line", () => {
    expect(work(order())).toMatchObject({ withdrawal_right: null, no_withdrawal: 1, early_start_needed: 0, early_start_missing: 0 });
  });

  it("is the 14-day right for a priced course bought online, and asks for the early start inside the period", () => {
    const course = work(order({ training: true }));
    expect(course).toMatchObject({ withdrawal_right: 1, no_withdrawal: null, early_start_needed: 1, early_start_missing: 1, early_start_record: null });
    expect(work(order({ training: true, early_start: true }))).toMatchObject({ early_start_missing: 0, early_start_record: 1 });
  });

  it("counts the period to the end of its 14th day: doors 15 days and an hour on need no ask, doors at 14 days and 23 hours do", () => {
    expect(work(order({ training: true, doors_at: new Date(AT + (14 * 24 + 23) * HOUR).toISOString() }))["early_start_needed"]).toBe(1);
    expect(work(order({ training: true, doors_at: new Date(AT + (15 * 24 + 1) * HOUR).toISOString() }))["early_start_needed"]).toBe(0);
    expect(work(order({ training: true, doors_at: new Date(AT + 40 * 24 * HOUR).toISOString() }))["early_start_needed"]).toBe(0);
  });

  it("counts a waitlist claim from the end of its offer, and carries the right though the box office made the offer", () => {
    const claim = { training: true, channel: "box_office", waitlist_id: 7, created_at: new Date(AT - 20 * 24 * HOUR).toISOString(), offer_until: new Date(AT + 12 * HOUR).toISOString() };
    expect(work(order(claim))).toMatchObject({ withdrawal_right: 1, early_start_needed: 1 });
  });

  it("carries neither line for a course sold at the box office or the door, nor for a free order", () => {
    for (const channel of ["box_office", "door"]) expect(work(order({ training: true, channel }))).toMatchObject({ withdrawal_right: null, no_withdrawal: null, early_start_needed: 0 });
    expect(work(order({ total: "0" }))).toMatchObject({ withdrawal_right: null, no_withdrawal: null });
    expect(work(order({ training: true, total: "0" }))).toMatchObject({ withdrawal_right: null, early_start_needed: 0 });
  });

  it("reads an order from before the switch (no training value) as a show's", () => {
    expect(work(order({ training: null }))).toMatchObject({ withdrawal_right: null, no_withdrawal: 1, early_start_needed: 0 });
  });
});
