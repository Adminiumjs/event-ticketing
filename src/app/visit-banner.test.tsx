// @vitest-environment happy-dom
/**
 * THE VISIT BANNER on the audience site (the skin kit's, Adminium 0.3.97):
 *
 *   - mounted once, outside every slot, and "Visit counting" in the legal band beside the legal pages, both on the
 *     audience door's public client, asked once, in the site's language;
 *   - nothing at all where the server counts nothing here, where the read fails, in the demo (no client), or in the
 *     box office.
 */
import { visitBannerWords } from "@adminiumjs/legal-kit";
import type { VisitChoiceClient, VisitChoiceHere, VisitChoiceRead } from "@adminiumjs/skin-kit/visits";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DemoAdminium } from "../demo/adminium.ts";
import { WaveApp } from "./wave.ts";
import { WaveRoot } from "./WaveRoot.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// Each case draws the whole venue, more than once: on a busy machine that outruns the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

const WORDS = visitBannerWords("en-US");
let root: Root | null = null;
let host: HTMLElement | null = null;

/** A server that asks this visitor about measuring, and shows "Visit counting". */
const asking = (over: Partial<VisitChoiceHere> = {}): VisitChoiceHere => ({
  state: "ok",
  ask: ["measure"],
  groups: ["measure"],
  said: {},
  optOut: false,
  footer: true,
  notice: false,
  held: false,
  since: {},
  words: WORDS,
  privacyNotice: "https://venue.example/privacy",
  ...over,
});

/** A public client whose server holds `read`: what it was asked, by language. */
function fakeClient(read: VisitChoiceRead): VisitChoiceClient & { asked: string[] } {
  const fake = {
    asked: [] as string[],
    visitChoice: async (options?: { language?: string }) => {
      fake.asked.push(options?.language ?? "");
      return read;
    },
    answerVisitChoice: async () => read,
    dontMeasureMyVisits: async () => read,
    deleteMyHistory: async () => true,
  };
  return fake;
}

async function load(client: VisitChoiceClient | null, persona: "audience" | "box" = "audience"): Promise<void> {
  const demo = new DemoAdminium();
  if (client !== null) Object.assign(demo.audience, { visits: client });
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, persona, { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(<WaveRoot app={app} />);
  });
  for (let i = 0; i < 8; i += 1) {
    await act(async () => {
      await app.idle();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

const bands = () => document.querySelectorAll('[data-kit-visits="band"]');

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
});

describe("the visit banner", () => {
  it("is drawn once where the server asks, outside every slot, with \"Visit counting\" in the legal band", async () => {
    const client = fakeClient(asking());
    await load(client);
    expect(bands().length).toBe(1);
    const band = bands()[0]!;
    expect(band.querySelector("h2")?.textContent).toBe(WORDS.title);
    expect([...band.querySelectorAll("button")].map((b) => b.textContent)).toEqual([WORDS.acceptAll, WORDS.rejectAll, WORDS.choose]);
    expect(band.closest("[data-slot], header, footer, [data-legal-band], main, [data-wv-scroll]")).toBeNull();
    expect(band.closest("[data-wv-root]")).not.toBeNull();
    expect(document.querySelector("[data-legal-band]")).not.toBeNull();
    const link = document.querySelector("[data-legal-band] [data-kit-visits-link]");
    expect(link?.textContent).toBe(WORDS.footerLink);
    expect(link?.closest('[data-kit-visits="foot"]')?.classList.contains("wv-band-link")).toBe(true);
    expect(document.querySelectorAll("[data-kit-visits-link]").length).toBe(1);
    expect(client.asked).toEqual(["en-US"]);
  });

  // One site each: drawing the venue takes a while, four in one case outran the test's time on a busy machine.
  it.each([
    ["the server counts nothing here", { state: "not-counted", reason: "no-door" } as const],
    ["the page is not on a customer surface", { state: "not-counted", reason: "not-served" } as const],
    ["the read fails", { state: "failed" } as const],
    ["nothing is to be said", asking({ ask: [], footer: false, held: false, notice: false })],
  ])("draws nothing at all where %s", async (_where, read: VisitChoiceRead) => {
    const client = fakeClient(read);
    await load(client);
    expect(client.asked).toEqual(["en-US"]);
    expect(document.querySelector("[data-kit-visits]")).toBeNull();
  });

  it("draws nothing in the demo, which has no public client", async () => {
    await load(null);
    expect(document.querySelector("[data-kit-visits]")).toBeNull();
    expect(document.querySelector("[data-legal-band]")).not.toBeNull();
  });

  it("draws nothing in the box office", async () => {
    const client = fakeClient(asking());
    await load(client, "box");
    expect(document.querySelector("[data-kit-visits]")).toBeNull();
    expect(client.asked).toEqual([]);
  });
});
