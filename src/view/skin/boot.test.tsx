// @vitest-environment happy-dom
/**
 * THE SKIN START-UP, AS THE AUDIENCE SITE RUNS IT (the kit's `createSkinBoot`
 * with the venue's hosts, icons, links and free screens):
 *
 *   - no skin in the config, or `?skin=off`: nothing is fetched, the venue's
 *     own look draws;
 *   - a skin that fits the contract is loaded and put on the page, and taken
 *     off again at once;
 *   - a skin that breaks the contract, an entry that isn't one, a file that
 *     can't be read, a skin past the budget: the venue's own look, and the
 *     reason said;
 *   - a tab shown again asks the config again: a skin taken away drops at
 *     once, a new one waits for the next screen;
 *   - every audience screen but What's on and not-found is a rules screen,
 *     and one nobody names is too;
 *   - the hosts are handed to the kit as off where the page draws nothing
 *     (the nav on a phone, the account while the venue keeps none, "Remind
 *     me" off a card about to go on sale), never as an empty control;
 *   - the start-up is wired where it must be, and nowhere else: the audience
 *     side's start on a real Adminium boots the config's skin before the
 *     first paint; the demo never boots one; the config is read for it.
 *
 * The CSS filter needs a real browser's parser: the contract's Chromium run
 * draws a whole package.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { HOST_OFF } from "@adminiumjs/skin-kit/react";
import { checkSkin } from "@adminiumjs/skin-kit/testing";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUDIENCE_VIEWS } from "../../surface-nav.ts";
import { ShowContext, ValuesContext } from "./context.ts";
import { hostOff, KIT_HOSTS } from "./hosts.tsx";
import { CONTRACT, isRulesScreen, makeSkinBoot } from "./kit.tsx";
import { HOSTS, MAY_BE_OFF, type HostId } from "./props.ts";
import { at, SMALL_BASE, smallEntry, smallSkin, standInForLayers } from "./testing.ts";

standInForLayers();

const BASE = SMALL_BASE;
const entryOf = smallEntry;

/** A fetch that serves the package's files under its base, and counts what it was asked. */
function serve(files: Record<string, string>): typeof fetch & { asked: string[] } {
  const asked: string[] = [];
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    asked.push(url);
    const path = url.startsWith(BASE) ? url.slice(BASE.length) : null;
    const body = path === null ? undefined : files[path];
    return body === undefined ? new Response("", { status: 404 }) : new Response(body, { status: 200 });
  }) as typeof fetch & { asked: string[] };
  impl.asked = asked;
  return impl;
}

let said: string[] = [];
const log = (message: string) => said.push(message);

beforeEach(() => {
  said = [];
  at("/apps/events/customer/");
});
afterEach(() => {
  document.documentElement.removeAttribute("data-kit-skin");
  vi.useRealTimers();
});

describe("the skin start-up", () => {
  it("fetches nothing and draws the venue's own look when the config hands no skin", async () => {
    const fetchImpl = serve({});
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(undefined);
    await boot.boot(null);
    expect(fetchImpl.asked).toEqual([]);
    expect(boot.getState().skin).toBeNull();
  });

  it("never loads one with ?skin=off, for an owner who needs to see past it", async () => {
    at("/apps/events/customer/?skin=off");
    const fetchImpl = serve({ "skin.json": JSON.stringify(smallSkin()) });
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(entryOf());
    expect(fetchImpl.asked).toEqual([]);
    expect(boot.getState().skin).toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
  });

  it("loads a skin that fits the contract, puts it on the page, and takes it off at once", async () => {
    expect(checkSkin(CONTRACT, smallSkin(), []).ok).toBe(true);
    const fetchImpl = serve({ "skin.json": JSON.stringify(smallSkin()) });
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(entryOf());
    expect(said).toEqual([]);
    expect(boot.getState().skin?.config.key).toBe("local-small-skin");
    expect(document.documentElement.getAttribute("data-kit-skin")).toBe("local-small-skin");
    // Its colours are on the page, and the venue's own derived accent tint with them (the contract's `derived`).
    const sheets = document.adoptedStyleSheets.map((s) => Array.from(s.cssRules, (r) => r.cssText).join("\n")).join("\n");
    expect(sheets).toContain("#1f4b36");
    expect(sheets).toContain("--accent-soft");
    boot.drop();
    expect(boot.getState().skin).toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
    expect(document.adoptedStyleSheets.map((s) => Array.from(s.cssRules, (r) => r.cssText).join("")).join("")).not.toContain("#1f4b36");
  });

  it("draws the venue's own look for a skin that breaks the contract, and says where", async () => {
    // A prop no slot is given (a show's id behind its card), a host the hero may not place.
    const broken = smallSkin((s) => {
      const slots = s["slots"] as Record<string, { c: unknown[] }>;
      slots["show.card"]!.c.push({ t: "text", text: "{item.id}" });
      slots["home.hero"]!.c.push({ t: "host", name: "account" });
    });
    expect(checkSkin(CONTRACT, broken, []).ok).toBe(false);
    const fetchImpl = serve({ "skin.json": JSON.stringify(broken) });
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(entryOf());
    expect(boot.getState().skin).toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
    expect(said.join(" ")).toContain("does not fit");
    // A skin written for another app, or another major of this one, a slot on a rules screen's main, a header
    // without the account, a phone menu the venue has no host for: refused too.
    for (const of of [{ app: "hotel", contract: "1.0" }, { app: "events", contract: "2.0" }]) {
      expect(checkSkin(CONTRACT, smallSkin((s) => (s["of"] = of)), []).ok, JSON.stringify(of)).toBe(false);
    }
    expect(checkSkin(CONTRACT, smallSkin((s) => ((s["slots"] as Record<string, unknown>)["checkout"] = { t: "text", text: "x" })), []).ok).toBe(false);
    const noAccount = smallSkin((s) => {
      const header = (s["slots"] as Record<string, { c: { t: string; name?: string }[] }>)["header"]!;
      header.c = header.c.filter((b) => b.name !== "account");
    });
    expect(checkSkin(CONTRACT, noAccount, []).ok).toBe(false);
    const menu = smallSkin((s) => (s["slots"] as Record<string, { c: unknown[] }>)["header"]!.c.push({ t: "host", name: "menu" }));
    expect(checkSkin(CONTRACT, menu, []).ok).toBe(false);
  });

  it("draws the venue's own look for an entry that isn't one, a file that can't be read, or a skin past the budget", async () => {
    const fetchImpl = serve({});
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    // Another origin's folder, a folder outside the site's skin folders, no integrity: not an entry at all.
    await boot.boot({ ...entryOf(), base: "https://evil.example/apps/events/customer/_skin/x/" });
    await boot.boot({ ...entryOf(), base: "/apps/events/customer/../../x/" });
    await boot.boot({ ...entryOf(), data: { path: "skin.json", integrity: "none" } });
    expect(said.filter((m) => m.includes("not well-formed"))).toHaveLength(3);
    expect(fetchImpl.asked).toEqual([]);
    await boot.boot(entryOf());
    expect(boot.getState().skin).toBeNull();
    expect(said.join(" ")).toContain("could not be read");
    // A sheet the package names and the server doesn't serve: the whole skin, not a part of it.
    const styled = serve({ "skin.json": JSON.stringify(smallSkin((s) => (s["styles"] = { "home.hero": "css/hero.css" }))) });
    const partial = makeSkinBoot({ log, loadOptions: { fetchImpl: styled, assumeBrowser: true } });
    await partial.boot(entryOf({ "css/hero.css": "sha256-BBBB" }));
    expect(partial.getState().skin).toBeNull();
    expect(said.join(" ")).toContain("css/hero.css could not be read");
    // Slower than its budget: never swapped in later.
    const slow = (async () => new Promise<Response>(() => undefined)) as unknown as typeof fetch;
    const late = makeSkinBoot({ log, loadOptions: { fetchImpl: slow, assumeBrowser: true, budgetMs: 20 } });
    await late.boot(entryOf());
    expect(late.getState().skin).toBeNull();
    expect(said.join(" ")).toContain("not ready within 20 ms");
  });

  it("asks the config again when the tab is shown: a skin taken away drops at once, a new one waits for the next screen", async () => {
    const fetchImpl = serve({ "skin.json": JSON.stringify(smallSkin()) });
    let next: unknown = entryOf();
    const boot = makeSkinBoot({ log, rereadMs: 0, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(entryOf(), async () => next);
    const shown = async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    // The same skin: nothing moves.
    await shown();
    expect([boot.getState().skin?.config.key, boot.getState().newer]).toEqual(["local-small-skin", false]);
    // A new version of it: worn on the next screen, not in the middle of this one.
    next = { ...entryOf(), base: "/apps/events/customer/_skin/local-small-skin.1.0.1-9c1b3f2a/" };
    await shown();
    expect([boot.getState().skin?.config.key, boot.getState().newer]).toEqual(["local-small-skin", true]);
    // Taken away: dropped at once.
    next = undefined;
    await shown();
    expect(boot.getState().skin).toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
  });

  it("calls every audience screen but What's on, the venue's pages and not-found a rules screen, and one nobody names too", () => {
    expect(AUDIENCE_VIEWS.filter((v) => !isRulesScreen(v))).toEqual(["home", "page", "404"]);
    expect(isRulesScreen("somethingNew")).toBe(true);
    // The festival is a show's page (`event`); the pay steps, the order, signing in and My tickets keep the venue's faces.
    expect(["event", "checkout", "going", "signin", "tickets", "friend", "offer", "confirm"].every((v) => isRulesScreen(v))).toBe(true);
  });
});

describe("the hosts the kit is handed", () => {
  /** What the kit gets for a host, drawn as it is in a skin's slot: inside the page's values and, for a card, its show. */
  function handed(id: HostId, v: Record<string, unknown>, show: Record<string, unknown> | null = null): "off" | string {
    function Probe(): ReactNode {
      const drawn = KIT_HOSTS[id]();
      return drawn === HOST_OFF ? "off" : drawn;
    }
    return renderToStaticMarkup(
      <ValuesContext.Provider value={{ s: { btnS: "" }, nav: [{ id: "home", label: "What's on", go: () => undefined, style: "" }], themeLabel: "Switch to dark", themeIcon: "moon", signInLabel: "Sign in", initials: "MS", avatarStyle: "", ...v }}>
        <ShowContext.Provider value={show}>
          <Probe />
        </ShowContext.Provider>
      </ValuesContext.Provider>,
    );
  }

  it("hands the nav as off on a phone, where the tab bar is the nav, and draws it on a wide page", () => {
    expect(handed("nav", { wide: false })).toBe("off");
    expect(handed("nav", { wide: true })).toContain("What&#x27;s on");
  });

  it("hands the account as off while the venue keeps no accounts, and draws Sign in or the avatar otherwise", () => {
    expect(handed("account", { showSignIn: false, signedIn: false })).toBe("off");
    expect(handed("account", { showSignIn: true, signedIn: false })).toContain("Sign in");
    expect(handed("account", { showSignIn: false, signedIn: true })).toContain("MS");
  });

  it("hands Remind me as off outside a card, and on a card not about to go on sale", () => {
    expect(handed("remind", {}, null)).toBe("off");
    expect(handed("remind", {}, { id: 4 })).toBe("off");
    expect(handed("remind", {}, { id: 4, remind: () => undefined })).toContain("Remind me");
  });

  it("never hands the theme switch as off, and hands off only the hosts the contract lets be off", () => {
    expect(handed("theme", {})).toContain('aria-label="Switch to dark"');
    const off = HOSTS.filter((id) => hostOff(id, {}, null));
    expect(off).toEqual(["nav", "account", "remind"]);
    expect([...off].sort()).toEqual([...MAY_BE_OFF].sort());
    expect(Object.keys(CONTRACT.hosts ?? {}).filter((id) => (CONTRACT.hosts as Record<string, { mayBeOff?: boolean }>)[id]?.mayBeOff === true).sort()).toEqual([...MAY_BE_OFF].sort());
  });
});

describe("where the start-up is wired", () => {
  const source = (path: string) => readFileSync(join(process.cwd(), "src", path), "utf8");

  it("boots the config's skin before the first paint on a real Adminium's audience side, and reads the config's entry", () => {
    const start = source("app/bootAdminium.tsx");
    expect(start).toMatch(/if \(served\.skin !== undefined\) \{\s+const \{ bootSkin \} = await import\("\.\.\/view\/skin\/kit\.tsx"\);\s+await bootSkin\(served\.skin,/);
    // On the audience branch, before the site is drawn.
    expect(start.indexOf("await bootSkin(")).toBeGreaterThan(start.indexOf("new AdminiumAudience("));
    expect(start.indexOf("await bootSkin(")).toBeLessThan(start.lastIndexOf("createRoot(mount).render("));
    // The config's entry is read for it.
    expect(source("publicConfig.ts")).toMatch(/\.\.\.\(skin === undefined \|\| skin === null \? \{\} : \{ skin \}\)/);
  });

  it("never boots one in the demo, nor in the box office's preview", () => {
    for (const file of ["main.tsx", "demoBridge.ts", "demoShortcuts.ts", "demo/adminium.ts", "app/preview.tsx", "app/WaveRoot.tsx"]) expect(source(file), file).not.toMatch(/bootSkin|SKIN\.boot/);
    // Only the audience side's start on a real Adminium calls it.
    for (const file of ["app/bootAdminium.tsx", "view/skin/kit.tsx"]) expect(source(file)).toMatch(/bootSkin/);
  });

  it("declares the container the contract names on the scroller that holds the slots, with the sheets beside it", () => {
    const sheet = source("view/audience.css");
    expect(CONTRACT.container).toBe("venue");
    expect(sheet).toMatch(new RegExp(`\\[data-wv-scroll\\] \\{ container: ${CONTRACT.container} / inline-size; \\}`));
    // The scroller holds the audience side's page (its header, main, footer and tab bar); the sheets, menus and the
    // toast are drawn after it, inside the frame, never inside the container they would scroll with.
    const root = source("app/WaveRoot.tsx");
    const scroller = /<div data-wv-scroll="1"[^>]*>\s*<AudienceView v=\{v\} \/>\s*<\/div>/.exec(root);
    expect(scroller).not.toBeNull();
    expect(root.indexOf("{overlays}")).toBeGreaterThan(scroller!.index);
    expect(root.indexOf("const overlays = <OverlaysView v={v} />;")).toBeGreaterThan(-1);
  });

  it("marks a rules screen's main and gives the skin the screen drawn", () => {
    const view = source("view/AudienceView.tsx");
    expect(view).toMatch(/<VenueSkin view=\{v\.view\} language=\{v\.langCode\}>/);
    expect(view).toMatch(/<main id="wv-main" \{\.\.\.\(isRulesScreen\(v\.view\) \? \{ "data-kit-rules-main": "" \} : \{\}\)\}/);
  });
});
