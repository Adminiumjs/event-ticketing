/**
 * THE OWNER'S THEME ON THE AUDIENCE SITE, DRAWN (server-side, from the demo
 * venue's own row): What's on's sections in the owner's order with a hidden
 * one gone (and the venue's name as the page's heading when the hero is
 * hidden), the announcement above the header on every screen in each look,
 * its link dropped when it goes where the site can't, the footer's own lines
 * in place of the © line and the venue's pages elsewhere; a Skin preview's
 * values read over the saved row, the skin included; a row a release behind
 * drawn as the venue's own.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { showPreview, stopPreview } from "../../app/skinPreview.ts";
import { renderVals } from "../../app/vals/base.ts";
import { WaveApp } from "../../app/wave.ts";
import { DemoAdminium } from "../../demo/adminium.ts";
import { AudienceView } from "../AudienceView.tsx";
import { WornSkin, type SkinId } from "../skins/index.ts";

vi.setConfig({ testTimeout: 60_000 });

afterEach(() => stopPreview());

/** The demo's audience site with the owner's theme on its row, after the venue has answered. */
async function site(theme: Record<string, unknown> = {}): Promise<WaveApp> {
  const demo = new DemoAdminium();
  Object.assign(demo.world.all("settings")[0]!, theme);
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  app.setState({ width: 1280 });
  app.world();
  await app.idle();
  return app;
}

async function page(app: WaveApp, skin: SkinId = "venue"): Promise<string> {
  for (let i = 0; i < 5; i += 1) {
    renderVals(app);
    await app.idle();
  }
  return renderToStaticMarkup(
    <WornSkin.Provider value={skin}>
      <AudienceView v={renderVals(app)} />
    </WornSkin.Provider>,
  );
}

const headings = (html: string) => [...html.matchAll(/<h([12])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => m[2]!.replace(/<[^>]+>/g, "").trim());
const before = (html: string, a: string, b: string) => html.indexOf(a) !== -1 && html.indexOf(a) < html.indexOf(b);

const ANN = { announcement_text: "Summer passes are on sale.", announcement_link: "tickets", announcement_link_label: "See my tickets" };

describe("What's on's sections", () => {
  it("are the venue's own order while the owner sets none", async () => {
    const html = await page(await site());
    expect(headings(html).filter((h) => ["This week", "On sale soon", "Coming up", "Just announced"].includes(h))).toEqual(["This week", "On sale soon", "Coming up", "Just announced"]);
    expect(html).toContain('id="hero-h"');
  });

  it("follow the owner's order, a hidden one gone; a hidden hero leaves the venue's name as the page's heading", async () => {
    const html = await page(await site({ home_sections: "announced,soon,-hero,week,coming,festival" }));
    expect(headings(html).filter((h) => ["This week", "On sale soon", "Coming up", "Just announced"].includes(h))).toEqual(["Just announced", "On sale soon", "This week", "Coming up"]);
    expect(html).not.toContain('id="hero-h"');
    expect(html).toMatch(/<h1 class="wv-sr">Waveform<\/h1>/);
    // The filters stay right above the first list.
    expect(before(html, 'aria-label="Kind of night"', "Just announced")).toBe(true);
  });

  it("put the hero where the owner put it, the filters with the first lists", async () => {
    const html = await page(await site({ home_sections: "week,hero" }));
    expect(before(html, 'aria-label="Kind of night"', 'id="hero-h"')).toBe(true);
    expect(before(html, "This week", 'id="hero-h"')).toBe(true);
    expect(before(html, 'id="hero-h"', "On sale soon")).toBe(true);
  });
});

describe("the announcement", () => {
  for (const skin of ["venue", "poster", "editorial", "afterhours"] as const) {
    it(`${skin}: above the header on What's on and on a rules screen, its link where it goes`, async () => {
      const app = await site(ANN);
      const html = await page(app, skin);
      const ann = /<div role="region" aria-label="Announcement" class="(wv|sk)-ann"[^>]*>[\s\S]*?<\/div>/.exec(html)?.[0] ?? "";
      expect(ann).toContain("Summer passes are on sale.");
      expect(ann).toMatch(/<a href="[^"]*my-tickets"[^>]*>See my tickets<\/a>/);
      expect(before(html, "Summer passes are on sale.", "<header")).toBe(true);
      // Its ground: the venue's and Poster's on the accent, Afterhours' on the lime, Editorial's on the page.
      expect(ann).toContain(skin === "editorial" ? 'class="sk-ann"><p' : skin === "afterhours" ? 'data-on="accent-2"' : 'data-on="accent"');
      app.go("tickets");
      await app.idle();
      expect(await page(app, skin)).toContain("Summer passes are on sale.");
    });
  }

  it("is not drawn while switched off or unwritten, and drops a link the site can't open now", async () => {
    expect(await page(await site({ ...ANN, announcement_on: false }))).not.toContain("Summer passes");
    expect(await page(await site({ announcement_text: "  " }))).not.toContain('aria-label="Announcement"');
    const noAccounts = await page(await site({ ...ANN, accounts_on: false }));
    expect(noAccounts).toContain("Summer passes are on sale.");
    expect(noAccounts).not.toContain("See my tickets");
    // A link that is no route of the site's and no https: or mailto: address is never drawn.
    expect(await page(await site({ ...ANN, announcement_link: "javascript:alert(1)" }))).not.toContain("javascript:");
  });
});

describe("the footer's own lines", () => {
  const OWN = { footer_contact: "Box office open Tue to Sat\nCall us on 555 0142", footer_links: "Instagram https://instagram.com/waveform\nFacebook javascript:alert(1)" };

  for (const skin of ["venue", "poster", "editorial", "afterhours"] as const) {
    it(`${skin}: take the © line's place, with the venue's pages elsewhere`, async () => {
      const plain = await page(await site(), skin);
      expect(plain).toMatch(/© \d{4} Waveform/);
      const html = await page(await site(OWN), skin);
      expect(html).not.toMatch(/© \d{4} Waveform/);
      const prefix = skin === "venue" ? "wv" : "sk";
      expect(html).toContain(`<span class="${prefix}-own-line">Box office open Tue to Sat</span><span class="${prefix}-own-line">Call us on 555 0142</span>`);
      expect(html).toContain(`<a href="https://instagram.com/waveform" class="${prefix}-social-link" rel="noopener noreferrer">Instagram</a>`);
      expect(html).not.toContain("javascript:");
    });
  }
});

describe("a Skin preview", () => {
  it("is read over the saved row: the line, the announcement and the sections as the pane holds them", async () => {
    const app = await site({ tagline: "Saved line" });
    showPreview({ tagline: "Previewed line", announcement_text: "Only in this tab", home_sections: "-week", skin: "afterhours", heading_face: "<script>" });
    const v = renderVals(app);
    expect((v["slotHeader"] as { brand: { tagline: string } }).brand.tagline).toBe("Previewed line");
    expect((v["slotAnnouncement"] as { text: string }).text).toBe("Only in this tab");
    expect(v["homeAfter"]).not.toContain("week");
    stopPreview();
    expect((renderVals(app)["slotHeader"] as { brand: { tagline: string } }).brand.tagline).toBe("Saved line");
    expect(renderVals(app)["slotAnnouncement"]).toBeNull();
  });
});

describe("a row a release behind", () => {
  it("draws the venue's own: no announcement, the © line, the venue's order", async () => {
    const demo = new DemoAdminium();
    const row = demo.world.all("settings")[0]!;
    for (const column of Object.keys(row)) if (/^(announcement|footer|home_sections|page_bg|surface_bg|accent_2|heading_face|text_face|shape|skin|tagline|accent)/.test(column)) delete row[column];
    const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
    await app.start({ timers: false });
    app.setState({ width: 1280 });
    const html = await page(app);
    expect(html).not.toContain('aria-label="Announcement"');
    expect(html).toMatch(/© \d{4} Waveform/);
    expect(html).toContain('id="hero-h"');
  });
});
