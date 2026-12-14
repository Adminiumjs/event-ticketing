// @vitest-environment happy-dom
/**
 * The box office's Skin pane, drawn: the bar says what is live, every field
 * marks it changed, a field that can't be saved keeps "Make it live" off and
 * the bar names it, the save writes only what changed and only the columns
 * the row has, a row a release behind is told to update, someone who is no
 * box office manager is told whose it is, and a section's move keeps the
 * focus on its button. Also the box office's own screen: the demo's manager
 * reaches it and its save reaches the venue's row; the box office and the
 * door do not see it in the nav, and the demo refuses the box office's write
 * of the look as Adminium does.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { boxOf } from "../app/box.ts";
import { THEME_COLUMNS } from "../app/theme.ts";
import { renderVals } from "../app/vals/base.ts";
import { WaveApp } from "../app/wave.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { DemoBoxOffice } from "../demo/sides.ts";
import { SkinPane, type SkinPaneProps } from "./SkinPane.tsx";

// A whole box office started on a fresh demo: on a loaded machine past vitest's 5 s, as the other screen tests.
vi.setConfig({ testTimeout: 60_000 });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ROW: Record<string, unknown> = { id: 1, venue_name: "Waveform", skin: null, tagline: null, ...Object.fromEntries(THEME_COLUMNS.map((c) => [c, null])) };

let root: ReactRoot | null = null;
let host: HTMLElement;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});

async function draw(props: Partial<SkinPaneProps> = {}): Promise<{ saved: Record<string, unknown>[] }> {
  const saved: Record<string, unknown>[] = [];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const all: SkinPaneProps = {
    settings: ROW,
    mayEdit: true,
    save: (values) => {
      saved.push(values);
      return Promise.resolve(true);
    },
    customerAt: null,
    skinPackage: () => Promise.resolve(null),
    mayOpenStudio: () => Promise.resolve(false),
    landingPages: () => Promise.resolve(null),
    ...props,
  };
  await act(async () => root!.render(<SkinPane {...all} />));
  return { saved };
}

const q = <T extends Element = HTMLElement>(sel: string) => host.querySelector<T>(sel)!;
const bar = () => q("#wv-sk-bar-line").textContent ?? "";
const makeLive = () => [...host.querySelectorAll<HTMLButtonElement>(".wv-sk-bar button")].find((b) => b.textContent === "Make it live")!;

/** Types into a field as React hears it. */
async function type(el: HTMLInputElement, value: string): Promise<void> {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("the skin pane", () => {
  it("says everything is live, with four skins and the venue's own chosen", async () => {
    await draw();
    expect(bar()).toBe("Everything here is live.");
    expect(makeLive().disabled).toBe(true);
    const names = [...host.querySelectorAll(".wv-sk-thumb-name")].map((n) => n.textContent);
    expect(names).toEqual(["Venue", "Poster", "Editorial", "Afterhours"]);
    expect(host.querySelector<HTMLInputElement>(".wv-sk-thumb[data-checked] input")!.checked).toBe(true);
    expect(host.querySelector(".wv-sk-thumb[data-checked] .wv-sk-thumb-name")!.textContent).toBe("Venue");
  });

  it("marks a change, makes it live with only what changed", async () => {
    const { saved } = await draw();
    await act(async () => host.querySelectorAll<HTMLInputElement>(".wv-sk-thumb input")[3]!.click());
    expect(bar()).toBe("Not live yet: skin. Buyers still see the live site.");
    await type(q<HTMLInputElement>("#wv-sk-tagline"), "Live under the old mill");
    await type(q<HTMLInputElement>("#wv-sk-ann-text"), "Summer passes are on sale");
    expect(bar()).toBe("Not live yet: skin, tagline, announcement. Buyers still see the live site.");
    expect(makeLive().disabled).toBe(false);
    await act(async () => makeLive().click());
    expect(saved).toEqual([{ skin: "afterhours", tagline: "Live under the old mill", announcement_text: "Summer passes are on sale" }]);
    expect(bar()).toBe("Everything here is live.");
  });

  it("keeps an invalid field from going live, the bar naming it", async () => {
    await draw();
    await type(q<HTMLInputElement>("#wv-sk-c-accent-light"), "navy");
    expect(bar()).toBe("Can't be made live until these are fixed: Accent, light theme.");
    expect(makeLive().disabled).toBe(true);
    expect(q("#wv-sk-c-accent-light").getAttribute("aria-invalid")).toBe("true");
    await type(q<HTMLInputElement>("#wv-sk-c-accent-light"), "#7a2e1f");
    expect(bar()).toBe("Not live yet: colours. Buyers still see the live site.");
  });

  it("says a colour that would not read is shown as one that does, and the dark theme's own when empty", async () => {
    await draw();
    await type(q<HTMLInputElement>("#wv-sk-c-accent-light"), "#ffff00");
    expect(q("#wv-sk-c-accent-light-msg").textContent).toMatch(/^Shown as #[0-9a-f]{6} so text stays readable\.$/);
    expect(q("#wv-sk-c-accent-dark-msg").textContent).toMatch(/^Empty: the dark theme uses #[0-9a-f]{6}\.$/);
  });

  it("moves a section with its button keeping the focus", async () => {
    await draw();
    const down = q<HTMLButtonElement>("#wv-sk-sec-hero-down");
    await act(async () => {
      down.focus();
      down.click();
    });
    expect([...host.querySelectorAll(".wv-sk-item-name")].map((n) => n.textContent)).toEqual(["This week", "Tonight's show", "The festival", "On sale soon", "Coming up", "Just announced"]);
    expect(document.activeElement?.id).toBe("wv-sk-sec-hero-down");
    expect(bar()).toBe("Not live yet: home page. Buyers still see the live site.");
  });

  describe("the skin package's note", () => {
    const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    const note = () => host.querySelector(".wv-sk-pkg");

    it("says nothing while no package is worn, and doesn't ask about Studio", async () => {
      let asked = false;
      await draw({
        mayOpenStudio: () => {
          asked = true;
          return Promise.resolve(true);
        },
      });
      await settle();
      expect(note()).toBeNull();
      expect(asked).toBe(false);
    });

    it("names a package worn instead of the skin, chosen in Studio › Skins, without a link for someone who can't open it", async () => {
      await draw({ skinPackage: () => Promise.resolve({ name: "Fernlight", server: false }) });
      await settle();
      expect(note()!.textContent).toBe("Your own skin package is worn instead of Venue: Fernlight. Its layout, accent and faces are the package's; your other colours and corners still apply. It is chosen in Studio › Skins.");
      expect(note()!.querySelector("a")).toBeNull();
    });

    it("links to Studio's Skins, in a new tab, for someone who manages Studio", async () => {
      await draw({ skinPackage: () => Promise.resolve({ name: "Fernlight", server: false }), mayOpenStudio: () => Promise.resolve(true) });
      await settle();
      const link = note()!.querySelector<HTMLAnchorElement>("a")!;
      expect(link.getAttribute("href")).toBe("/studio/add-ons#skins");
      expect(link.target).toBe("_blank");
      expect(link.rel).toBe("noopener");
      expect(link.textContent).toBe("Open Studio › Skins (opens in a new tab)");
    });

    it("says the server's admin chose it for every venue, and who can change it", async () => {
      await draw({ skinPackage: () => Promise.resolve({ name: "Fernlight", server: true }) });
      await settle();
      expect(note()!.getAttribute("data-set")).toBe("server");
      expect(note()!.textContent).toBe("Fernlight was chosen by the server's admin for every venue, over Venue. Its layout, accent and faces are the package's; your other colours and corners still apply. Only someone who manages Studio can change it.");
      expect(note()!.querySelector("a")).toBeNull();
    });

    it("keeps the link beside the server's choice for someone who manages Studio", async () => {
      await draw({ skinPackage: () => Promise.resolve({ name: "Fernlight", server: true }), mayOpenStudio: () => Promise.resolve(true) });
      await settle();
      expect(note()!.textContent).toContain("Only someone who manages Studio can change it. Open Studio › Skins");
      expect(note()!.querySelector("a")!.getAttribute("href")).toBe("/studio/add-ons#skins");
    });
  });

  it("tells an install a release behind to update, and draws only the fields its row has", async () => {
    await draw({ settings: { id: 1, venue_name: "Waveform", address: "14 Foundry Lane" } });
    expect(host.textContent).toContain("Update Event Ticketing to choose a skin");
    expect(host.querySelector(".wv-sk-bar")).toBeNull();
    await draw({ settings: { id: 1, venue_name: "Waveform", skin: null, tagline: null, accent: null, accent_dark: null } });
    expect(host.querySelectorAll(".wv-sk-crow")).toHaveLength(1);
    expect(host.querySelector("#wv-sk-tagline")).not.toBeNull();
    expect(host.querySelector("#wv-sk-ann-text")).toBeNull();
  });

  it("is a box office manager's: anyone else is told so", async () => {
    await draw({ mayEdit: false });
    expect(host.textContent).toContain("The skin is a box office manager's to set.");
    expect(host.querySelector(".wv-sk-bar")).toBeNull();
  });
});

describe("the skin pane's pages", () => {
  const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  const pagesCard = () => q('[aria-labelledby="wv-sk-pages-h"]');
  const LIVE = [
    { address: "our-story", title: "Our story", language: "en-US" },
    { address: "private-hire", title: "Private hire", language: "en-US" },
  ];

  it("says how to make pages while the install serves none, and that none is live yet", async () => {
    await draw({ landingPages: () => Promise.resolve(null) });
    await settle();
    expect(pagesCard().textContent).toContain("The Landing pages add-on isn't attached to Event Ticketing. Attach it in Studio › Add-ons to make pages.");
    await draw({ landingPages: () => Promise.resolve([]) });
    await settle();
    expect(pagesCard().textContent).toContain("No page is live yet.");
    expect(pagesCard().querySelector("ul")).toBeNull();
  });

  it("lists the live pages, each opening the site's own address in a new tab", async () => {
    await draw({ landingPages: () => Promise.resolve(LIVE), customerAt: "https://tickets.waveform.example/apps/events/customer/" });
    await settle();
    const links = [...pagesCard().querySelectorAll<HTMLAnchorElement>("li a")];
    expect(links.map((a) => [a.textContent, a.getAttribute("href"), a.target, a.rel])).toEqual([
      ["Our story (opens in a new tab)", "https://tickets.waveform.example/apps/events/customer/pages/our-story", "_blank", "noopener noreferrer"],
      ["Private hire (opens in a new tab)", "https://tickets.waveform.example/apps/events/customer/pages/private-hire", "_blank", "noopener noreferrer"],
    ]);
    expect([...pagesCard().querySelectorAll("code")].map((c) => c.textContent)).toEqual(["/pages/our-story", "/pages/private-hire"]);
  });

  it("lets the announcement link to a live page, saved as its route id", async () => {
    const { saved } = await draw({ landingPages: () => Promise.resolve(LIVE), settings: { ...ROW, announcement_text: "Read how we began." } });
    await settle();
    const select = q<HTMLSelectElement>("#wv-sk-ann-link");
    expect([...select.querySelectorAll('optgroup[label="Your pages"] option')].map((o) => [o.getAttribute("value"), o.textContent])).toEqual([
      ["page:our-story", "Our story"],
      ["page:private-hire", "Private hire"],
    ]);
    await act(async () => {
      select.value = "page:our-story";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await type(q<HTMLInputElement>("#wv-sk-ann-label"), "Our story");
    expect(bar()).toBe("Not live yet: announcement. Buyers still see the live site.");
    await act(async () => makeLive().click());
    expect(saved).toEqual([{ announcement_link: "page:our-story", announcement_link_label: "Our story" }]);
  });

  it("names a page the announcement links to that isn't live, and draws no list for it", async () => {
    await draw({ landingPages: () => Promise.resolve([]), settings: { ...ROW, announcement_text: "Read how we began.", announcement_link: "page:our-story", announcement_link_label: "Our story" } });
    await settle();
    const select = q<HTMLSelectElement>("#wv-sk-ann-link");
    expect(select.value).toBe("page:our-story");
    expect(select.selectedOptions[0]?.textContent).toBe("/pages/our-story (not live: the link is left out)");
    expect(bar()).toBe("Everything here is live.");
  });

  it("lists no pages to anyone but a box office manager", async () => {
    await draw({ mayEdit: false, landingPages: () => Promise.resolve(LIVE) });
    await settle();
    expect(host.textContent).toBe("The skin is a box office manager's to set.");
    expect(host.querySelector('[aria-labelledby="wv-sk-pages-h"]')).toBeNull();
  });
});

describe("the box office's Skin screen", () => {
  /** The demo's box office, as one of its people (Priya is the demo's box office manager). */
  async function boxAs(roles: string[]): Promise<{ app: WaveApp; demo: DemoAdminium; port: DemoBoxOffice }> {
    const demo = new DemoAdminium();
    const port = new DemoBoxOffice(demo.engine, { name: "Theo", roles, email: "theo@waveform.example" });
    const app = new WaveApp({ boxOffice: port, door: demo.door }, "box", { lang: "en-US", theme: "light" });
    await app.start({ timers: false });
    await settle(app);
    return { app, demo, port };
  }
  /** The box office's values, once every read they start has been answered. */
  async function settle(app: WaveApp): Promise<void> {
    for (let i = 0; i < 8; i += 1) {
      renderVals(app);
      await app.idle();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  const navIds = (app: WaveApp) => ((renderVals(app)["bo"] as { nav: { id: string }[] }).nav ?? []).map((n) => n.id);
  const paneOf = (app: WaveApp) => (renderVals(app)["bo"] as { skinPane: SkinPaneProps | null }).skinPane;

  it("is in a box office manager's nav, and its save reaches the venue's row", async () => {
    const { app, demo } = await boxAs(["box-office-manager"]);
    expect(navIds(app)).toContain("skin");
    boxOf(app).go("skin");
    await settle(app);
    const pane = paneOf(app)!;
    expect(pane.mayEdit).toBe(true);
    expect(Object.keys(pane.settings!)).toEqual(expect.arrayContaining(["skin", "tagline", ...THEME_COLUMNS]));
    expect(await pane.save({ skin: "editorial", announcement_text: "Doors at seven tonight" })).toBe(true);
    await settle(app);
    const row = demo.world.all("settings")[0]!;
    expect([row["skin"], row["announcement_text"]]).toEqual(["editorial", "Doors at seven tonight"]);
  });

  it("is not in the box office's or the door's nav, tells the box office whose it is, and refuses its write", async () => {
    const { app, demo, port } = await boxAs(["box-office"]);
    expect(navIds(app)).not.toContain("skin");
    expect(navIds(app)).toContain("settings");
    boxOf(app).go("skin");
    await settle(app);
    expect(paneOf(app)!.mayEdit).toBe(false);
    // The box office keeps the venue's other settings; its write of the look is refused, as Adminium refuses it.
    const id = demo.world.all("settings")[0]!.id;
    await expect(port.update("settings", id, { skin: "poster" })).rejects.toMatchObject({ status: 403 });
    await expect(port.update("settings", id, { hold_minutes: 12 })).resolves.toBeDefined();
    expect(demo.world.all("settings")[0]!["skin"]).not.toBe("poster");
    const door = await boxAs(["door"]);
    expect(navIds(door.app)).not.toContain("skin");
  });
});
