// @vitest-environment happy-dom
/**
 * THE AUDIENCE SITE DRAWN WITH A SKIN ON, held by the kit's own checks
 * (`@adminiumjs/skin-kit/testing`) over the demo's Waveform:
 *
 *   - on What's on (a free screen) the skin draws its own slots: its header
 *     with the page's hosts, its hero, this week, a card for each show;
 *   - on a phone the header stays the skin's: the nav is handed as off (the
 *     tab bar is the nav there); drawn as nothing instead, the kit would
 *     measure an empty box and the header fall back; a card about to go on
 *     sale places "Remind me", the others hand it as off;
 *   - a skin's link to a show is the page's own navigation, at the show's
 *     own address for a new tab;
 *   - on a rules screen (a show's page, checkout) no slot of What's on
 *     draws, the main content carries the kit's mark and no slot inside it,
 *     the contract button sits outside every slot, and no kit token is set in
 *     a `style`; the buyer's sheets and menus over it sit in the venue's
 *     faces too;
 *   - with the skin dropped, the venue's own look draws every slot again.
 *
 * Whether a skin's hosts read (their words at 4.5:1, on top) is measured in a
 * real browser (the contract's Chromium run): happy-dom lays nothing out, so
 * the boxes the kit measures are stood in for (`boxesForContent`): a box for
 * what has content, none for what is empty.
 */
import { createSkinBoot, type SkinBootOptions } from "@adminiumjs/skin-kit/boot";
import { contractButtonProblems, inlineTokenProblems, rulesScreenProblems } from "@adminiumjs/skin-kit/testing";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { WaveApp } from "../../app/wave.ts";
import { WaveRoot } from "../../app/WaveRoot.tsx";
import { DemoAdminium } from "../../demo/adminium.ts";
import { prepareScreen } from "../../demoShortcuts.ts";
import { routePath } from "../../app/vals/audience.ts";
import { renderVals } from "../../app/vals/base.ts";
import { ValuesContext } from "./context.ts";
import { HOST_DRAWERS, KIT_HOSTS } from "./hosts.tsx";
import { CONTRACT, renderIcon, SKIN, SkinLink } from "./kit.tsx";
import { FREE_VIEWS, screenName } from "./props.ts";
import { Slot, type SlotInput } from "./slot.tsx";
import { at, boxesForContent, likeABrowser, SMALL_BASE, smallEntry, smallSkin } from "./testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.setConfig({ testTimeout: 60_000 });

let root: ReactRoot | null = null;
let host: HTMLElement;
let app: WaveApp;
let demo: DemoAdminium;
let unbox: () => void = () => undefined;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      await app.idle();
    });
  }
}

/** The audience site over a fresh demo venue, at a width, after `setup`. */
async function draw(width: number, setup: () => Promise<void> | void = () => undefined): Promise<void> {
  demo = new DemoAdminium();
  app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  app.setState({ width });
  app.world();
  await app.idle();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(<WaveRoot app={app} />);
  });
  await settle();
  await act(async () => setup());
  await settle();
}

const slots = (): string[] => Array.from(host.querySelectorAll("[data-slot]"), (el) => el.getAttribute("data-slot")!);
const slotEl = (id: string): Element | null => host.querySelector(`[data-slot="${id}"]`);
/** Whether a slot is drawn by the skin (its own frame) rather than the venue's drawing. */
const worn = (id: string): boolean => slotEl(id)?.querySelector("[data-kit-slot]") !== null && slotEl(id)?.querySelector("[data-kit-slot]") !== undefined;

beforeAll(async () => {
  at("/apps/events/customer/");
  likeABrowser();
  unbox = boxesForContent();
  const served = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => (String(input) === `${SMALL_BASE}skin.json` ? new Response(JSON.stringify(smallSkin())) : new Response("", { status: 404 }))) as typeof fetch;
  try {
    // The site's own start-up, as the audience side's start runs it with the config's entry.
    await SKIN.boot(smallEntry());
  } finally {
    globalThis.fetch = served;
  }
  expect(SKIN.getState().skin?.config.key).toBe("local-small-skin");
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});

afterAll(() => {
  unbox();
});

describe("the audience site with a skin on", () => {
  it("lets the skin draw What's on: its header with the page's hosts, the hero, this week and a card for each show", async () => {
    await draw(1280);
    expect(SKIN.getState().skin?.config.key).toBe("local-small-skin");
    for (const id of ["header", "home.hero", "home.week", "show.card"]) expect(worn(id), id).toBe(true);
    const header = slotEl("header")!;
    expect(header.querySelector("header.sk-header-top")).not.toBeNull();
    // The page's own controls, each placed where the skin says: the nav and the theme switch drawn, the account as "Sign in".
    const hosts = (el: Element) => Array.from(el.querySelectorAll("[data-kit-host]"), (h) => `${h.getAttribute("data-kit-host")!}${h.hasAttribute("data-kit-host-off") ? ":off" : ""}`);
    expect(hosts(header)).toEqual(["nav", "theme", "account"]);
    expect(header.querySelector('[data-kit-host="nav"] nav[aria-label="Main"]')).not.toBeNull();
    expect(header.querySelector('[data-kit-host="account"]')?.textContent).toBe("Sign in");
    expect(slotEl("home.hero")!.querySelector("h1")?.textContent).not.toBe("");
    expect(slotEl("home.week")!.querySelectorAll("li").length).toBeGreaterThan(0);
    // Each list still draws a card slot per show: the skin's card, "Remind me" only on a card about to go on sale.
    const cards = Array.from(host.querySelectorAll('[data-slot="show.card"]'));
    expect(cards.length).toBeGreaterThan(4);
    expect(cards.every((c) => c.querySelector("article.sk-show-card-show") !== null)).toBe(true);
    const remind = cards.map((c) => hosts(c).join(""));
    expect(remind).toContain("remind");
    expect(remind).toContain("remind:off");
    for (const c of cards.filter((c) => hosts(c).join("") === "remind")) expect(c.querySelector('[data-kit-host="remind"]')?.textContent).toBe("Remind me");
    // The venue's own blocks stay: the festival band and the filters.
    expect(host.querySelector("main#wv-main")?.hasAttribute("data-kit-rules-main")).toBe(false);
    expect(host.querySelector('[aria-label="Kind of night"]')).not.toBeNull();
    expect(host.querySelector(".wv-rules-layer")).toBeNull();
  });

  it("keeps the skin's header on a phone, the nav handed as off", async () => {
    await draw(390);
    const header = slotEl("header")!;
    expect(worn("header")).toBe(true);
    expect(header.querySelector('[data-kit-host="nav"]')?.hasAttribute("data-kit-host-off")).toBe(true);
    expect(header.querySelector('[data-kit-host="nav"]')?.childNodes.length).toBe(0);
    // The tab bar is the nav on a phone: the venue's own, after the footer.
    const tabs = host.querySelectorAll('nav[aria-label="Main"]');
    expect(tabs.length).toBe(1);
    expect(slotEl("footer")!.compareDocumentPosition(tabs[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("follows a skin's link to a show with the page's own navigation, at the show's own address for a new tab", async () => {
    await draw(1280);
    const link = slotEl("home.week")!.querySelector("li a")!;
    const name = link.textContent!;
    const show = app.world()!.shows.find((s) => s.name === name)!;
    // The site's base here is `/`, as on a domain of the venue's own: vitest's build has no mount baked in.
    expect(link.getAttribute("href")).toBe(`/events/${show.slug}`);
    await act(async () => (link as HTMLAnchorElement).click());
    await settle();
    expect(app.state.scr).toBe("event");
    expect(app.state.evId).toBe(show.id);
  });

  it("gives every route the page can open an address, and none to one it can't", async () => {
    await draw(1280);
    const w = app.world()!;
    const v = renderVals(app);
    const path = v["routePath"] as (to: string) => string | null;
    const neon = w.shows.find((s) => s.name === "Neon Circuit")!;
    const fest = w.shows.find((s) => s.festival)!;
    expect(["home", "tickets", "festival", "getting-there", "accessibility", "policies", `show:${String(neon.id)}`, `about:${String(neon.id)}`].map(path)).toEqual(["", "my-tickets", `events/${fest.slug}`, "", "", "", `events/${neon.slug}`, `events/${neon.slug}`]);
    for (const to of ["checkout", "show:", "show:99999", "https://evil.example", "", "venue:getting"]) expect(path(to), to).toBeNull();
    // My tickets has no address while the venue keeps no accounts.
    expect(routePath({ ...w, settings: { ...w.settings, accountsOn: false } }, fest, "tickets")).toBeNull();
    expect(routePath(w, null, "festival")).toBeNull();
  });

  it("keeps a rules screen's main the venue's own: no slot in it, the contract button outside every slot", async () => {
    await draw(1280, async () => {
      await prepareScreen("checkout", app, demo);
      await app.buyer.hold();
    });
    expect(app.state.scr).toBe("checkout");
    expect(slots()).toEqual(["header", "footer"]);
    expect(host.querySelector("main#wv-main")?.hasAttribute("data-kit-rules-main")).toBe(true);
    expect(host.querySelector("[data-kit-contract]")).not.toBeNull();
    expect(rulesScreenProblems(host)).toEqual([]);
    expect(contractButtonProblems(host)).toEqual([]);
    expect(inlineTokenProblems(host)).toEqual([]);
    // The header and the footer are still the skin's there.
    expect(worn("header")).toBe(true);
  });

  it("puts the buyer's sheets and menus over a rules screen in the venue's own faces too", async () => {
    await draw(1280, () => {
      const neon = app.world()!.shows.find((s) => s.name === "Neon Circuit")!;
      app.openShow(neon.id);
    });
    expect(app.state.scr).toBe("event");
    const layer = host.querySelector(".wv-rules-layer");
    expect(layer?.getAttribute("data-kit-rules-main")).toBe("");
    expect(slots()).toEqual(["header", "footer"]);
  });

  it("draws the venue's own look in every slot once the skin is dropped", async () => {
    await act(async () => SKIN.drop());
    await draw(1280);
    expect(slots().filter((s) => s !== "show.card")).toEqual(["header", "home.hero", "home.week", "home.soon", "home.coming", "home.announced", "footer"]);
    for (const id of ["header", "home.hero", "home.week", "show.card"]) expect(worn(id), id).toBe(false);
    expect(host.querySelector(".wv-rules-layer")).toBeNull();
  });

  it("would lose the skin's header on a phone if the nav were drawn as nothing instead of handed as off", async () => {
    // The same skin, the same phone, two start-ups: the site's (`KIT_HOSTS`) and one handed the venue's own drawings,
    // whose nav draws nothing on a phone. The kit measures that one as an empty box and the header falls back.
    await draw(390);
    const v = renderVals(app);
    const headerUnder = async (hosts: SkinBootOptions["hosts"]): Promise<boolean> => {
      const boot = createSkinBoot(CONTRACT, { hosts, icon: renderIcon, free: FREE_VIEWS.map(screenName), viewName: screenName, renderLink: (p) => <SkinLink {...p} /> });
      const served = globalThis.fetch;
      globalThis.fetch = (async () => new Response(JSON.stringify(smallSkin()))) as unknown as typeof fetch;
      try {
        await boot.boot(smallEntry());
      } finally {
        globalThis.fetch = served;
      }
      const box = document.createElement("div");
      document.body.append(box);
      const r = createRoot(box);
      await act(async () => {
        r.render(
          <ValuesContext.Provider value={v}>
            <boot.Provider view="home" language="en-US" words={() => ({})}>
              <Slot id="header" props={v["slotHeader"] as SlotInput<"header">} />
            </boot.Provider>
          </ValuesContext.Provider>,
        );
      });
      await settle();
      const kept = box.querySelector("header.sk-header-top") !== null;
      await act(async () => r.unmount());
      box.remove();
      boot.drop();
      return kept;
    };
    expect(await headerUnder(KIT_HOSTS)).toBe(true);
    expect(await headerUnder(HOST_DRAWERS)).toBe(false);
  });
});
