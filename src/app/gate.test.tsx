/**
 * The customer surface's gate: the config's surface read as text only, the
 * site's fetch hearing each refusal for the surface's own reason, what opens
 * behind each gate (the legal pages and "Cancel a contract" always, the
 * sign-in where the visitor may yet sign in, a page opened by its own link),
 * the way to another surface's home, the audience's door reading a list the
 * surface keeps from the visitor as none (its settings still read), a sign-in
 * link for another surface leaving for it, and the site drawn behind each
 * gate: no nav, no tab bar, no announcement, no pages, the footer linking
 * nothing the gate keeps shut, the legal band kept.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminiumAudience } from "../data/adminiumAudience.ts";
import { ApiError } from "../data/wire.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { demoPage, demoPageList } from "../demo/pages.ts";
import { AudienceView } from "../view/AudienceView.tsx";
import { WornSkin, type SkinId } from "../view/skins/index.ts";
import { drawnScreen, EARS, gateNow, leaveForHome, leaving, listenForSurface, OPEN_PAST_GATE, setGate, surfaceOf, type Gate } from "./gate.ts";
import { docTitle } from "./title.ts";
import { renderVals } from "./vals/base.ts";
import { WaveApp, type Screen } from "./wave.ts";

vi.setConfig({ testTimeout: 60_000 });

afterEach(() => setGate(null));

describe("the surface the page was served for", () => {
  it("is read as text only, and one the site cannot read is none", () => {
    expect(surfaceOf({ id: "members", name: " Members ", audience: "group", open: true, primary: "members.waveform.example" })).toEqual({ id: "members", name: "Members", audience: "group", open: true, primary: "members.waveform.example" });
    expect(surfaceOf({ id: "main", name: "", audience: "open", open: false, primary: null })).toEqual({ id: "main", name: null, audience: "open", open: false, primary: null });
    for (const bad of [null, [], "main", { id: "Main", audience: "open", open: true }, { id: "main", audience: "everyone", open: true }, { id: "main", audience: "open", open: "yes" }]) expect(surfaceOf(bad)).toBeNull();
  });
});

describe("the site's fetch", () => {
  const answer = (status: number, body: unknown) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it("hears each refusal for the surface's own reason, and passes the answer on untouched", async () => {
    const heard: Gate[] = [];
    const ears = { refused: (g: Gate) => heard.push(g) };
    for (const [status, code] of [[401, "SURFACE_SIGN_IN_REQUIRED"], [403, "SURFACE_NOT_MEMBER"], [403, "SURFACE_CLOSED"], [403, "FORBIDDEN"], [404, "SURFACE_CLOSED"], [409, "SURFACE_ELSEWHERE"]] as const) {
      const res = await listenForSurface(answer(status, { error: { code } }), ears)("/api/v1/public/records/events_events");
      expect(res.status).toBe(status);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(code);
    }
    expect(heard).toEqual(["sign-in", "not-member", "closed"]);
    // Not an answer it can read: passed on all the same.
    const html = await listenForSurface(vi.fn().mockResolvedValue(new Response("<html>", { status: 403 })) as unknown as typeof fetch, ears)("/x");
    expect(await html.text()).toBe("<html>");
  });

  it("keeps a closed site closed whatever is refused after", () => {
    EARS.refused("sign-in");
    expect(gateNow()).toBe("sign-in");
    EARS.refused("closed");
    EARS.refused("sign-in");
    EARS.refused("not-member");
    expect(gateNow()).toBe("closed");
  });
});

describe("what opens behind a gate", () => {
  it("is the legal pages and Cancel a contract everywhere, the sign-in where the visitor may yet sign in, and a page opened by its own link", () => {
    expect(OPEN_PAST_GATE).toEqual({ closed: ["legal", "cancel"], "sign-in": ["legal", "cancel", "signin"], "not-member": ["legal", "cancel", "signin"] });
    const asked: Screen[] = ["home", "event", "checkout", "tickets", "page", "404", "legal", "cancel", "signin", "friend", "confirm", "going", "offer"];
    expect(asked.map((v) => drawnScreen(v, null))).toEqual(asked);
    expect(asked.map((v) => drawnScreen(v, "closed"))).toEqual(["gate", "gate", "gate", "gate", "gate", "gate", "legal", "cancel", "gate", "friend", "confirm", "gate", "gate"]);
    expect(asked.map((v) => drawnScreen(v, "sign-in"))).toEqual(["signin", "signin", "signin", "signin", "signin", "signin", "legal", "cancel", "signin", "friend", "confirm", "signin", "signin"]);
    expect(asked.map((v) => drawnScreen(v, "not-member"))).toEqual(["gate", "gate", "gate", "gate", "gate", "gate", "legal", "cancel", "signin", "friend", "confirm", "gate", "gate"]);
    // An order (or an offer) on screen by its own link, through the link's own key: open past every gate.
    for (const gate of ["closed", "sign-in", "not-member"] as const) expect([drawnScreen("going", gate, true), drawnScreen("offer", gate, true)]).toEqual(["going", "offer"]);
  });
});

describe("leaving for another surface's home", () => {
  it("goes only to an http(s) address with no credentials, never to where the site already is", () => {
    const went: string[] = [];
    const was = leaving.to;
    leaving.to = (url) => void went.push(url);
    try {
      const here = { origin: "https://waveform.example", pathname: "/apps/events/customer/" };
      expect(leaveForHome("https://members.waveform.example", "c#tok", here)).toBe(true);
      expect(leaveForHome("https://waveform.example/apps/events/members", "my-tickets", here)).toBe(true);
      expect(leaveForHome("https://waveform.example/apps/events/customer", "c#tok", here)).toBe(false);
      for (const bad of ["javascript:alert(1)", "https://u:p@evil.example/", "not an address", "", null]) expect(leaveForHome(bad, "c", here)).toBe(false);
      expect(went).toEqual(["https://members.waveform.example/c#tok", "https://waveform.example/apps/events/members/my-tickets"]);
    } finally {
      leaving.to = was;
    }
  });
});

/** A fake Adminium answering by method and path, every answer through the site's own door. */
function fakeServer(answer: (path: string) => { status: number; body: unknown }): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const got = answer(new URL(String(input)).pathname);
    return new Response(JSON.stringify(got.body), { status: got.status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

describe("the audience's door behind a gate", () => {
  it("reads every list the surface keeps from the visitor as none, the venue's settings still read, and hears the gate", async () => {
    const heard: Gate[] = [];
    const server = fakeServer((path) => {
      if (path === "/api/v1/public/records/events_settings") return { status: 200, body: { data: [{ id: "1", venue_name: "Waveform", contact_email: "hello@waveform.example" }] } };
      if (path === "/api/v1/public/legal") return { status: 200, body: { data: { version: 1, texts: {}, identity: null } } };
      return { status: 401, body: { error: { code: "SURFACE_SIGN_IN_REQUIRED", message: "Sign in to open this shop." } } };
    });
    const door = new AdminiumAudience({ baseUrl: "http://venue.test", publishableKey: "pk_customer" }, { fetch: server, storage: null, ears: { refused: (g) => heard.push(g) } });
    const venue = await door.venue();
    expect(venue.settings["venue_name"]).toBe("Waveform");
    expect([venue.events, venue.rooms, venue.types, venue.days, venue.acts, venue.questions]).toEqual([[], [], [], [], [], []]);
    expect(heard).toContain("sign-in");
    // Any other refusal is still said.
    const down = new AdminiumAudience({ baseUrl: "http://venue.test", publishableKey: "pk_customer" }, { fetch: fakeServer(() => ({ status: 503, body: { error: { code: "INTERNAL", message: "down" } } })), storage: null, ears: { refused: () => undefined } });
    await expect(down.venue()).rejects.toBeInstanceOf(ApiError);
  });

  it("carries where a sign-in link for another surface opens, having spent nothing", async () => {
    const elsewhere = { status: 409, body: { error: { code: "SURFACE_ELSEWHERE", message: "elsewhere", params: { surface: "members", home: "https://members.waveform.example" } } } };
    const door = new AdminiumAudience({ baseUrl: "http://venue.test", publishableKey: "pk_customer" }, { fetch: fakeServer((path) => (path === "/api/v1/public/claim/link/verify" ? elsewhere : { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND" } } })), storage: null, ears: { refused: () => undefined } });
    for (const tried of [door.openSignIn("tok-1"), door.verify("mia@example.com", "123456")]) {
      const error = await tried.then(() => null, (e: unknown) => e);
      expect(error).toBeInstanceOf(ApiError);
      expect([(error as ApiError).code, (error as ApiError).params["home"]]).toEqual(["SURFACE_ELSEWHERE", "https://members.waveform.example"]);
    }
  });
});

describe("a sign-in for another surface, and one the surface does not invite", () => {
  /** The demo site with its door's sign-in answered by `fail`. */
  async function signingIn(fail: ApiError) {
    const demo = new DemoAdminium();
    Object.assign(demo.audience, { openSignIn: () => Promise.reject(fail), verify: () => Promise.reject(fail) });
    const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
    app.demo = { onClock: (fn) => demo.onClock(fn) };
    await app.start({ timers: false });
    await app.idle();
    return app;
  }

  it("leaves for the surface's own address: the same link there, the same code typed there", async () => {
    const went: string[] = [];
    const was = leaving.to;
    leaving.to = (url) => void went.push(url);
    // The page's own address: the venue's main surface.
    vi.stubGlobal("window", { location: { origin: "https://waveform.example", pathname: "/apps/events/customer/" } });
    try {
      const app = await signingIn(new ApiError(409, "SURFACE_ELSEWHERE", { home: "https://members.waveform.example" }));
      await app.arrive("c", "#tok-9");
      app.setState({ si: { ...app.state.si, email: "mia@example.com", digits: ["1", "2", "3", "4", "5", "6"], step: "code" } });
      await app.buyer.verify();
      expect(went).toEqual(["https://members.waveform.example/c#tok-9", "https://members.waveform.example/my-tickets"]);
      // Nothing was called expired or wrong here.
      expect(app.state.si.err).toBeNull();
    } finally {
      leaving.to = was;
      vi.unstubAllGlobals();
    }
  });

  it("puts the site behind the not-invited gate, naming the address typed", async () => {
    const app = await signingIn(new ApiError(403, "SURFACE_NOT_MEMBER"));
    app.setState({ scr: "signin", si: { ...app.state.si, email: "sam.reed@example.com", digits: ["1", "2", "3", "4", "5", "6"], step: "code" } });
    await app.buyer.verify();
    expect(gateNow()).toBe("not-member");
    expect(app.buyer.outsider).toBe("sam.reed@example.com");
    expect(drawnScreen(app.state.scr, gateNow())).toBe("gate");
  });
});

describe("the site behind a gate", () => {
  async function site(gate: Gate | null, scr: Screen, setup: (app: WaveApp) => void = () => undefined, width = 1280, skin: SkinId = "venue"): Promise<{ html: string; app: WaveApp }> {
    const demo = new DemoAdminium();
    Object.assign(demo.audience, { landingPages: async () => demoPageList(), landingPage: async (at: string) => demoPage(at) });
    Object.assign(demo.world.all("settings")[0]!, { announcement_on: true, announcement_text: "Summer passes are on sale now." });
    const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
    app.demo = { onClock: (fn) => demo.onClock(fn) };
    await app.start({ timers: false });
    app.setState({ width });
    setup(app);
    setGate(gate);
    app.go(scr, scr === "page" ? { page: "our-story" } : scr === "legal" ? { page: "terms" } : {});
    for (let i = 0; i < 6; i += 1) {
      renderVals(app);
      await app.idle();
    }
    const html = renderToStaticMarkup(
      <WornSkin.Provider value={skin}>
        <AudienceView v={renderVals(app)} />
      </WornSkin.Provider>,
    );
    return { html, app };
  }

  it("draws the venue as it always was with no gate", async () => {
    const { html } = await site(null, "home");
    expect(html).toContain("Summer passes are on sale now.");
    expect(html).toContain("Our story");
    expect(html).not.toContain("wv-gate");
  });

  it("closed: says so in the venue's name, names none of its places or pages, and keeps the legal band and pages open", async () => {
    for (const scr of ["home", "event", "checkout", "tickets", "page", "404"] as const) {
      const { html, app } = await site("closed", scr);
      expect(html, scr).toContain("This site is closed");
      expect(html, scr).toContain("Waveform isn&#x27;t selling tickets here just now. The legal pages below are still open.");
      expect(html, scr).not.toContain("Summer passes are on sale now.");
      expect(html, scr).not.toContain("Our story");
      expect(html, scr).not.toContain("Getting there");
      expect(html, scr).not.toContain(">What&#x27;s on<");
      expect(html, scr).not.toContain(">Sign in<");
      // The legal band stays.
      expect(html, scr).toMatch(/class="wv-band"/);
      expect(docTitle(app)).toBe("This site is closed · Waveform");
    }
    // The terms page and Cancel a contract open behind it.
    expect((await site("closed", "legal")).html).not.toContain("This site is closed");
    expect((await site("closed", "cancel")).html).not.toContain("This site is closed");
  });

  it("draws no tab bar on a phone behind a gate, in the venue's look and a built-in skin's", async () => {
    for (const skin of ["venue", "poster"] as const) {
      const open = (await site(null, "home", () => undefined, 390, skin)).html;
      const shut = (await site("closed", "home", () => undefined, 390, skin)).html;
      expect(open.match(/<nav aria-label="Main"/g)?.length ?? 0, skin).toBeGreaterThan(0);
      expect(shut, skin).not.toMatch(/<nav aria-label="Main"[^>]*>(?:(?!<\/nav>).)*<button/);
      expect(shut, skin).toContain("This site is closed");
    }
  });

  it("sign-in: the venue's own sign-in wherever the visitor asked, with a word of why", async () => {
    for (const scr of ["home", "tickets", "page", "checkout"] as const) {
      const { html, app } = await site("sign-in", scr);
      expect(html, scr).toContain('class="wv-gate-why"');
      expect(html, scr).toContain("Waveform keeps this site for its guests. Sign in with your email to see it.");
      expect(html, scr).not.toContain("kit-page");
      expect(docTitle(app)).toBe("Sign in · Waveform");
    }
  });

  it("not invited: who is signed in, a way to write to the venue and to sign in with another address", async () => {
    const { html } = await site("not-member", "home", (app) => void (app.buyer.outsider = "sam.reed@example.com"));
    expect(html).toContain("This site is for invited guests");
    expect(html).toContain("You&#x27;re signed in as sam.reed@example.com, which isn&#x27;t on Waveform&#x27;s list.");
    expect(html).toMatch(/href="mailto:[^"]+@[^"]+"/);
    expect(html).toContain("Sign in with another address");
    // A link opened here names nobody: the line says so without an address.
    expect((await site("not-member", "home")).html).toContain("The address you signed in with isn&#x27;t on Waveform&#x27;s list.");
  });

  it("lifts the sign-in gate once someone signs in, reads the site again, and opens What's on", async () => {
    const demo = new DemoAdminium();
    const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "light" });
    app.demo = { onClock: (fn) => demo.onClock(fn) };
    await app.start({ timers: false });
    await app.idle();
    setGate("sign-in");
    app.go("tickets");
    Object.assign(demo.audience, { verify: async (email: string) => ({ email, name: null }) });
    app.setState({ si: { ...app.state.si, email: "mia@example.com", digits: ["1", "2", "3", "4", "5", "6"], step: "code" } });
    await app.buyer.verify();
    expect(gateNow()).toBeNull();
    expect(app.state.scr).toBe("home");
  });

  it("asks for no Landing page while a gate is up", async () => {
    const asked: string[] = [];
    await site("closed", "home", (app) => {
      const port = app.ports.audience!;
      Object.assign(port, { landingPages: async () => (asked.push("list"), demoPageList()), landingPage: async (at: string) => (asked.push(at), demoPage(at)) });
      app.drop("aud:pages");
    });
    expect(asked).toEqual([]);
  });
});
