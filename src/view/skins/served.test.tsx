// @vitest-environment happy-dom
/**
 * A SERVED LOOK: a preview or throwaway server names one of the
 * site's built-in skins in the customer `surface-config.json` (`look`), and
 * the audience site wears it for that page load instead of the venue's
 * choice:
 *
 *   - each of the site's skin ids is read from the config and worn (the
 *     page's `data-skin`, none for the venue's own);
 *   - an unknown id, a non-string or "" is ignored: the venue's choice stays;
 *   - nothing is stored: the settings row untouched, nothing in local or
 *     session storage, and the next page load (nothing served) wears the
 *     choice again;
 *   - a Skin preview tab's unsaved skin wins over it, and it over the saved
 *     choice;
 *   - an install's own skin package still draws over it (no built-in skin is
 *     worn while one is).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { showPreview, stopPreview } from "../../app/skinPreview.ts";
import { WaveApp } from "../../app/wave.ts";
import { WaveRoot } from "../../app/WaveRoot.tsx";
import { DemoAdminium } from "../../demo/adminium.ts";
import { resolveSurfaceConfig } from "../../publicConfig.ts";
import { SKIN } from "../skin/kit.tsx";
import { at, likeABrowser, SMALL_BASE, smallEntry, smallSkin } from "../skin/testing.ts";
import { servedLook, takeServedLook } from "./choose.ts";
import { SKIN_IDS, type SkinId } from "./looks.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.setConfig({ testTimeout: 60_000 });

let root: Root | null = null;
let host: HTMLElement | null = null;
let demo: DemoAdminium;

/** The customer config as a preview server serves it, with `look` as given (absent when undefined). */
async function served(look: unknown) {
  const doc = { publishableKey: "adm_pub_preview.k", baseUrl: "", ...(look === undefined ? {} : { look }) };
  const fetchImpl = (async () => Response.json(doc)) as unknown as typeof fetch;
  const read = await resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/events/customer/", origin: "http://venue.test", fetchImpl });
  if (read === null || read === "closed") throw new Error("no config read");
  return read;
}

async function settle(app: WaveApp): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      await app.idle();
    });
  }
}

/** A page load as `bootAdminium` runs it: the config's look taken, then the audience site drawn over the venue's choice. */
async function load(look: unknown, chosen: SkinId | null): Promise<void> {
  takeServedLook((await served(look)).look);
  demo = new DemoAdminium();
  Object.assign(demo.world.all("settings")[0]!, { skin: chosen });
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  app.setState({ width: 1280 });
  app.world();
  await app.idle();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(<WaveRoot app={app} />);
  });
  await settle(app);
}

async function unload(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
}

/** The skin `<html>` wears: its `data-skin`, none for the venue's own. */
const worn = (): string => document.documentElement.dataset["skin"] ?? "venue";

/** Every entry the page kept for the tab or the browser, as `key=value`. */
const kept = (): string[] => [localStorage, sessionStorage].flatMap((store) => Array.from({ length: store.length }, (_, i) => `${store.key(i)!}=${store.getItem(store.key(i)!)}`));

beforeAll(() => {
  at("/apps/events/customer/");
  likeABrowser();
});

afterEach(async () => {
  await unload();
  stopPreview();
  takeServedLook(undefined);
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset["skin"];
});

describe("the served config's look", () => {
  for (const id of SKIN_IDS) {
    it(`wears ${id} when the config names it, over the venue's choice`, async () => {
      // The venue chose another skin, so wearing the served one shows.
      const chosen: SkinId = id === "poster" ? "editorial" : "poster";
      expect((await served(id)).look).toBe(id);
      await load(id, chosen);
      expect(worn()).toBe(id);
    });
  }

  it("ignores an unknown id, a non-string and an empty string: the venue's choice stays", async () => {
    for (const look of ["glitter", "Poster", 3, "", null, true, { id: "poster" }, ["poster"]]) {
      expect(await served(look), JSON.stringify(look)).not.toHaveProperty("look");
    }
    await load("glitter", "editorial");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("editorial");
  });

  it("stores nothing: the settings row untouched, no storage, and the next load wears the choice again", async () => {
    expect(kept()).toEqual([]);
    await load("afterhours", "editorial");
    expect(worn()).toBe("afterhours");
    // The venue's choice is as it was, in the row and in what the site reads of it.
    expect(demo.world.all("settings")[0]!["skin"]).toBe("editorial");
    // Nothing the page kept for the tab or the browser names the served look.
    for (const entry of kept()) expect(entry).not.toMatch(/afterhours/i);
    // The next page load: a config with no look leaves nothing behind, and the choice is worn.
    await unload();
    await load(undefined, "editorial");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("editorial");
  });

  it("stands in for the saved choice only: a Skin preview tab's unsaved skin wins over it", async () => {
    await load("poster", "afterhours");
    expect(worn()).toBe("poster");
    await act(async () => showPreview({ skin: "editorial" }));
    expect(worn()).toBe("editorial");
    // A preview that leaves the skin as it is keeps the served one over the saved choice.
    await act(async () => showPreview({ tagline: "Only in this tab" }));
    expect(worn()).toBe("poster");
    await act(async () => stopPreview());
    expect(worn()).toBe("poster");
  });

  it("lets an install's own skin package draw over it: no built-in skin is worn while one is", async () => {
    const own = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => (String(input) === `${SMALL_BASE}skin.json` ? new Response(JSON.stringify(smallSkin())) : new Response("", { status: 404 }))) as typeof fetch;
    try {
      await SKIN.boot(smallEntry());
    } finally {
      globalThis.fetch = own;
    }
    expect(SKIN.getState().skin?.config.key).toBe("local-small-skin");
    await load("afterhours", "editorial");
    expect(worn()).toBe("venue");
  });
});
