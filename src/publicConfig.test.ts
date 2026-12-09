/**
 * `resolveSurfaceConfig` — the resolution
 * order is the contract: baked wins outright; only a hosted CUSTOMER build
 * fetches; every malformed answer degrades to null (the app's hard-stop),
 * never to a thrown boot.
 */
import { describe, expect, it, vi } from "vitest";

import { resolveSurfaceConfig, type SurfaceConfig } from "./publicConfig.ts";

const CONFIG = { baseUrl: "", publishableKey: "adm_pub_livekey0.secret" };

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("resolveSurfaceConfig", () => {
  it("baked vars win outright — no fetch happens", async () => {
    const fetchImpl = vi.fn();
    const config = await resolveSurfaceConfig({
      baked: { baseUrl: "https://api.example.com", publishableKey: "adm_pub_baked.k" },
      hostedCustomer: true,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(config).toEqual({ baseUrl: "https://api.example.com", publishableKey: "adm_pub_baked.k" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("a hosted customer build fetches the base-derived absolute path, uncached, asking for its pages in the site format", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonRes(200, CONFIG));
    const config = await resolveSurfaceConfig({
      baked: {},
      hostedCustomer: true,
      base: "/apps/clients/customer/",
      origin: "https://shop.example.com",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(fetchImpl).toHaveBeenCalledWith("/apps/clients/customer/surface-config.json?pages=2", {
      cache: "no-store",
    });
    // The served "" baseUrl means THIS origin, normalized here once.
    expect(config).toEqual({
      baseUrl: "https://shop.example.com",
      publishableKey: "adm_pub_livekey0.secret",
    });
  });

  it("hands the install's skin entry on as it came, and none when the config names none", async () => {
    const entry = { key: "local-fernlight-skin", base: "/apps/events/customer/_skin/abc/", integrity: "sha512-x" };
    const read = async (doc: unknown) =>
      resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/events/customer/", origin: "https://v.example", fetchImpl: vi.fn().mockResolvedValue(jsonRes(200, doc)) as unknown as typeof fetch });
    expect(((await read({ ...CONFIG, skin: entry })) as SurfaceConfig | null)?.skin).toEqual(entry);
    // An older Adminium, or an install wearing none: no entry, so nothing is booted.
    expect(await read(CONFIG)).not.toHaveProperty("skin");
    expect(await read({ ...CONFIG, skin: null })).not.toHaveProperty("skin");
  });

  it("carries the surface the page was served for, as text only, and none it cannot read", async () => {
    const read = async (doc: unknown) =>
      (await resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/events/customer/", origin: "https://v.example", fetchImpl: vi.fn().mockResolvedValue(jsonRes(200, doc)) as unknown as typeof fetch })) as SurfaceConfig | null;
    const members = { id: "members", name: " Members ", audience: "group", open: true, primary: "members.waveform.example" };
    expect((await read({ ...CONFIG, surface: members }))?.surface).toEqual({ ...members, name: "Members" });
    expect((await read({ ...CONFIG, surface: { id: "main", name: null, audience: "open", open: false, primary: null } }))?.surface).toMatchObject({ id: "main", open: false });
    // An older Adminium names none, and one the site cannot read is none: one surface, open to all, as always.
    expect(await read(CONFIG)).not.toHaveProperty("surface");
    expect(await read({ ...CONFIG, surface: { id: "Main", audience: "everyone", open: "yes" } })).not.toHaveProperty("surface");
  });

  it("says closed only for Adminium's 503 SURFACE_CLOSED, and null for any other refusal", async () => {
    const read = (res: Response) => resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/events/customer/", origin: "https://v.example", fetchImpl: vi.fn().mockResolvedValue(res) as unknown as typeof fetch });
    expect(await read(jsonRes(503, { error: { code: "SURFACE_CLOSED" } }))).toBe("closed");
    expect(await read(jsonRes(503, { error: { code: "UNAVAILABLE" } }))).toBeNull();
    expect(await read(jsonRes(403, { error: { code: "SURFACE_CLOSED" } }))).toBeNull();
    expect(await read(new Response("<!doctype html>", { status: 503 }))).toBeNull();
  });

  it("carries the tables' real names when Adminium sends them, and nothing that is not a name", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonRes(200, { ...CONFIG, tables: { reservations: "pos_reservations", settings: "pos_settings", bad: 7, empty: "" } }));
    const config = await resolveSurfaceConfig({
      baked: {},
      hostedCustomer: true,
      base: "/apps/pos/customer/",
      origin: "https://book.example.com",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect((config as SurfaceConfig | null)?.tables).toEqual({ reservations: "pos_reservations", settings: "pos_settings" });
  });

  it("a served absolute baseUrl passes through untouched", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonRes(200, { ...CONFIG, baseUrl: "https://api.other.example" }));
    const config = await resolveSurfaceConfig({
      baked: {},
      hostedCustomer: true,
      base: "/apps/clients/customer/",
      origin: "https://shop.example.com",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect((config as SurfaceConfig | null)?.baseUrl).toBe("https://api.other.example");
  });

  it("anything but a hosted customer build never fetches", async () => {
    const fetchImpl = vi.fn();
    expect(
      await resolveSurfaceConfig({
        baked: {},
        hostedCustomer: false,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    ["a 404 (nothing bound)", () => jsonRes(404, { error: { code: "NOT_FOUND" } })],
    ["an empty key", () => jsonRes(200, { baseUrl: "", publishableKey: "" })],
    ["a non-object body", () => jsonRes(200, "nope")],
    [
      "the SPA fallback answering HTML (older server)",
      () => new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html" } }),
    ],
    ["a network failure", () => Promise.reject(new Error("offline"))],
  ])("degrades to null on %s — the hard-stop's job, never a throw", async (_name, answer) => {
    const fetchImpl = vi.fn().mockImplementation(() => {
      const value = answer();
      return value instanceof Promise ? value : Promise.resolve(value);
    });
    expect(
      await resolveSurfaceConfig({
        baked: {},
        hostedCustomer: true,
        base: "/apps/clients/customer/",
        origin: "https://shop.example.com",
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).toBeNull();
  });
});
