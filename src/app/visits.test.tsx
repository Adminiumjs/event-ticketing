// @vitest-environment happy-dom
/**
 * VISIT COUNTING on the audience site (Adminium 0.3.97, `visits.ts`):
 *
 *   - every screen the site draws is named by a key of the manifest's customer `routes`, or by nothing (the gate, the
 *     page nobody found);
 *   - each screen the buyer is shown is told to Adminium once, by that name, on each change; a render that changes no
 *     screen tells it nothing; an event's page, a legal page and one of the venue's pages are a new screen for each
 *     one they show; the screen told is the one drawn (the gate's nothing);
 *   - an event whose page is opened is read by its key once (a look at it);
 *   - the box office tells nothing, and the demo's door has neither.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DemoAdminium } from "../demo/adminium.ts";
import { CUSTOMER_ROUTES } from "../manifest/build.ts";
import { AUDIENCE_VIEWS } from "../surface-nav.ts";
import { setGate } from "./gate.ts";
import { lookedEvent, SCREEN_NAMES, shownScreen } from "./visits.ts";
import { WaveApp } from "./wave.ts";
import { WaveRoot } from "./WaveRoot.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// Each case draws the whole venue, more than once: on a busy machine that outruns the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

let root: Root | null = null;
let host: HTMLElement | null = null;

async function settle(app: WaveApp): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await app.idle();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

/** The audience site over the demo, its door counting: what it was told, in order. */
async function load(persona: "audience" | "box" = "audience") {
  const demo = new DemoAdminium();
  const told: string[] = [];
  Object.assign(demo.audience, {
    seen: (screen: string) => void told.push(`seen ${screen}`),
    looked: (id: string) => void told.push(`looked ${id}`),
  });
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, persona, { lang: "en-US", theme: "light" });
  app.demo = { onClock: (fn) => demo.onClock(fn) };
  await app.start({ timers: false });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(<WaveRoot app={app} />);
  });
  await settle(app);
  const shows = app.world()?.shows.filter((s) => !s.festival) ?? [];
  return { app, told, shows };
}

afterEach(async () => {
  setGate(null);
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
});

describe("the screens' names", () => {
  it("are the manifest's customer routes, for every screen but the gate and the page nobody found", () => {
    const routes = Object.keys(CUSTOMER_ROUTES);
    for (const view of AUDIENCE_VIEWS) {
      const name = SCREEN_NAMES[view];
      if (view === "gate" || view === "404") expect(name, view).toBeNull();
      else expect(routes, view).toContain(name);
    }
    expect(SCREEN_NAMES["festival"]).toBe("event");
  });

  it("make an event's page, a legal page and one of the venue's pages a new screen for each one", () => {
    const at = (key: string) => ({ scr: { home: false, [key]: true }, loading: false });
    expect(shownScreen(at("event"), { id: "12" }, null)).toBe("event\n12");
    expect(shownScreen(at("festival"), { id: "13" }, null)).toBe("event\n13");
    expect(shownScreen(at("legal"), { id: null }, "terms")).toBe("legal\nterms");
    expect(shownScreen(at("page"), { id: null }, "our-story")).toBe("page\nour-story");
    expect(shownScreen(at("tickets"), { id: "12" }, null)).toBe("myTickets");
    for (const none of [at("gate"), at("404"), { scr: { home: true }, loading: true }, {}]) expect(shownScreen(none, { id: null }, null), JSON.stringify(none)).toBeNull();
    expect(lookedEvent(at("event"), { id: "12" })).toBe("12");
    expect(lookedEvent(at("checkout"), { id: "12" })).toBeNull();
  });
});

describe("each screen the buyer is shown", () => {
  it("is told once, by its name, on each change, and never again for a render that changes no screen", async () => {
    const { app, told } = await load();
    expect(told).toEqual(["seen home"]);
    await act(async () => app.go("legal", { page: "terms" }));
    await settle(app);
    await act(async () => app.go("legal", { page: "privacy" }));
    await settle(app);
    expect(told).toEqual(["seen home", "seen legal", "seen legal"]);
    // Drawn again with nothing new to show: told nothing.
    await act(async () => app.setState({ width: 700 }));
    await settle(app);
    expect(told).toEqual(["seen home", "seen legal", "seen legal"]);
  });

  it("reads an event once when its page opens, and each other event's page is a new screen", async () => {
    const { app, told, shows } = await load();
    expect(shows.length).toBeGreaterThan(1);
    told.length = 0;
    await act(async () => app.openShow(shows[0]!.id));
    await settle(app);
    expect([...told].sort()).toEqual([`looked ${String(shows[0]!.id)}`, "seen event"]);
    await act(async () => app.setState({ width: 700 }));
    await settle(app);
    expect(told.length).toBe(2);
    await act(async () => app.openShow(shows[1]!.id));
    await settle(app);
    expect([...told].sort()).toEqual([`looked ${String(shows[0]!.id)}`, `looked ${String(shows[1]!.id)}`, "seen event", "seen event"]);
  });

  it("is nothing for an event nobody has, or a legal page that is none", async () => {
    const { app, told } = await load();
    told.length = 0;
    await act(async () => app.go("event", { evId: 987654, pendingSlug: null }));
    await settle(app);
    await act(async () => app.go("legal", { page: "nothing-here" }));
    await settle(app);
    expect(told).toEqual([]);
  });

  it("is never the gate's", async () => {
    const { app, told } = await load();
    told.length = 0;
    await act(async () => setGate("closed"));
    await act(async () => app.go("home"));
    await settle(app);
    expect(told).toEqual([]);
    await act(async () => app.go("legal", { page: "terms" }));
    await settle(app);
    expect(told).toEqual(["seen legal"]);
  });

  it("is never the box office's", async () => {
    const { told } = await load("box");
    expect(told).toEqual([]);
  });

  it("is the demo door's to leave out: it has neither", () => {
    const demo = new DemoAdminium();
    expect("seen" in demo.audience).toBe(false);
    expect("looked" in demo.audience).toBe(false);
    expect("visits" in demo.audience).toBe(false);
  });
});
