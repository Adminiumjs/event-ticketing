/**
 * An audience page reads its own install's add-ons, from its own mount, and
 * that mount is the one the kit's staff config asks on the other side.
 */
import { configBase } from "@adminiumjs/app-kit/staff";
import { describe, expect, it, vi } from "vitest";

import { customerMount, loadAttachedAddOns } from "./attachedAddOns.ts";

/** A server that answers each config path with its own document, and 404 elsewhere. */
const byPath = (docs: Record<string, unknown>) =>
  vi.fn(async (input: unknown) => {
    const doc = docs[String(input)];
    return doc === undefined ? new Response("{}", { status: 404 }) : new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;

describe("loadAttachedAddOns", () => {
  const docs = {
    "/apps/events/customer/surface-config.json": { publishableKey: "adm_pub_hall", addOns: { invoices: { keys: {} } } },
    "/apps/events/arena/customer/surface-config.json": { publishableKey: "adm_pub_arena" },
  };

  it("reads a later install's own add-ons from its own mount, not the first install's", async () => {
    const fetchImpl = byPath(docs);
    // The arena has no Invoices; the hall does. The arena's page must not offer receipts.
    expect(await loadAttachedAddOns({ hosted: true, base: customerMount("/apps/events/customer/", "/apps/events/arena/customer/o"), fetchImpl })).toEqual({});
    expect(await loadAttachedAddOns({ hosted: true, base: customerMount("/apps/events/customer/", "/apps/events/customer/"), fetchImpl })).toEqual({ invoices: { keys: {} } });
    expect(vi.mocked(fetchImpl).mock.calls.map((call) => String(call[0]))).toEqual([
      "/apps/events/arena/customer/surface-config.json",
      "/apps/events/customer/surface-config.json",
    ]);
  });

  it("is null outside a hosted build, and when no config answers", async () => {
    const fetchImpl = byPath(docs);
    expect(await loadAttachedAddOns({ hosted: false, fetchImpl })).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(await loadAttachedAddOns({ hosted: true, base: "/apps/events/gone/customer/", fetchImpl })).toBeNull();
  });
});

describe("the customer mount", () => {
  it("is the mount the kit's config reader asks, for every way a page is reached", () => {
    const baked = "/apps/events/customer/";
    const paths = [
      "/apps/events/customer/",
      "/apps/events/customer/o/42",
      "/apps/events/arena/customer/",
      "/apps/events/arena/customer/o",
      "/apps/events/staff/customer/x",
      "/apps/other/customer/",
      "/apps",
      "/",
      "/tickets/o/42",
    ];
    for (const path of paths) expect(customerMount(baked, path), path).toBe(configBase(baked, path));
    expect(customerMount("/", "/apps/events/arena/customer/")).toBe(configBase("/", "/apps/events/arena/customer/"));
    expect(customerMount("/apps/events/customer", "/tickets")).toBe(configBase("/apps/events/customer", "/tickets"));
  });
});
