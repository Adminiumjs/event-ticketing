/**
 * The venue's own part of the audience side's config: it asks for its pages in
 * the site format, reads its looks and pages, and hands the install's skin
 * entry and the surface on. The resolution order and every way a reply
 * degrades to null are the public client's, and tested there.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { appName, setAppName } from "./i18n/ambient.ts";
import { resolveSurfaceConfig, type SurfaceConfig } from "./publicConfig.ts";

const CONFIG = { baseUrl: "", publishableKey: "adm_pub_livekey0.secret" };

const jsonRes = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const read = async (doc: unknown) =>
  (await resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/events/customer/", origin: "https://v.example", fetchImpl: vi.fn().mockResolvedValue(jsonRes(200, doc)) as unknown as typeof fetch })) as SurfaceConfig | null;

afterEach(() => setAppName(null));

describe("resolveSurfaceConfig", () => {
  it("asks for the base-derived path, uncached, with its pages in the site format", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonRes(200, CONFIG));
    const config = await resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/events/customer/", origin: "https://v.example", fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(fetchImpl).toHaveBeenCalledWith("/apps/events/customer/surface-config.json?pages=2", { cache: "no-store" });
    expect(config).toEqual({ baseUrl: "https://v.example", publishableKey: "adm_pub_livekey0.secret" });
  });

  it("reads a look only when it is one of the site's skins", async () => {
    expect((await read({ ...CONFIG, look: "poster" }))?.look).toBe("poster");
    for (const look of ["no-such-skin", "", 7, null]) expect(await read({ ...CONFIG, look })).not.toHaveProperty("look");
  });

  it("hands the install's skin entry on as it came, and none when the config names none", async () => {
    const entry = { key: "local-fernlight-skin", base: "/apps/events/customer/_skin/abc/", integrity: "sha512-x" };
    expect((await read({ ...CONFIG, skin: entry }))?.skin).toEqual(entry);
    // An older Adminium, or an install wearing none: no entry, so nothing is booted.
    expect(await read(CONFIG)).not.toHaveProperty("skin");
    expect(await read({ ...CONFIG, skin: null })).not.toHaveProperty("skin");
  });

  it("carries the surface the page was served for, as text only, and none it cannot read", async () => {
    const members = { id: "members", name: " Members ", audience: "group", open: true, primary: "members.waveform.example" };
    expect((await read({ ...CONFIG, surface: members }))?.surface).toEqual({ ...members, name: "Members" });
    // An older Adminium names none, and one the site cannot read is none: one surface, open to all, as always.
    expect(await read(CONFIG)).not.toHaveProperty("surface");
    expect(await read({ ...CONFIG, surface: { id: "Main", audience: "everyone", open: "yes" } })).not.toHaveProperty("surface");
  });

  it("says closed only for Adminium's 503 SURFACE_CLOSED", async () => {
    const answer = (res: Response) => resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/events/customer/", origin: "https://v.example", fetchImpl: vi.fn().mockResolvedValue(res) as unknown as typeof fetch });
    expect(await answer(jsonRes(503, { error: { code: "SURFACE_CLOSED" } }))).toBe("closed");
    expect(await answer(jsonRes(503, { error: { code: "UNAVAILABLE" } }))).toBeNull();
  });

  it("takes the operator's name for the site from the document", async () => {
    await read({ ...CONFIG, appName: "Harbour Hall" });
    expect(appName()).toBe("Harbour Hall");
  });

  it("anything but a hosted customer build never fetches", async () => {
    const fetchImpl = vi.fn();
    expect(await resolveSurfaceConfig({ baked: {}, hostedCustomer: false, fetchImpl: fetchImpl as unknown as typeof fetch })).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
