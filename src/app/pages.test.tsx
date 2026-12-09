/**
 * The venue's Landing pages on the audience site: the config's `pages` taken
 * only as two paths on this site (the list's may name the site format,
 * `?v=2`), the read asking for each page in that format (`?v=2`) and taking
 * its answers only as a one-page site document or the kit's version 1
 * document, a page's route id and its address, and the site drawing a live
 * page at `/pages/<address>` inside its header and footer (in each look, with
 * the legal band under them; in the site format, or in version 1 from a
 * server that still sends it), naming it in the nav after the venue's places and
 * at the end of the footer's links (on a phone the tab bar keeps the venue's
 * three places), the tab named after it and its description given; a draft,
 * an address nobody made and an install with no Landing pages answered with
 * the site's own not-found page; an address that reads like a buyer's link
 * opening the page, not the link; the announcement linking to a live page
 * only.
 */
import { readShopPage } from "@adminiumjs/skin-kit";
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
import { describePage, ownerPages, pageEntry, pagesOf, readPages, servedPage, type ServedPage } from "./pages.ts";
import { docTitle } from "./title.ts";
import { routePath } from "./vals/audience.ts";
import { renderVals } from "./vals/base.ts";
import { WaveApp } from "./wave.ts";

vi.setConfig({ testTimeout: 60_000 });

/** "Our story" as a server without sites (or an Adminium before 0.3.96) serves it: version 1. */
const STORY_V1: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How a foundry on Foundry Lane became two rooms of live music, comedy and talks.",
  language: "en-US",
  blocks: [
    { id: "hero", kind: "hero", heading: "Our story", text: "How a foundry on Foundry Lane became two rooms of live music, comedy and talks." },
    { id: "start", kind: "heading", text: "It started with one night" },
    { id: "start-text", kind: "text", text: "In 2011 a band with nowhere to play asked to borrow the old casting shed for one night." },
    { id: "how", kind: "features", title: "How we run the room", items: [{ icon: "volume-x", heading: "Quiet room", text: "A room off the bar to step out of the noise." }] },
  ],
};

/** The demo's audience site with its Landing pages served or not (or served as `read` answers), the owner's row changed first, at a width. */
async function site(served: boolean, row: Record<string, unknown> = {}, width = 1280, read: (at: string) => ServedPage | null = demoPage): Promise<WaveApp> {
  const demo = new DemoAdminium();
  Object.assign(demo.world.all("settings")[0]!, row);
  if (served) Object.assign(demo.audience, { landingPages: async () => demoPageList(), landingPage: async (at: string) => read(at) });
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
async function at(served: boolean, address: string, skin: SkinId = "venue", width = 1280, read: (at: string) => ServedPage | null = demoPage): Promise<{ app: WaveApp; html: string }> {
  const app = await site(served, {}, width, read);
  await app.arrive(`pages/${address}`, "");
  return { app, html: await drawn(app, skin) };
}

const part = (html: string, from: string, to: string) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)) === -1 ? undefined : html.indexOf(to, html.indexOf(from)));

describe("where the pages are read", () => {
  it("takes the config's pages only as two paths on this site, the list's in the site format or as before", () => {
    const mine = { base: "/apps/events/customer/_pages/", list: "/apps/events/customer/_pages/index.json?v=2" };
    expect(pagesOf(mine)).toEqual(mine);
    // A server without sites names the list as it always did.
    const before = { base: "/apps/events/customer/_pages/", list: "/apps/events/customer/_pages/index.json" };
    expect(pagesOf(before)).toEqual(before);
    for (const bad of [null, "x", [], { base: "https://evil.example/_pages/", list: "/x" }, { base: "//evil.example/", list: "/x" }, { base: "/_pages", list: "/x" }, { base: "/_pages/", list: 3 }, { base: "/_pages/", list: "/x?v=3" }, { base: "/_pages/?v=2", list: "/x" }]) expect(pagesOf(bad), JSON.stringify(bad)).toBeNull();
  });

  it("takes a list's entries, and a page only as a one-page site document or the kit's version 1 document", () => {
    expect([{ address: "our-story", title: " Our story ", language: "en-US" }, { address: "Not Ok", title: "x" }, { address: "x", title: "" }, null].flatMap(pageEntry)).toEqual([{ address: "our-story", title: "Our story", language: "en-US" }]);
    const site = demoPage("our-story")!;
    expect(servedPage(site)).toBe(site);
    expect(servedPage(STORY_V1)).toBe(STORY_V1);
    const doc = site as unknown as Record<string, unknown>;
    for (const bad of [{ ...doc, v: 3 }, { ...doc, pages: [] }, { ...doc, pages: [{}, {}] }, { ...doc, words: [] }, { ...doc, words: null }, { ...doc, defaultLanguage: 1 }, { ...doc, languages: "en-US" }]) expect(servedPage(bad), JSON.stringify(bad).slice(0, 80)).toBeNull();
    for (const bad of [{ ...STORY_V1, v: 2 }, { v: 1, title: "x", description: "", blocks: "no" }, { ...STORY_V1, language: 3 }, { title: "no blocks" }, null, []]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
  });

  it("has a demo page the kit reads as a served site-format page, and a version 1 one it still reads", () => {
    expect(readShopPage(demoPage("our-story"), { kind: "served" })).toMatchObject({ ok: true, format: 2 });
    expect(readShopPage(STORY_V1, { kind: "served" })).toMatchObject({ ok: true, format: 1 });
  });

  it("reads with the site's own cookies, never cached, and any failure as none", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      asked.push([url, init]);
      if (url.endsWith("index.json?v=2")) return new Response(JSON.stringify({ pages: demoPageList() }));
      if (url.endsWith("/our-story?v=2")) return new Response(JSON.stringify(demoPage("our-story")));
      if (url.endsWith("/as-before?v=2")) return new Response(JSON.stringify(STORY_V1));
      if (url.endsWith("/old-shape?v=2")) return new Response(JSON.stringify({ address: "old-shape", title: "Old", description: "x", blocks: [] }));
      return new Response("", { status: 404 });
    }) as typeof fetch;
    const read = readPages({ base: "/c/_pages/", list: "/c/_pages/index.json?v=2" }, fetchImpl);
    expect(await read.list()).toEqual(demoPageList());
    expect(await read.page("our-story")).toEqual(demoPage("our-story"));
    // A server without sites sends version 1 to the same ask: read as before.
    expect(await read.page("as-before")).toEqual(STORY_V1);
    expect(await read.page("old-shape")).toBeNull();
    expect(await read.page("private-hire")).toBeNull();
    expect(await read.page("../x")).toBeNull();
    expect(asked.every(([, init]) => init?.credentials === "same-origin" && init.cache === "no-store")).toBe(true);
    expect(asked.map(([url]) => url)).toEqual(["/c/_pages/index.json?v=2", "/c/_pages/our-story?v=2", "/c/_pages/as-before?v=2", "/c/_pages/old-shape?v=2", "/c/_pages/private-hire?v=2"]);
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
    expect(html).toMatch(/<article class="kit-page kit-page-site"[^>]*data-format="2"/);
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

  it("draws a version 1 page as before, from a server that still sends one, its tab and description its own", async () => {
    const { app, html } = await at(true, "our-story", "venue", 1280, (address) => (address === "our-story" ? structuredClone(STORY_V1) : null));
    expect(html).toMatch(/data-format="1"/);
    expect(html).toContain("It started with one night");
    expect(part(html, `<nav aria-label="Main"`, "</nav>")).toMatch(/aria-current="page"[^>]*>Our story</);
    expect(html).not.toContain("This page doesn&#x27;t exist");
    expect(docTitle(app)).toBe("Our story · Waveform");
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
