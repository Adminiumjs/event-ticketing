/**
 * The audience's real door against a server that does not answer: what this
 * device keeps when Adminium refuses (or never hears) a sign-out on every
 * device. The door against a real Adminium is the contract's.
 */
import { describe, expect, it, vi } from "vitest";

import { PublicApiError } from "@adminiumjs/public-client";

import { AdminiumAudience, asApiError, legalOf, versionToSend } from "./adminiumAudience.ts";
import { ApiError, NO_LEGAL } from "./wire.ts";

function tab(): { storage: Storage; store: Map<string, string> } {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as unknown as Storage;
  return { storage, store };
}

describe("signing out on every device when Adminium does not take it", () => {
  it("drops this device's session all the same, and says it failed", async () => {
    const { storage, store } = tab();
    store.set("wv.session.customer", JSON.stringify({ token: "held-session", expiresAt: Date.now() + 3_600_000 }));
    const asked: string[] = [];
    const down = (async (input: RequestInfo | URL, init?: RequestInit) => {
      asked.push(`${init?.method ?? "GET"} ${new URL(String(input)).pathname}`);
      return new Response(JSON.stringify({ error: { code: "INTERNAL", message: "down" } }), { status: 503, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    const door = new AdminiumAudience({ baseUrl: "http://venue.test", publishableKey: "pk_customer" }, { fetch: down, storage });
    const failed = await door.signOutEverywhere().then(
      () => null,
      (error: unknown) => error,
    );
    expect(failed).toBeInstanceOf(ApiError);
    expect(asked).toEqual(["POST /api/v1/public/session/revoke-all", "DELETE /api/v1/public/session"]);
    // Nothing of the session is left here: not in the tab's storage, not in the client.
    expect(store.has("wv.session.customer")).toBe(false);
    expect(await door.me()).toBeNull();
  });
});

/** A fake Adminium answering by method and path; every request kept. */
function fakeServer(answer: (method: string, path: string) => { status: number; body: unknown }) {
  const asked: { method: string; path: string; auth: string | null; session: string | null }[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    const method = init?.method ?? "GET";
    asked.push({ method, path: url.pathname, auth: headers.get("authorization"), session: headers.get("x-adminium-public-session") });
    const got = answer(method, url.pathname);
    return new Response(JSON.stringify(got.body), { status: got.status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { asked, fetchImpl };
}
const refusalOf = (error: unknown) => (error instanceof ApiError ? [error.status, error.code] : error);

describe("send it again, through the order's own link", () => {
  const config = { baseUrl: "http://venue.test", publishableKey: "pk_customer", publicKeys: { link: "pk_link" } };
  const opened = (newLink: { status: number; body: unknown }) =>
    fakeServer((method, path) => {
      if (method === "POST" && path === "/api/v1/public/claim/token") return { status: 200, body: { data: { session: "link-session", level: "verified", expiresAt: Date.now() + 1_800_000 } } };
      if (method === "GET" && path === "/api/v1/public/records/events_orders_claimed") return { status: 200, body: { data: [{ id: "42", status: "confirming", buyer_name: "Ana Ruiz" }] } };
      if (method === "POST" && path === "/api/v1/public/records/events_orders_claimed/42/new-link") return newLink;
      return { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND", message: "no" } } };
    });

  it("asks Adminium for a new confirm link of the order the link opened, with the link's own key and session", async () => {
    const server = opened({ status: 202, body: { data: {} } });
    const door = new AdminiumAudience(config, { fetch: server.fetchImpl, storage: null });
    await door.openOrder("A".repeat(16));
    await door.confirmAgain();
    expect(server.asked.at(-1)).toEqual({ method: "POST", path: "/api/v1/public/records/events_orders_claimed/42/new-link", auth: "Bearer pk_link", session: "link-session" });
  });

  it("hands on Adminium's refusal as it is: over today's limit, email not going", async () => {
    for (const [status, code] of [[409, "PUBLIC_LIMIT_REACHED"], [503, "PUBLIC_CODE_UNAVAILABLE"]] as const) {
      const server = opened({ status, body: { error: { code, message: "no" } } });
      const door = new AdminiumAudience(config, { fetch: server.fetchImpl, storage: null });
      await door.openOrder("A".repeat(16));
      expect(await door.confirmAgain().then(() => null, refusalOf)).toEqual([status, code]);
    }
  });

  it("asks nothing when no order was opened by its link", async () => {
    const server = opened({ status: 202, body: { data: {} } });
    const door = new AdminiumAudience(config, { fetch: server.fetchImpl, storage: null });
    expect(await door.confirmAgain().then(() => null, refusalOf)).toEqual([404, "PUBLIC_REF_NOT_FOUND"]);
    expect(server.asked).toEqual([]);
  });
});

describe("the signed-in person's own account row", () => {
  it("is who is signed in; a fault reading it is a fault, never a stand-in", async () => {
    const { storage, store } = tab();
    store.set("wv.session.customer", JSON.stringify({ token: "held-session", expiresAt: Date.now() + 3_600_000 }));
    let down = false;
    const server = fakeServer((method, path) =>
      down
        ? { status: 503, body: { error: { code: "INTERNAL", message: "down" } } }
        : method === "GET" && path === "/api/v1/public/records/events_customers_claimed"
          ? { status: 200, body: { data: [{ email: "mia.okada@example.com", name: "Mia Okada", opt_in: false }] } }
          : { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND", message: "no" } } },
    );
    const door = new AdminiumAudience({ baseUrl: "http://venue.test", publishableKey: "pk_customer" }, { fetch: server.fetchImpl, storage });
    expect(await door.me()).toEqual({ email: "mia.okada@example.com", name: "Mia Okada" });
    down = true;
    expect((await door.me().then(() => null, refusalOf) as unknown[])[0]).toBe(503);
  });
});

/**
 * One customer bundle serves every install of the app: the newest version's. A field a newer version added (the
 * buyer's ask to start a course early) goes only to an install whose own config lists it as writable; an install on
 * an older version, whose rules refuse an unknown column, gets the change without it, and its checkout goes on.
 */
describe("the early-start ask, on an install that takes it and one that does not", () => {
  const config = { baseUrl: "http://venue.test", publishableKey: "pk_customer", publicKeys: { link: "pk_link" } };
  const install = (writable: string[]) => {
    const sent: unknown[] = [];
    const server = fakeServer((method, path) => {
      if (method === "GET" && path === "/api/v1/public/config") {
        return { status: 200, body: { data: { version: 1, side: "customer", timezone: "Europe/Berlin", currency: "EUR", claim: null, refs: { events_orders_claimed: { actions: ["GET", "PATCH"], expose: [], filterable: [], searchable: [], orderable: [], writable, limit: 50 } } } } };
      }
      if (method === "POST" && path === "/api/v1/public/claim/token") return { status: 200, body: { data: { session: "link-session", level: "verified", expiresAt: Date.now() + 1_800_000 } } };
      if (method === "GET" && path === "/api/v1/public/records/events_orders_claimed") return { status: 200, body: { data: [{ id: "42", status: "held" }] } };
      if (method === "PATCH" && path === "/api/v1/public/records/events_orders_claimed/42") return { status: 200, body: { data: { id: "42", status: "held" } } };
      return { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND", message: "no" } } };
    });
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if ((init?.method ?? "GET") === "PATCH") sent.push(JSON.parse(String(init?.body ?? "{}")));
      return server.fetchImpl(input, init);
    }) as typeof fetch;
    return { door: new AdminiumAudience(config, { fetch: fetchImpl, storage: null }), sent };
  };
  const BEFORE = ["status", "buyer_name", "opt_in", "answers", "access_note", "language", "kept_at"];

  it("sends the ask to an install whose order entry takes it", async () => {
    const { door, sent } = install([...BEFORE, "early_start"]);
    await door.openOrder("A".repeat(16));
    await door.updateOrder({ opt_in: false, early_start: true });
    expect(sent).toEqual([{ values: { opt_in: false, early_start: true } }]);
  });

  it("leaves it out for an install on an older version, and sends the rest as before", async () => {
    const { door, sent } = install(BEFORE);
    await door.openOrder("A".repeat(16));
    await door.updateOrder({ opt_in: true, early_start: true });
    expect(sent).toEqual([{ values: { opt_in: true } }]);
  });
});

describe("the legal texts through the real door", () => {
  const config = (legalVersion?: Record<string, string>) => ({
    config: async () => ({ ...(legalVersion === undefined ? {} : { legal: { scope: "s1", version: 1, legalVersion } }) }) as never,
  });

  it("sends the version shown only where this install's config names the order's column for that door", async () => {
    expect(await versionToSend(config({ events_orders_verified_2: "legal_version" }), "events_orders_verified_2", 3)).toEqual({ legal_version: "3" });
    // Another door, an install that keeps no texts (one on 0.2.7), nothing shown, or no config at all: nothing.
    expect(await versionToSend(config({ events_orders_claimed: "legal_version" }), "events_orders_verified_2", 3)).toEqual({});
    expect(await versionToSend(config(), "events_orders_verified_2", 3)).toEqual({});
    expect(await versionToSend(config({ events_orders_verified_2: "legal_version" }), "events_orders_verified_2", null)).toEqual({});
    expect(await versionToSend({ config: async () => Promise.reject(new Error("down")) }, "events_orders_verified_2", 3)).toEqual({});
  });

  it("reads the kinds with words and the business, and any refusal as none", async () => {
    const read = await legalOf({
      legal: async () => ({ version: 2, publishedAt: null, texts: { terms: { body: "# Ours", source: "own" }, privacy: { body: "  ", source: "own" }, withdrawal_info: { body: "x", source: "own" } }, identity: { name: "Waveform", email: "hi@example.com" } }),
    });
    expect(read).toEqual({ version: 2, texts: { terms: "# Ours" }, business: { name: "Waveform", email: "hi@example.com" } });
    expect(await legalOf({ legal: async () => Promise.reject(new Error("404")) })).toEqual(NO_LEGAL);
  });

  it("hands a moved version on with the newest number", () => {
    const moved = asApiError(new PublicApiError("LEGAL_VERSION_MOVED" as never, 409, "moved", undefined, { latest: 4 }));
    expect(moved).toBeInstanceOf(ApiError);
    expect([(moved as ApiError).code, (moved as ApiError).params["latest"]]).toEqual(["LEGAL_VERSION_MOVED", 4]);
  });
});

describe("visit counting (Adminium 0.3.97)", () => {
  const config = { baseUrl: "http://venue.test", publishableKey: "pk_customer" };

  it("passes a screen's name to the public client, and reads an event's one row through the events entry", async () => {
    const server = fakeServer((method, path) => (method === "GET" && path === "/api/v1/public/records/events_events/12" ? { status: 200, body: { data: { id: 12 } } } : { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND", message: "no" } } }));
    const door = new AdminiumAudience(config, { fetch: server.fetchImpl, storage: null });
    const pageSeen = vi.spyOn(door.visits as unknown as { pageSeen: (name: string) => void }, "pageSeen").mockImplementation(() => undefined);
    door.seen("event");
    expect(pageSeen).toHaveBeenCalledWith("event");
    door.looked("12");
    await vi.waitFor(() => expect(server.asked).toEqual([{ method: "GET", path: "/api/v1/public/records/events_events/12", auth: "Bearer pk_customer", session: null }]));
  });

  it("throws nothing when the event is not there", async () => {
    const server = fakeServer(() => ({ status: 404, body: { error: { code: "PUBLIC_RECORD_NOT_FOUND", message: "no" } } }));
    const door = new AdminiumAudience(config, { fetch: server.fetchImpl, storage: null });
    expect(() => door.looked("99")).not.toThrow();
    await vi.waitFor(() => expect(server.asked.length).toBe(1));
  });

  it("hands the visit banner the site's own public client", () => {
    const door = new AdminiumAudience(config, { fetch: fakeServer(() => ({ status: 404, body: {} })).fetchImpl, storage: null });
    expect(typeof door.visits.visitChoice).toBe("function");
  });
});
