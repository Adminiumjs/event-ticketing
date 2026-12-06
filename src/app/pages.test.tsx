/**
 * The venue's Landing pages on the audience site: the config's `pages` taken
 * only as two paths on this site, the read's answers taken only in the kit's
 * shape, a page's route id and its address, and the site drawing a live page
 * at `/pages/<address>` inside its header and footer (in each look, with the
 * legal band under them), naming it in the nav after the venue's places and
 * at the end of the footer's links (on a phone the tab bar keeps the venue's
 * three places), the tab named after it and its description given; a draft,
 * an address nobody made and an install with no Landing pages answered with
 * the site's own not-found page; an address that reads like a buyer's link
 * opening the page, not the link; the announcement linking to a live page
 * only.
 */
import { Window } from "happy-dom";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { DemoAdminium } from "../demo/adminium.ts";
import { demoPage, demoPageList } from "../demo/pages.ts";
import { AudienceView } from "../view/AudienceView.tsx";
import { pageRoute, routeOf } from "../view/skin/routes.ts";
import { WornSkin, type SkinId } from "../view/skins/index.ts";
import { draftOf, columnsOf } from "./skinDraft.ts";
import { announcementTarget } from "./theme.ts";
import { describePage, ownerPages, pageEntry, pagesOf, readPages, servedPage } from "./pages.ts";
import { docTitle } from "./title.ts";
import { routePath } from "./vals/audience.ts";
import { renderVals } from "./vals/base.ts";
import { WaveApp } from "./wave.ts";

vi.setConfig({ testTimeout: 60_000 });

/** The demo's audience site with its Landing pages served or not, the owner's row changed first, at a width. */
async function site(served: boolean, row: Record<string, unknown> = {}, width = 1280): Promise<WaveApp> {
  const demo = new DemoAdminium();
  Object.assign(demo.world.all("settings")[0]!, row);
  if (served) Object.assign(demo.audience, { landingPages: async () => demoPageList(), landingPage: async (at: string) => demoPage(at) });
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  app.setState({ width });
  app.world();
  await app.idle();
  return app;
}

async function drawn(app: WaveApp, skin: SkinId = "venue"): Promise<string> {
  for (let i = 0; i < 6; i += 1) {
    renderVals(app);
    await app.idle();
  }
  return renderToStaticMarkup(
    <WornSkin.Provider value={skin}>
      <AudienceView v={renderVals(app)} />
    </WornSkin.Provider>,
  );
}

/** The page at an address, as a link to it opens it. */
async function at(served: boolean, address: string, skin: SkinId = "venue", width = 1280): Promise<{ app: WaveApp; html: string }> {
  const app = await site(served, {}, width);
  await app.arrive(`pages/${address}`, "");
  return { app, html: await drawn(app, skin) };
}

const part = (html: string, from: string, to: string) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)) === -1 ? undefined : html.indexOf(to, html.indexOf(from)));

describe("where the pages are read", () => {
  it("takes the config's pages only as two paths on this site", () => {
    expect(pagesOf({ base: "/apps/events/customer/_pages/", list: "/apps/events/customer/_pages/index.json" })).toEqual({ base: "/apps/events/customer/_pages/", list: "/apps/events/customer/_pages/index.json" });
    for (const bad of [null, "x", [], { base: "https://evil.example/_pages/", list: "/x" }, { base: "//evil.example/", list: "/x" }, { base: "/_pages", list: "/x" }, { base: "/_pages/", list: 3 }]) expect(pagesOf(bad)).toBeNull();
  });

  it("takes a list's entries and a page only in the kit's shape", () => {
    expect([{ address: "our-story", title: " Our story ", language: "en-US" }, { address: "Not Ok", title: "x" }, { address: "x", title: "" }, null].flatMap(pageEntry)).toEqual([{ address: "our-story", title: "Our story", language: "en-US" }]);
    expect(servedPage(demoPage("our-story"))?.title).toBe("Our story");
    expect(servedPage({ v: 2, title: "x", description: "", blocks: [] })).toBeNull();
    expect(servedPage({ v: 1, title: "x", description: "", blocks: "no" })).toBeNull();
  });

  it("reads with the site's own cookies, never cached, and any failure as none", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      asked.push([url, init]);
      if (url.endsWith("index.json")) return new Response(JSON.stringify({ pages: demoPageList() }));
      if (url.endsWith("/our-story")) return new Response(JSON.stringify(demoPage("our-story")));
      return new Response("", { status: 404 });
    }) as typeof fetch;
    const read = readPages({ base: "/c/_pages/", list: "/c/_pages/index.json" }, fetchImpl);
    expect(await read.list()).toEqual(demoPageList());
    expect((await read.page("our-story"))?.title).toBe("Our story");
    expect(await read.page("private-hire")).toBeNull();
    expect(await read.page("../x")).toBeNull();
    expect(asked.every(([, init]) => init?.credentials === "same-origin" && init.cache === "no-store")).toBe(true);
    expect(asked.map(([url]) => url)).toEqual(["/c/_pages/index.json", "/c/_pages/our-story", "/c/_pages/private-hire"]);
    const down = readPages({ base: "/c/_pages/", list: "/c/_pages/index.json" }, (async () => Promise.reject(new Error("down"))) as typeof fetch);
    expect([await down.list(), await down.page("our-story")]).toEqual([[], null]);
  });

  it("names the Landing pages first, then a skin's own at another address: the Landing page wins an address both have", () => {
    expect(ownerPages(demoPageList(), [{ address: "our-story", title: "Skin's story" }, { address: "the-bar", title: "The bar" }])).toEqual([
      { address: "our-story", title: "Our story" },
      { address: "the-bar", title: "The bar" },
    ]);
  });

  it("gives the document the page's description while it shows, and puts the one before back", () => {
    const doc = new Window().document as unknown as Document;
    const off = describePage(doc, "How a foundry became two rooms.");
    expect(doc.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe("How a foundry became two rooms.");
    off();
    expect(doc.head.querySelector('meta[name="description"]')).toBeNull();
    const meta = doc.createElement("meta");
    meta.name = "description";
    meta.content = "The venue";
    doc.head.append(meta);
    const again = describePage(doc, "Our story");
    expect(meta.content).toBe("Our story");
    again();
    expect(meta.content).toBe("The venue");
  });
});

describe("a page's route and address", () => {
  it("is a route id only for an address the pages' rule takes, at pages/<address>", () => {
    expect(routeOf("page:our-story")).toEqual({ kind: "page", address: "our-story" });
    for (const bad of ["page:Not Ok", "page:", "page:../x", "page:-x"]) expect(routeOf(bad)).toBeNull();
    expect(pageRoute("our-story")).toBe("page:our-story");
    expect(pageRoute("Our Story")).toBeNull();
    expect(routePath(null, null, "page:our-story")).toBe("pages/our-story");
  });

  it("opens the page screen from its address, even one that reads like a buyer's link or a place of the site's", async () => {
    const app = await site(true);
    for (const address of ["our-story", "o", "c", "t", "confirm", "legal", "cancel", "my-tickets", "terms", "events"]) {
      await app.arrive(`pages/${address}`, "#abc");
      expect([app.state.scr, app.state.page], address).toEqual(["page", address]);
    }
    // An address the rule refuses is no page: What's on stays.
    app.go("home");
    for (const bad of ["pages/Our-Story", "pages/a/b", "pages/%2e%2e", "pages/"]) {
      await app.arrive(bad, "");
      expect(app.state.scr, bad).toBe("home");
    }
  });
});

describe("the site at /pages/<address>", () => {
  it("draws a live page inside the header and the footer, the legal band under them, named in the nav and the footer", async () => {
    const { app, html } = await at(true, "our-story");
    expect(html).toContain("It started with one night");
    expect(html).toContain("kit-page");
    expect(html).toContain('data-slot="header"');
    expect(html).toContain('data-slot="footer"');
    expect(html).toContain('class="wv-band');
    expect(html).not.toContain("This page doesn&#x27;t exist");
    // The nav: the venue's places, then the page, marked as the one on screen.
    const nav = part(html, `<nav aria-label="Main"`, "</nav>");
    expect([...nav.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((m) => m[1])).toEqual(["What&#x27;s on", "Festival", "My tickets", "Our story"]);
    expect(nav).toMatch(/aria-current="page"[^>]*>Our story</);
    // The footer's links end with it.
    const footer = part(html, 'data-slot="footer"', "</footer>");
    expect(footer.indexOf("Our story")).toBeGreaterThan(footer.indexOf("Policies"));
    // The tab names the page.
    expect(docTitle(app)).toBe("Our story · Waveform");
    // A page is a free screen: the main carries no rules mark.
    expect(html).not.toMatch(/<main id="wv-main" data-kit-rules-main/);
  });

  it("keeps the tab bar the venue's own places on a phone, with the page at the foot", async () => {
    const { html } = await at(true, "our-story", "venue", 390);
    const bars = [...html.matchAll(/<nav aria-label="Main"[\s\S]*?<\/nav>/g)].map((m) => m[0]);
    expect(bars).toHaveLength(1);
    expect(bars[0]).not.toContain("Our story");
    expect(part(html, 'data-slot="footer"', "</footer>")).toContain("Our story");
  });

  it("is drawn in every built-in skin, named in its nav", async () => {
    for (const skin of ["poster", "editorial", "afterhours"] as const) {
      const { html } = await at(true, "our-story", skin);
      expect(html, skin).toContain("It started with one night");
      expect(part(html, 'class="sk-nav"', "</nav>"), skin).toMatch(/aria-current="page"[^>]*>Our story</);
    }
  });

  it("answers a draft, and an address nobody made, with the site's own not-found page", async () => {
    for (const address of ["private-hire", "nobody-made-this"]) {
      const { app, html } = await at(true, address);
      expect(html, address).toContain("This page doesn&#x27;t exist");
      expect(html, address).not.toContain("It started with one night");
      expect(docTitle(app), address).toBe("This page doesn't exist · Waveform");
    }
  });

  it("shows no pages at all without the Landing pages add-on", async () => {
    const { app, html } = await at(false, "our-story");
    expect(html).toContain("This page doesn&#x27;t exist");
    expect(html).not.toContain(">Our story<");
    expect(app.landingList()).toEqual([]);
    // What's on names none either.
    app.go("home");
    expect(await drawn(app)).not.toContain(">Our story<");
  });
});

describe("the announcement's link to a page", () => {
  const ANN = { announcement_text: "Read how the venue began.", announcement_link: "page:our-story", announcement_link_label: "Our story" };

  it("is a link the announcement takes, kept by the Skin pane as the page's route id", () => {
    expect(announcementTarget("page:our-story")).toBe("page:our-story");
    expect(announcementTarget("page:Our Story")).toBeNull();
    const draft = draftOf(ANN);
    expect(draft.annLinkKind).toBe("page:our-story");
    expect(columnsOf(draft)["announcement_link"]).toBe("page:our-story");
  });

  it("links the page while it is live, and is left without its link otherwise", async () => {
    const live = await drawn(await site(true, ANN));
    expect(part(live, 'aria-label="Announcement"', "</div>")).toMatch(/<a href="[^"]*pages\/our-story"[^>]*>Our story<\/a>/);
    const gone = await drawn(await site(false, ANN));
    expect(gone).toContain("Read how the venue began.");
    expect(part(gone, 'aria-label="Announcement"', "</div>")).not.toContain("<a ");
  });
});
