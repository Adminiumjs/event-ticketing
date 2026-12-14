/**
 * The venue's own part of the staff config: the wrapper asks nothing outside a
 * hosted staff build, hands the document's name and words to the app, and an
 * add-on's own tables reach the box office. Reading the document is the
 * kit's, and tested there.
 */
import { loadStaffConfig as loadServed } from "@adminiumjs/app-kit/staff";
import { afterEach, describe, expect, it, vi } from "vitest";

import { appName, setAppName } from "./i18n/ambient.ts";
import { loadStaffConfig, onStaffDocument } from "./staffConnection.ts";

const ok = (doc: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

/** A server that answers each config path with its own document, and 404 elsewhere. */
const byPath = (docs: Record<string, unknown>) =>
  vi.fn(async (input: unknown) => {
    const doc = docs[String(input)];
    return doc === undefined ? new Response("{}", { status: 404 }) : new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;

afterEach(() => {
  setAppName(null);
  vi.unstubAllGlobals();
});

describe("the staff config", () => {
  it("is null outside a hosted staff build, and asks nothing", async () => {
    const fetchImpl = ok({});
    vi.stubGlobal("fetch", fetchImpl);
    vi.stubGlobal("location", { pathname: "/apps/events/staff/door" });
    expect(await loadStaffConfig()).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("takes the operator's name for the app from the document", async () => {
    const config = await loadServed({ hosted: true, base: "/apps/events/staff/", pathname: "/apps/events/staff/door", fetch: ok({ connectionId: "con_42", appName: "Harbour Hall" }), onDocument: onStaffDocument });
    expect(config?.connectionId).toBe("con_42");
    expect(appName()).toBe("Harbour Hall");
  });

  it("carries an add-on's own tables by their real names, and says nothing of payments when the server said nothing", async () => {
    const doc = { connectionId: "con_42", addOns: { forms: { version: "1.0.44", settings: {}, tables: { reviews: "forms_reviews", odd: 7 } } } };
    const config = await loadServed({ hosted: true, base: "/apps/events/staff/", pathname: null, fetch: ok(doc), onDocument: onStaffDocument });
    expect(config?.addOns["forms"]?.tables).toEqual({ reviews: "forms_reviews" });
    // No payment control shows until the server says payments are on.
    expect(config?.payments).toBeNull();
    expect(config?.installId).toBeNull();
  });

  it("gives a second install, served at its own mount, its own install id and database", async () => {
    const fetchImpl = byPath({
      "/apps/events/staff/surface-config.json": { connectionId: "con_hall", installId: "ins_hall" },
      "/apps/events/arena/staff/surface-config.json": { connectionId: "con_arena", installId: "ins_arena" },
    });
    const first = await loadServed({ hosted: true, base: "/apps/events/staff/", pathname: "/apps/events/staff/", fetch: fetchImpl });
    const second = await loadServed({ hosted: true, base: "/apps/events/staff/", pathname: "/apps/events/arena/staff/door", fetch: fetchImpl });
    expect([first?.installId, first?.connectionId]).toEqual(["ins_hall", "con_hall"]);
    expect([second?.installId, second?.connectionId]).toEqual(["ins_arena", "con_arena"]);
  });
});
