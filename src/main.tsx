/*
 * Entry point.
 *
 * The demo build draws the venue's screens on the demo's own Adminium, in the
 * browser. The hosted and standalone builds draw the same screens through the
 * real doors into Adminium (`app/bootAdminium.tsx`), and a build with no
 * Adminium to reach says so and stops: a non-demo build never draws invented
 * rows.
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { appName } from "./i18n/ambient.ts";
import { DEMO } from "./surface.ts";

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root — check index.html");

/** This app's name, as the failure screen says it. */
const BRAND = "Waveform";

/**
 * The headline for a startup failure, chosen by CAUSE.
 *
 * One sentence used to cover every cause: "<Brand> is not connected". It was
 * wrong for most of them and actively misleading for two — an app that reached
 * Adminium, authenticated, and refused only because two databases are serving
 * is not "not connected", and an operator who reads that goes looking for a
 * broken connection instead of the choice the app is actually waiting on.
 *
 * The DETAIL under it already says precisely what happened; this only has to
 * name the KIND of problem without contradicting it.
 */
function titleFor(code: string | null): string {
  switch (code) {
    case "AMBIGUOUS_CONNECTION":
      return `${BRAND} does not know which database to read`;
    case "CONNECTION_PAUSED":
      return `${BRAND}'s database is paused`;
    case "NO_CONNECTION":
      return `${BRAND} is not connected`;
    case "NO_BACKEND":
      return `${BRAND} has no backend configured`;
    default:
      // Reached the server and could not finish: a refused scope, a schema that
      // does not match, an expired session. "Not connected" would be a guess.
      return `${BRAND} could not load its data`;
  }
}

/**
 * The smallest honest "this is not configured" surface.
 *
 * Deliberately plain DOM and inline styles: it has to work when the data layer,
 * and possibly the locale bundle, did not. Anything richer would be one more
 * thing that can fail while reporting a failure.
 */
function showStartupFailure(mount: HTMLElement, detail: string, code: string | null): void {
  const title = titleFor(code);
  console.error(`[adminium] ${title}: ${detail}`);
  mount.innerHTML = "";
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.style.cssText =
    "max-width:34rem;margin:12vh auto;padding:1.5rem;font:400 15px/1.6 system-ui,sans-serif;" +
    "border:1px solid #d4d4d8;border-radius:12px;color:#18181b;background:#fff";
  const h = document.createElement("h1");
  h.textContent = title;
  h.style.cssText = "margin:0 0 .5rem;font-size:1.05rem;font-weight:600";
  const p = document.createElement("p");
  p.textContent = detail;
  // `pre-wrap`: the detail is a LIST — one problem per line, and a blank line
  // before any hint. Collapsed to a single run of prose (the CSS default) the
  // nine missing tables and the sentence that explains them read as one
  // sentence, which is how "resume it in Connections" ends up glued to a
  // column name.
  p.style.cssText = "margin:0;color:#52525b;white-space:pre-wrap";
  box.append(h, p);
  mount.append(box);
}

/** The owner's theme `?owner=on` sets on the sample venue's settings row (what the Skin pane would write). */
const OWNER_THEME: Record<string, string | boolean | null> = {
  accent: "#0f766e",
  page_bg: "#f3efe6",
  heading_face: "serif",
  shape: "round",
  home_sections: "hero,soon,week,coming,announced,-festival",
  announcement_text: "Summer season passes are on sale now.",
  announcement_link: "tickets",
  announcement_link_label: "See my tickets",
  footer_contact: "Box office open Tue to Sat, 12:00 to 18:00\nCall us on 555 0142",
  footer_links: "Instagram https://instagram.com/waveform.venue",
};

/**
 * The demo build: the venue's screens on the demo's own Adminium, in this
 * browser, driven by the website's demo card (`demoBridge.ts`). `?side=box`
 * opens the box office.
 */
async function bootDemo(mount: HTMLElement): Promise<void> {
  const [{ DemoAdminium }, { WaveApp }, { WaveRoot }, { startDemoBridge, goToScreen, applyDemoMessage }, { prepareScreen, runShortcut }, { cardWord }] = await Promise.all([
    import("./demo/adminium.ts"),
    import("./app/wave.ts"),
    import("./app/WaveRoot.tsx"),
    import("./demoBridge.ts"),
    import("./demoShortcuts.ts"),
    import("./i18n/strings/card.ts"),
  ]);
  const demo = new DemoAdminium();
  const params = new URLSearchParams(window.location.search);
  // `?training=on`: the sample's workshop (Home Studio Basics) is marked "A course or training", so its checkout
  // shows the withdrawal information and the early-start tick. No show of the sample is marked, so the demo as the
  // website opens it shows neither; the visual run (`e2e/visual/`) opens them this way.
  if (params.get("training") === "on") for (const e of demo.world.all("events")) if (e["slug"] === "home-studio-basics") e["training"] = true;
  // `?owner=on`: the sample venue's owner has set a theme over its skin (the box office's Skin pane): an accent and a
  // page ground, a heading face, round corners, What's on's sections in another order with the festival hidden, an
  // announcement linking to My tickets, footer lines in the © line's place and an Instagram link. The website opens
  // the demo without it; the visual run opens it this way.
  if (params.get("owner") === "on") Object.assign(demo.world.all("settings")[0] ?? {}, OWNER_THEME);
  // `?pages=on`: the Landing pages add-on is attached to the demo's venue, with "Our story" live and "Private hire" a
  // draft: the site names the page in its nav and footer and draws it at `/pages/our-story`, and the box office's Skin
  // pane lists it. The website opens the demo without it.
  const { pagesAsked, demoPageList, demoPage } = await import("./demo/pages.ts");
  if (pagesAsked(window.location.search)) {
    Object.assign(demo.audience, { landingPages: () => Promise.resolve(demoPageList()), landingPage: (address: string) => Promise.resolve(demoPage(address)) });
    Object.assign(demo.boxOffice, { landingPages: () => Promise.resolve(demoPageList()) });
  }
  const persona = params.get("side") === "box" ? "box" : "audience";
  const lang = params.get("lang") ?? "en-US";
  const theme = params.get("theme") === "light" ? "light" : "dark";
  const frame = params.get("frame") === "phone" ? "phone" : "auto";
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, persona, { lang, theme, frame });
  app.demo = {
    onClock: (fn) => demo.onClock(fn),
    doorDevice: "Door 1",
    nextScan: (dayId) => demo.nextInQueue(dayId),
    paidOnline: (number) => app.toast(cardWord(app.state.lang, "demo.toast.paid-online", { number }), "badge-check"),
  };
  // The browser pass drives the demo as the card does: a screen, a shortcut, a card message.
  const card = {
    go: async (screen: string) => {
      await prepareScreen(screen, app, demo);
      goToScreen(app, screen);
    },
    play: (shortcut: string) => runShortcut(shortcut, app, demo),
    send: (message: Parameters<typeof applyDemoMessage>[0]) => applyDemoMessage(message, app, demo),
  };
  // The Skin pane's Preview: the demo's own audience side shows the unsaved skin, marked "Preview: not live"; "Make
  // it live" saves it in the box office, "Close preview" goes back to the pane.
  app.demo.previewHere = (values, makeLive) => {
    void import("./app/skinPreview.ts").then(({ showPreview, stopPreview }) => {
      showPreview(values.settings, {
        makeLive,
        close: () => {
          stopPreview();
          app.setPersona("box");
          app.setState({ bx: "skin" });
        },
      });
      app.setPersona("audience");
    });
  };
  (window as unknown as { __wave?: unknown }).__wave = { app, demo, card };
  await app.start();
  // `?surface=closed|sign-in|invited`: the site as a customer surface's gate draws it (Adminium 0.3.83+): switched
  // off, for signed-in guests, or for invited guests with someone else signed in. The website opens the demo without
  // it; the visual run opens it this way.
  const surface = params.get("surface");
  if (persona === "audience" && (surface === "closed" || surface === "sign-in" || surface === "invited")) {
    const { setGate } = await import("./app/gate.ts");
    if (surface === "invited") app.buyer.outsider = "sam.reed@example.com";
    setGate(surface === "invited" ? "not-member" : surface);
  }
  const { pathUnderBase, surfaceBase } = await import("@adminiumjs/app-kit/url");
  await app.arrive(pathUnderBase(window.location.pathname, surfaceBase(window.location.pathname, import.meta.env.BASE_URL)), window.location.hash);
  // The built-in skin the sample venue wears (its own; `?skin=<id>` shows another), its sheet in before the first paint.
  if (persona === "audience") {
    const [{ wearSkin }, { skinOf }] = await Promise.all([import("./view/skins/index.ts"), import("./view/skins/choose.ts")]);
    await wearSkin(skinOf(app.world()?.settings.skin ?? null));
  }
  createRoot(mount).render(
    <StrictMode>
      <WaveRoot app={app} />
    </StrictMode>,
  );
  // The website's demo card, when the page is framed by it: its screens, side, language, theme and clock.
  startDemoBridge(app, demo);
}

async function boot(): Promise<void> {
  if (DEMO) {
    await bootDemo(container as HTMLElement);
    return;
  }
  const { bootAdminium } = await import("./app/bootAdminium.tsx");
  const before = document.title;
  await bootAdminium(container as HTMLElement, (detail, code) => showStartupFailure(container as HTMLElement, detail, code));
  // The browser tab carries the name the operator gave the app, when they gave one — unless a screen has named
  // itself already ("{screen} · {venue}", which falls back to that name too).
  const named = appName();
  if (named !== null && document.title === before) document.title = named;
}

void boot();
