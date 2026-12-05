/**
 * The audience side's slots: where each is, what it is given, and what never
 * is one. Drawn by the server renderer from the demo's own venue, as the site
 * draws it, with no skin worn: each slot's wrapper (`data-slot`) holds the
 * venue's own drawing. The browser run (`e2e/visual/audience.visual.ts`)
 * proves the drawing is the venue's, pixel for pixel.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { renderVals } from "../../app/vals/base.ts";
import { WaveApp } from "../../app/wave.ts";
import { DemoAdminium } from "../../demo/adminium.ts";
import { AudienceView } from "../AudienceView.tsx";
import { ValuesContext } from "./context.ts";
import { HOST_DRAWERS } from "./hosts.tsx";
import { FREE_VIEWS, HOSTS, RULES_SLOTS, SLOT_HOSTS, type SlotId, type SlotProps } from "./props.ts";
import { ROUTES, routeOf } from "./routes.ts";
import { WORDS } from "./slot.tsx";
import { VENUE } from "./venue.tsx";

vi.setConfig({ testTimeout: 60_000 });

/** The demo's audience site, after the venue has answered. */
async function site(width = 1280): Promise<WaveApp> {
  const demo = new DemoAdminium();
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  app.setState({ width });
  app.world();
  await app.idle();
  return app;
}

async function page(app: WaveApp): Promise<string> {
  for (let i = 0; i < 5; i += 1) {
    renderVals(app);
    await app.idle();
  }
  return renderToStaticMarkup(<AudienceView v={renderVals(app)} />);
}

const slotsIn = (html: string) => [...html.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1]!);
const mainOf = (html: string) => /<main[\s\S]*<\/main>/.exec(html)?.[0] ?? "";

describe("the slots", () => {
  it("cut What's on into the header, tonight's hero, its lists with a card slot for each show, and the footer", async () => {
    const html = await page(await site());
    const slots = slotsIn(html);
    expect(slots[0]).toBe("header");
    expect(slots.at(-1)).toBe("footer");
    expect(slots.filter((s) => s !== "show.card")).toEqual(["header", "home.hero", "home.week", "home.soon", "home.coming", "home.announced", "footer"]);
    expect(slots.filter((s) => s === "show.card").length).toBeGreaterThan(4);
    // The filters and the festival band are the venue's own, never a slot: the band sits between this week and on sale soon.
    const band = html.indexOf("Festival · ");
    expect(band).toBeGreaterThan(html.indexOf('data-slot="home.week"'));
    expect(band).toBeLessThan(html.indexOf('data-slot="home.soon"'));
    expect(html.indexOf('aria-label="Kind of night"')).toBeLessThan(html.indexOf('data-slot="home.week"'));
  });

  it("are only the header and the footer on a rules screen, and never inside its main", async () => {
    const app = await site();
    app.openShow(app.world()!.shows.find((s) => s.name === "Neon Circuit")!.id);
    const html = await page(app);
    expect(slotsIn(html)).toEqual([...RULES_SLOTS]);
    expect(mainOf(html)).not.toContain("data-slot");
  });

  it("are the same list in the venue's drawings, the words and the hosts", () => {
    const ids = Object.keys(VENUE).sort();
    expect(Object.keys(WORDS).sort()).toEqual(ids);
    expect(Object.keys(SLOT_HOSTS).sort()).toEqual(ids);
    expect(Object.keys(HOST_DRAWERS).sort()).toEqual([...HOSTS].sort());
    for (const id of ids) for (const host of SLOT_HOSTS[id as SlotId]) expect(HOSTS).toContain(host);
    for (const id of RULES_SLOTS) expect(ids).toContain(id);
  });

  it("name the free screens; every other audience screen is a rules screen", () => {
    expect([...FREE_VIEWS]).toEqual(["home", "page", "404"]);
  });

  it("give a card only words, figures and its own page", async () => {
    const app = await site();
    await page(app);
    const v = renderVals(app) as Record<string, { items?: { to: string; date: { day: string }; status: { tone: string } }[] }>;
    const items = ["slotWeek", "slotSoon", "slotComing", "slotAnnounced"].flatMap((k) => v[k]?.items ?? []);
    expect(items.length).toBeGreaterThan(4);
    for (const item of items) {
      expect(item.to).toMatch(/^show:.+/);
      expect(item.date.day).toMatch(/^\d{2}$/);
      expect(["pos", "warn", "danger", "info", "accent", "muted"]).toContain(item.status.tone);
    }
  });
});

describe("the venue's own header", () => {
  const Header = VENUE.header;
  // The layout the header reads from the page's values: a wide page, nobody signed in.
  const values = { L: { padX: "32px" }, wide: true, nav: [], waveMark: "data:image/svg+xml,", brandLabel: "The Loft — what's on", themeIcon: "moon", s: {} };
  const draw = (brand: SlotProps["header"]["brand"]) =>
    renderToStaticMarkup(
      <ValuesContext.Provider value={values}>
        <Header brand={brand} t={{}} />
      </ValuesContext.Provider>,
    );
  it("draws the name and the waveform while the venue gives no logo or line", () => {
    const html = draw({ name: "The Loft", logo: null, tagline: null });
    expect(html).toContain("The Loft");
    expect(html).not.toContain('data-brand="logo"');
    expect(html).not.toContain('data-brand="tagline"');
  });
  it("draws the owner's logo beside the name and the line under it", () => {
    const html = draw({ name: "The Loft", logo: { url: "https://example.test/logo.png", alt: "The Loft" }, tagline: "Live music on Mill Street" });
    expect(html).toContain('data-brand="logo" src="https://example.test/logo.png" alt=""');
    expect(html).toContain("Live music on Mill Street");
    expect(html).toContain("The Loft");
  });
});

describe("a slot's links", () => {
  it("go only where the venue goes: its routes, a show's page and the venue sheet's sections", () => {
    for (const to of ROUTES) expect(routeOf(to), to).not.toBeNull();
    expect(routeOf("show:12")).toEqual({ kind: "show", id: "12", about: false });
    expect(routeOf("about:12")).toEqual({ kind: "show", id: "12", about: true });
    expect(routeOf("accessibility")).toEqual({ kind: "venue", sec: "access" });
    for (const to of ["show:", "about:", "https://example.com", "checkout", "confirm", "venue:access", "getting", ""]) expect(routeOf(to), to).toBeNull();
  });

  it("open a show's page, the festival, My tickets and the venue sheet with the page's own navigation", async () => {
    const app = await site();
    await page(app);
    const go = renderVals(app)["goRoute"] as (to: string) => void;
    const neon = app.world()!.shows.find((s) => s.name === "Neon Circuit")!;
    go(`show:${String(neon.id)}`);
    expect([app.state.scr, app.state.evId]).toEqual(["event", neon.id]);
    go("home");
    expect(app.state.scr).toBe("home");
    go("policies");
    expect(app.state.sheet).toMatchObject({ kind: "venue", sec: "policies" });
    go("festival");
    expect(app.world()!.byId.get(app.state.evId!)?.festival).toBe(true);
    go("https://example.com");
    expect(app.world()!.byId.get(app.state.evId!)?.festival).toBe(true);
  });
});
