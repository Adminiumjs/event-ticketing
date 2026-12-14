/**
 * EVENT TICKETING'S AUDIENCE SIDE, DRAWN IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * Why this exists. `npm run e2e` walks every screen of the demo card with axe,
 * but keeps no baselines and fails only on serious findings. The skin seam that
 * follows maps every inline style literal of the audience side onto tokens, one
 * for one, and moves the screens a skin restyles onto classes; this run is how
 * that change proves it moved nothing. Every state below is screenshotted
 * against a Linux baseline and swept by axe with `color-contrast` and
 * `target-size` ON. A change meant to show updates the baselines in the same
 * commit and says so in `DECLARED-DIFFS.md`.
 *
 * What it drives. The demo build (`npm run build:demo`), served as the website
 * frames it (`adminium-app serve-demo`), with no Adminium anywhere: the demo venue lives in
 * the page (`src/demo/`) and mounts the same `WaveRoot` a real audience site
 * does. The demo reads its language, its theme and (for this run) `?training=on`
 * from the address as it starts (`src/main.tsx`), so the look is set before the
 * first paint, never by a card message. A state is then reached through the
 * demo's own handles (`window.__wave`: the card's `go` and its shortcuts, the
 * same code `src/demoBridge.ts` runs for the card's messages, but awaited and
 * held on the page, so nothing can be lost or overtaken), through the screens'
 * own actions (`app`, `app.buyer`: what the buttons call), or by pressing what
 * a visitor presses.
 *
 * Determinism. The demo keeps its own clock (Tue 28 Jul 2026, 16:30 in New
 * York, `src/demo/world.ts`); the browser's `Date` is pinned to the same moment
 * and zone, and its random numbers are seeded, so the ticket codes (and their
 * QR squares) the demo draws for a new order are the same on every run. Fonts
 * are waited for, motion is reduced, animations and the caret are off in every
 * screenshot, toasts are waited out, the pointer is moved off whatever it
 * pressed, and the server answers nothing but the built files. Each test is a
 * fresh browser context, so a fresh venue.
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 * Every state at 1280 light in en-US (`BASE`), and about twenty of them again
 * in a chosen mix of dark, Arabic (ar-EG, right to left) and 390 (`more`), the
 * busiest screens first: What's on (list and calendar), an event page and its
 * ticket panel, the festival, checkout with each way to pay and the button that
 * orders, the order's own page, the transfer's confirm page, signing in, My
 * tickets. Two German shots are the buttons that make an order at 390 (the
 * locked "Zahlungspflichtig bestellen", V24): checkout and the transfer's
 * confirm page.
 *
 * The comp check's coverage gaps (CD45) are states here: a low-stock card
 * (Neon Circuit's "9 left" under Cinder's "Other nights"), both ways to pay (now
 * online and at the door) and the calendar at 1280 and 390 in light and dark,
 * a signed-in checkout, and a course's checkout (`?training=on` marks the
 * sample's workshop "A course or training": the withdrawal lines, the
 * early-start tick and its error).
 *
 * Every screen is shot as the viewport shows it from the top, but for What's
 * on at 1280, shot whole (the page scrolls inside `[data-wv-scroll]`, so the
 * window is made as tall as the page for that one shot); a state about a part
 * lower down (`at`) is scrolled until that part is in the middle of the
 * viewport first. Overlays are shot where they are.
 *
 * The venue's legal parts (from the legal wiring): the band at the foot of the
 * page (above the phone's tab bar), the terms page with how the contract is
 * made, the law's withdrawal information for a course with the model form after
 * it, "How your contract is made" opened above checkout's total, a moved legal
 * version said above the hold, and "Cancel a contract" at each of its steps.
 * The demo's texts are its sample's (version 1, all written), so every screen
 * draws the band. NOT SHOT: an EU-off look (the switch is the owner's, unsaid in
 * the sample: the parts show; unit-tested). A phone menu: at 390 the
 * header keeps only the theme and Sign in, and the nav is the app's bottom tab
 * bar, drawn on every 390 shot; V24's "Arabic phone menu open" is the Arabic
 * 390 home page, event page and checkout instead. The tickets e-mail of a course
 * (CD45): e-mails are Adminium's templates, sent from the outbox, and the demo
 * draws none.
 *
 * The owner's theme over the skin (`?owner=on`, the columns the box office's
 * Skin pane writes, set on the sample's row): What's on with the announcement
 * above the header, a teal accent and a cream page held to AA, serif headings,
 * round corners and the sections in the owner's order (light and dark at 1280,
 * Arabic 390, and once in each built-in skin), its footer with the owner's own
 * lines in the © line's place, and a rules screen under the announcement. The
 * box office's Skin pane itself (`?side=box`, the demo's box office manager):
 * the pane (light and dark), a colour it refuses (the bar names it, "Make it
 * live" off), and its Preview (the demo's own audience side in the unsaved
 * skin under the band that says it is not live).
 *
 * The venue's pages (`?pages=on`: the Landing pages add-on attached to the
 * demo's venue, "Our story" live, "Private hire" a draft): "Our story" at
 * `/pages/our-story` opened from the header's nav (light and dark at 1280),
 * on a phone and in Arabic at 390 (the tab bar keeps the venue's places; the
 * page is named in the footer, shot there), once in each built-in skin; the
 * draft's address, the site's own not-found page; and the Skin pane's Pages
 * card with the live page listed.
 *
 * A customer surface's gate (`?surface=`: the demo as a surface switched off,
 * one for signed-in guests, or one for invited guests with someone else signed
 * in draws it): "This site is closed" in place of What's on (light and dark at
 * 1280, Arabic 390), the terms page open behind it, the venue's sign-in with a
 * word of why where My tickets was asked for (1280 and 390), and the gate for
 * invited guests naming who is signed in (1280); and the closed gate and the
 * sign-in once in each built-in skin.
 *
 * ─── THE AXE ALLOW-LIST ────────────────────────────────────────────────────
 *
 * Event Ticketing as it is in 0.2.8 is the baseline. Each violation it already
 * has is listed in `ALLOWED` with its rule, the element and why, so the run is
 * green today and red the moment anything adds a new one. Nothing is fixed
 * here; an entry is deleted when the app is fixed.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { contractLabelProblem } from "@adminiumjs/skin-kit";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// ── the looks ───────────────────────────────────────────────────────────────

type Theme = "light" | "dark";
type Lang = "en-US" | "ar-EG" | "de-DE";
interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

const HEIGHT = { 390: 844, 1280: 900 } as const;

/** The built-in skins a venue may wear (`src/view/skins/`), each with its accent per theme: the contract button wears it. */
const SKINS = ["poster", "editorial", "afterhours"] as const;
type Skin = (typeof SKINS)[number];
const SKIN_ACCENT: Record<Skin, Record<Theme, string>> = {
  poster: { light: "rgb(28, 61, 209)", dark: "rgb(147, 168, 255)" },
  editorial: { light: "rgb(138, 29, 20)", dark: "rgb(242, 160, 145)" },
  afterhours: { light: "rgb(91, 33, 217)", dark: "rgb(184, 161, 255)" },
};
const look = (theme: Theme, width: 390 | 1280, lang: Lang = "en-US"): Look => ({ theme, width, lang });

/** Every state, once. */
const BASE = look("light", 1280);
const DARK = look("dark", 1280);
const PHONE = look("light", 390);
const PHONE_AR = look("light", 390, "ar-EG");
const PHONE_DARK = look("dark", 390);
const PHONE_DE = look("light", 390, "de-DE");

// ── the demo ────────────────────────────────────────────────────────────────

/** The demo's own "now" (`src/demo/world.ts` `DEMO_START`): Tue 28 Jul 2026, 16:30 in New York. */
const DEMO_START = Date.parse("2026-07-28T20:30:00Z");

/** The page's handles, as `src/main.tsx` puts them on the window (the demo build only). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Wave = { app: any; demo: any; card: { go(screen: string): Promise<void>; play(id: string): Promise<void> } };
interface Held {
  done: boolean;
  error: string | null;
}

/**
 * A move run on the page with the demo's handles, awaited from here. The run is held on the window and waited for:
 * a promise only `evaluate` held was once collected mid-shortcut in Hotel's run on the PC ("Resulting promise was
 * garbage collected"). `move` is sent as its source, so it may use only its two arguments.
 */
async function run<A>(page: Page, move: (w: Wave, arg: A) => unknown, arg: A, label: string): Promise<void> {
  await page.evaluate(
    ({ src, arg }) => {
      const w = window as unknown as { __wave: Wave; __visualRun?: Held };
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      const fn = new Function(`return (${src});`)() as (w: Wave, arg: unknown) => unknown;
      const held: Held = { done: false, error: null };
      w.__visualRun = held;
      void Promise.resolve()
        .then(() => fn(w.__wave, arg))
        .then(
          () => void (held.done = true),
          (e: unknown) => void (held.error = e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e)),
        );
    },
    { src: move.toString(), arg },
  );
  await page.waitForFunction(
    () => {
      const held = (window as unknown as { __visualRun?: Held }).__visualRun;
      return held !== undefined && (held.done || held.error !== null);
    },
    undefined,
    { timeout: 20_000 },
  );
  const error = await page.evaluate(() => (window as unknown as { __visualRun: Held }).__visualRun.error);
  expect(error, label).toBeNull();
}

/** The card's `go`, awaited: the screen with what it needs to show (`src/demoShortcuts.ts` `prepareScreen`). */
const go = (page: Page, screen: string) =>
  run(
    page,
    async (w, s) => {
      await w.card.go(s);
      await w.app.idle();
    },
    screen,
    `go ${screen}`,
  );

/** One of the card's shortcuts, awaited. */
const play = (page: Page, id: string) =>
  run(
    page,
    async (w, s) => {
      await w.card.play(s);
      await w.app.idle();
    },
    id,
    `shortcut ${id}`,
  );

/** A show's event page, opened as its card opens it. */
const openShow = (page: Page, name: string) =>
  run(
    page,
    async (w, n) => {
      const show = w.app.world().shows.find((s: { name: string }) => s.name.startsWith(n));
      if (show === undefined) throw new Error(`no show ${n}`);
      w.app.openShow(show.id);
      await w.app.idle();
    },
    name,
    `open ${name}`,
  );

interface Buy {
  show: string;
  type: string;
  q: number;
  /** The buyer's details typed (a guest's); absent leaves them empty. */
  buyer?: { name: string; email: string };
  /** Pressed "Hold my tickets" (signed in, the checkout holds by itself). */
  hold?: boolean;
  names?: string[];
}

/**
 * A checkout started as the ticket panel's button starts it, with `q` of one type chosen; the buyer's details
 * typed and held, as the buyer's own "Hold my tickets" does. The screens' own actions, as `src/demoShortcuts.ts`
 * `checkout()` plays them for the card.
 */
const buy = (page: Page, b: Buy) =>
  run(
    page,
    async (w, b) => {
      const app = w.app;
      const buyer = app.buyer;
      const until = async (ok: () => boolean) => {
        for (let i = 0; !ok(); i += 1) {
          if (i > 300) throw new Error("the checkout never got there");
          await app.idle();
          await new Promise((r) => setTimeout(r, 30));
        }
      };
      const show = app.world().shows.find((s: { name: string }) => s.name.startsWith(b.show));
      const type = show?.types.find((t: { short: string; name: string }) => t.short === b.type || t.name.startsWith(b.type));
      if (show === undefined || type === undefined) throw new Error(`no ${b.type} for ${b.show}`);
      app.openShow(show.id);
      await app.idle();
      app.setState({ co: null, evId: show.id, sel: { ...app.state.sel, [`${String(show.id)}:${String(type.id)}`]: b.q } });
      buyer.startCheckout(show);
      if (buyer.signedIn() === null) {
        await until(() => app.state.co?.check !== "run");
        if (b.buyer !== undefined) buyer.setBuyer(b.buyer);
        if (b.hold === true) await buyer.hold();
      }
      await until(() => app.state.co !== null && app.state.co.busy === false);
      if (app.state.co.phase === "held") (b.names ?? []).forEach((name: string, i: number) => buyer.setTicket(i, { name }));
      await app.idle();
    },
    b,
    `buy ${b.show}`,
  );

const MIA = { name: "Mia Okada", email: "mia.okada@example.com" };

/** Random numbers drawn the same on every run (the demo's ticket codes and QR squares, its order links). */
function seedRandom(): void {
  let s = 0x2f6e2b1;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  Math.random = next;
  crypto.getRandomValues = (<T extends ArrayBufferView | null>(array: T): T => {
    if (array !== null) {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(next() * 256);
    }
    return array;
  }) as typeof crypto.getRandomValues;
  let n = 0;
  crypto.randomUUID = () => {
    n += 1;
    return `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}` as `${string}-${string}-${string}-${string}-${string}`;
  };
}

/** A fresh venue in a look, opened as the website opens it (with the sample's workshop marked as training, or not; in a built-in skin, or its own). */
async function open(page: Page, l: Look, training: boolean, skin: Skin | null = null, more: { owner?: boolean; box?: boolean; pages?: boolean; surface?: Gated } = {}): Promise<void> {
  await page.setViewportSize({ width: l.width, height: HEIGHT[l.width] });
  await page.emulateMedia({ colorScheme: l.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(DEMO_START);
  await page.addInitScript(seedRandom);
  const q = new URLSearchParams({ lang: l.lang, theme: l.theme });
  if (training) q.set("training", "on");
  if (skin !== null) q.set("skin", skin);
  if (more.owner === true) q.set("owner", "on");
  if (more.box === true) q.set("side", "box");
  if (more.pages === true) q.set("pages", "on");
  if (more.surface !== undefined) q.set("surface", more.surface);
  await page.goto(`./?${q.toString()}`);
  await page.waitForFunction(() => (window as unknown as { __wave?: unknown }).__wave !== undefined);
  await expect(page.locator("[data-wv-root] main")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", l.theme);
  await expect(page.locator("html")).toHaveAttribute("lang", l.lang);
  await expect(page.locator("html")).toHaveAttribute("dir", l.lang === "ar-EG" ? "rtl" : "ltr");
  if (skin === null) await expect(page.locator("html")).not.toHaveAttribute("data-skin");
  else await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
  const marked = await page.evaluate(() => (window as unknown as { __wave: Wave }).__wave.app.world()?.shows.some((s: { training: boolean }) => s.training) ?? null);
  // The box office reads no audience's world: the mark is the audience side's alone.
  if (more.box !== true) expect(marked, "a show marked as a course or training").toBe(training);
}

const SCROLL = "[data-wv-scroll]";
const TOAST = '[data-wv-root] > div > [role="status"][aria-live="polite"]:not(#wv-said) > *';

/** Everything drawn and still: no toast passing, nothing loading, fonts in, then placed and two frames painted. */
async function still(page: Page, place: "top" | "here" | string): Promise<void> {
  await page.mouse.move(0, 0);
  await expect(page.locator(TOAST)).toHaveCount(0, { timeout: 10_000 });
  // A toast said a beat after the move that caused it (an answer coming back) is waited out too.
  await page.waitForTimeout(300);
  await expect(page.locator(TOAST)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator(".wv-skel")).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 10_000 });
  await page.waitForLoadState("networkidle");
  await page.evaluate(
    async ({ place, scroll }) => {
      await document.fonts.ready;
      if (place === "top") document.querySelector(scroll)?.scrollTo(0, 0);
      else if (place !== "here") document.querySelector(place)?.scrollIntoView({ block: "center", inline: "nearest" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    },
    { place, scroll: SCROLL },
  );
}

// ── what a visitor does ─────────────────────────────────────────────────────

/**
 * The venue's own words for a key in the page's language (`translations/`, where each sentence's id is found in the
 * English), its `{name}`s filled, to press a button by its name.
 */
async function say(page: Page, key: string, vars: Record<string, string> = {}): Promise<string> {
  const lang = (await page.locator("html").getAttribute("lang")) ?? "en-US";
  let said: string | undefined = key;
  if (lang !== "en-US") {
    const part = (name: string, tag: string) => JSON.parse(readFileSync(join(import.meta.dirname, `../../translations/${name}/${tag}.json`), "utf8")) as Record<string, string>;
    said = undefined;
    for (const name of ["staff", "customer", "shared"]) {
      const id = Object.entries(part(name, "en-US")).find(([, sentence]) => sentence === key)?.[0];
      if (id !== undefined) said = part(name, lang)[id];
    }
  }
  if (said === undefined) throw new Error(`no ${lang} words for "${key}"`);
  return Object.entries(vars).reduce((text, [k, v]) => text.replaceAll(`{${k}}`, v), said);
}

/** A button pressed by its name, as a visitor finds it. */
async function press(page: Page, key: string, scope = "body", vars: Record<string, string> = {}): Promise<void> {
  await page.locator(scope).getByRole("button", { name: await say(page, key, vars), exact: true }).first().click();
}

/**
 * A part with no id or mark of its own, marked for `at` (`[data-visual-at]`): an attribute only this run reads,
 * never drawn. Selectors on inline `style` would break the moment A1 moves a literal onto a token.
 */
async function markAt(page: Page, role: "button" | "region" | "radiogroup" | "group", key: string): Promise<void> {
  await page.getByRole(role, { name: await say(page, key), exact: true }).first().evaluate((e) => e.setAttribute("data-visual-at", ""));
}

/**
 * The button that makes an order with a duty to pay: the skin kit's locked one (`kit-contract`, `data-kit-contract`),
 * whose words are the legal kit's in each language ("Order and pay", "Zahlungspflichtig bestellen"), never the venue's
 * own translations, so it is found by its mark.
 */
const CONTRACT = "[data-kit-contract]";
const contract = async (page: Page) => page.locator(CONTRACT).first();

/** The contract button, marked for `at`. */
async function markContract(page: Page): Promise<void> {
  await (await contract(page)).evaluate((e) => e.setAttribute("data-visual-at", ""));
}

/** The way to pay chosen, as its radio is pressed. */
async function payBy(page: Page, key: "Pay now" | "Pay at the door" | "Pay by bank transfer"): Promise<void> {
  const radio = page.getByRole("radio", { name: new RegExp(`^${await say(page, key)}`) });
  await radio.click();
  await expect(radio).toHaveAttribute("aria-checked", "true");
}

/** Neon Circuit's checkout, held: two Standard tickets, Mia's details, the ways to pay and the button. */
async function neonHeld(page: Page): Promise<void> {
  await buy(page, { show: "Neon Circuit", type: "Standard", q: 2, buyer: MIA, hold: true, names: ["Mia Okada", "Kai Renner"] });
  await expect(await contract(page)).toBeVisible();
}

/** Home Studio Basics, marked as training: one place, Mia's details, held (the early-start tick asked). */
async function workshopHeld(page: Page): Promise<void> {
  await buy(page, { show: "Home Studio", type: "Place", q: 1, buyer: MIA, hold: true, names: ["Mia Okada"] });
  await expect(page.locator("#f-early")).toBeVisible();
}

/** Mia signed in, as her e-mailed link does (the card's `go` to My tickets). */
const signedIn = (page: Page) => go(page, "tickets");

const shortcut = (id: string) => async (page: Page) => {
  await play(page, id);
};

/** "Cancel a contract" filled in as a buyer of the workshop would, and its first step pressed: the declaration shown back. */
async function cancelFilled(page: Page): Promise<void> {
  await go(page, "cancel");
  await page.locator("#wd-name").fill("Mia Okada");
  await page.locator("#wd-order_ref").fill("WV-S8790");
  await page.locator("input[name=wd-scope][value=some]").check();
  await page.locator("#wd-which").fill("The second place");
  await page.locator("#wd-email").fill("mia.okada@example.com");
  await page.locator("form.wv-cx button[type=submit]").click();
}

/** A transfer order waiting on its e-mail, then its confirm link opened: the confirm page, before it is pressed. */
async function confirmPage(page: Page): Promise<void> {
  await play(page, "transfer");
  await run(
    page,
    async (w) => {
      const id = w.app.state.co?.orderId ?? null;
      const made = id === null ? undefined : w.demo.world.get("orders", id);
      if (made === undefined) throw new Error("no transfer order");
      await w.app.arrive("/confirm", `#${String(made["confirm_token"])}`);
      await w.app.idle();
    },
    null,
    "open the confirm link",
  );
}

/** The reviews page, as What's on's "See all" opens it: every published review of the venue's shows. */
async function reviewsPage(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      w.app.go("reviews", { rvAbout: null });
      await w.app.idle();
    },
    null,
    "the reviews page",
  );
  await expect(page.locator("main .rv-card").first()).toBeVisible();
}

/** A review e-mail's link opened with its fourth star tapped: an order scanned at Paper Moons' door, not reviewed yet. */
async function reviewLink(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      const world = w.demo.world;
      const came = new Set(world.all("check_ins").map((c: Record<string, unknown>) => c["order_id"]));
      const order = world.all("orders").find((o: Record<string, unknown>) => came.has(o["id"]) && (o["reviewed_at"] ?? null) === null);
      if (order === undefined) throw new Error("no order to review");
      await w.app.arrive("/review", `#waveform-demo-review-link-for-order-${String(order["number"])}&star=4`);
      await w.app.idle();
    },
    null,
    "the review link",
  );
  await expect(page.locator('.rv-rate-star[aria-checked="true"]')).toBeVisible();
}

/** The venue asking for reviews (the box office's switch, on the demo's settings row), then Neon Circuit's checkout held. */
async function neonHeldAsking(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      w.demo.world.all("settings")[0]["reviews_on"] = true;
      w.app.refresh();
      await w.app.idle();
    },
    null,
    "the venue asks for reviews",
  );
  await neonHeld(page);
  await expect(page.locator("#co-rv-line")).toBeVisible();
}

/** The box office's Reviews pane, opened from its own nav (the demo's box office manager). */
async function reviewsPane(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      w.app.setState({ bx: "reviews" });
      await w.app.idle();
    },
    null,
    "the reviews pane",
  );
  await expect(page.locator("#wv-rv-settings-h")).toBeVisible();
}

/** Paper Moons' page, the sample's past show: its own block of reviews at the end of the page. */
async function showReviews(page: Page): Promise<void> {
  await openShow(page, "Paper Moons");
  await expect(page.locator('main [id^="reviews-"] .rv-card').first()).toBeVisible();
}

/** The pane's waiting review with "Hide" pressed: Forms & surveys' reasons, never for its stars. */
async function reviewsPaneHide(page: Page): Promise<void> {
  await reviewsPane(page);
  await page.locator("article.wv-sk-card").first().getByRole("button", { name: await say(page, "Hide"), exact: true }).click();
  await expect(page.locator("article.wv-sk-card fieldset")).toBeVisible();
}

/** An updated venue's pane: it still checks each review first and was never asked, so the one note offers the change. */
async function reviewsPaneNote(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      Object.assign(w.demo.world.all("settings")[0], { reviews_publish: "check", reviews_publish_asked: false });
      w.app.refresh();
      w.app.setState({ bx: "reviews" });
      await w.app.idle();
    },
    null,
    "an updated venue's reviews pane",
  );
  await expect(page.locator(".rv-st-note")).toBeVisible();
}

/** The pane as Adminium's own admin (no role of the app's) with Delete pressed on the held review: a reason, for good. */
async function reviewsPaneDelete(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      w.demo.boxOffice.person.roles.splice(0);
      w.app.refresh();
      w.app.setState({ bx: "reviews" });
      await w.app.idle();
    },
    null,
    "the reviews pane as Adminium's admin",
  );
  await page.locator("article.wv-sk-card").first().getByRole("button", { name: await say(page, "Delete"), exact: true }).click();
  await expect(page.locator(".rv-st-delete")).toBeVisible();
}

/**
 * The box office's new order while the venue asks for reviews: one Standard ticket for Neon Circuit, paid now, for a
 * buyer the venue knows by the address typed, so "Told them about review e-mails" is offered under the sentence to
 * read out first; ticked, as the desk does once it has said it.
 */
async function newOrderTold(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      const world = w.demo.world;
      world.all("settings")[0]["reviews_on"] = true;
      w.app.refresh();
      await w.app.idle();
      const neon = world.all("events").find((e: Record<string, unknown>) => e["name"] === "Neon Circuit");
      const std = world.all("ticket_types").find((t: Record<string, unknown>) => t["event_id"] === neon["id"] && t["name"] === "Standard");
      const email = String(world.all("customers")[0]["email"]);
      w.app.openSheet("bxNew", { ev: neon["id"], q: { [String(std["id"])]: 1 }, names: {}, email, how: "paidnow", err: {}, key: "bo-visual-told", told: true });
      await w.app.idle();
    },
    null,
    "the new order, told",
  );
  await expect(page.locator('#sh-tick-say + [role="checkbox"]')).toHaveAttribute("aria-checked", "true");
}

// ── the states ──────────────────────────────────────────────────────────────

interface State {
  id: string;
  /** What a visitor (or the card) does after the page opens on What's on. */
  drive: (page: Page) => Promise<void>;
  /** The selector that proves the state was reached. */
  proof: string | ((page: Page) => Promise<string>);
  /** Opened with the sample's workshop marked as a course or training (`?training=on`). */
  training?: boolean;
  /** Opened with the owner's theme set over the skin (`?owner=on`: the Skin pane's columns on the sample's row). */
  owner?: boolean;
  /** Opened on the box office (`?side=box`): the Skin pane is staff, drawn in the box office's own look. */
  box?: boolean;
  /** Opened with the Landing pages add-on attached (`?pages=on`: "Our story" live, "Private hire" a draft). */
  pages?: boolean;
  /** Opened as a customer surface's gate draws it (`?surface=`): switched off, for signed-in guests, for invited guests. */
  surface?: Gated;
  /** The looks beyond `BASE`. */
  more?: Look[];
  /** Instead of `[BASE, ...more]`: a state that exists only at some widths. */
  looks?: Look[];
  /** A part lower down, scrolled into the middle of the viewport. */
  at?: string;
  /** An overlay, shot where it is. */
  overlay?: boolean;
}

/** The customer surface the demo is opened as (`src/main.tsx`). */
type Gated = "closed" | "sign-in" | "invited";

const AT = "[data-visual-at]";
const SHEET = '[data-wv-sheet][role="dialog"]';
const H1 = "main h1";

/** The box office's Skin pane, opened from its own nav. */
async function skinPane(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      w.app.setState({ bx: "skin" });
      await w.app.idle();
    },
    null,
    "the skin pane",
  );
  await expect(page.locator("#wv-sk-bar-line")).toBeVisible();
}

/** The pane with a colour typed that is no hex: "Make it live" off, the bar naming it. */
async function skinPaneInvalid(page: Page): Promise<void> {
  await skinPane(page);
  await page.locator("#wv-sk-c-accent-light").fill("navy");
  await expect(page.locator("#wv-sk-bar-line")).toContainText("Accent, light theme");
}

/** The pane's Preview with Afterhours, a line under the name and an announcement chosen, unsaved. */
async function skinPreview(page: Page): Promise<void> {
  await skinPane(page);
  await page.locator(".wv-sk-thumb").nth(3).click();
  await page.locator("#wv-sk-tagline").fill("Live under the old mill");
  await page.locator("#wv-sk-ann-text").fill("Summer passes are on sale now.");
  await page.locator(".wv-sk-bar").getByRole("button", { name: "Preview" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-skin", "afterhours");
}

/** My tickets asked for behind the sign-in gate: the venue's own sign-in is drawn there, with its word of why. */
async function gateSignIn(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      w.app.go("tickets");
      await w.app.idle();
    },
    null,
    "my tickets behind the gate",
  );
  await expect(page.locator("#si-email")).toBeVisible();
}

/**
 * "Our story", one of the venue's pages: from the header's nav on a wide page, as a buyer opens it; on a phone (the
 * tab bar keeps the venue's places, the page is in the footer) by its address, as the footer's link goes.
 */
async function ownerPage(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? 1280) >= 760) {
    await page.locator('[data-slot="header"] nav[aria-label="Main"] button', { hasText: "Our story" }).click();
  } else {
    await run(
      page,
      async (w) => {
        w.app.go("page", { page: "our-story" });
        await w.app.idle();
      },
      null,
      "the page",
    );
  }
  await expect(page.locator("main .kit-page h1")).toHaveText("Our story");
}

/** The draft's address: the site's own not-found page. */
async function ownerPageDraft(page: Page): Promise<void> {
  await run(
    page,
    async (w) => {
      w.app.go("page", { page: "private-hire" });
      await w.app.idle();
    },
    null,
    "the draft's address",
  );
}

const STATES: State[] = [
  // What's on: the list, the calendar, a filter, the reminder sheet, the venue sheet from the footer.
  { id: "home", drive: async () => undefined, proof: "#hero-h", more: [DARK, PHONE, PHONE_AR, PHONE_DARK] },
  {
    id: "home-calendar",
    drive: async (p) => {
      await press(p, "Calendar");
    },
    proof: "#cal-h",
    at: "#cal-h",
    more: [DARK, PHONE, PHONE_DARK, PHONE_AR],
  },
  {
    id: "home-calendar-august",
    drive: async (p) => {
      await press(p, "Calendar");
      await press(p, "Next month");
    },
    proof: "[data-cal-day]",
    at: "#cal-h",
  },
  {
    id: "home-filter",
    drive: async (p) => {
      await press(p, "Talks & workshops");
    },
    proof: "#cu-h",
    at: "#cu-h",
    more: [PHONE],
  },
  {
    id: "home-filter-none",
    drive: async (p) => {
      await press(p, "No charge");
      await press(p, "Main Hall");
    },
    proof: H1,
    at: '[aria-pressed="true"]',
  },
  {
    id: "remind",
    drive: async (p) => {
      await press(p, "Remind me", "main");
    },
    proof: SHEET,
    overlay: true,
    more: [PHONE],
  },
  {
    id: "venue-getting",
    drive: async (p) => {
      await press(p, "Getting there", "footer");
    },
    proof: SHEET,
    overlay: true,
    more: [PHONE_AR],
  },
  {
    id: "venue-policies",
    drive: async (p) => {
      await press(p, "Policies", "footer");
    },
    proof: SHEET,
    overlay: true,
  },

  // An event page: tonight's show and its ticket panel, the other nights, every kind of show the sample has.
  // At 390 the ticket panel is a sheet opened by "Get tickets" (`event-panel`), so these prove the page by its h1.
  { id: "event", drive: (p) => go(p, "event"), proof: H1, more: [DARK, PHONE, PHONE_AR] },
  {
    id: "event-chosen",
    drive: async (p) => {
      await go(p, "event");
      await press(p, "One more Standard");
      await press(p, "One more Standard");
    },
    proof: "#panel",
    at: "#panel",
  },
  {
    id: "event-panel",
    drive: async (p) => {
      await go(p, "event");
      await press(p, "Get tickets");
    },
    proof: '#panel[role="dialog"]',
    overlay: true,
    looks: [PHONE, PHONE_AR],
  },
  {
    id: "event-low-stock",
    drive: async (p) => {
      await openShow(p, "Cinder");
      await markAt(p, "region", "Other nights you might like");
    },
    proof: AT,
    at: AT,
    more: [PHONE],
  },
  { id: "event-sold-out", drive: shortcut("sold-out"), proof: H1, more: [PHONE] },
  {
    id: "waitlist",
    drive: async (p) => {
      await play(p, "sold-out");
      await press(p, "Join the waitlist", "#panel");
    },
    proof: SHEET,
    overlay: true,
  },
  { id: "event-presale", drive: shortcut("presale"), proof: "#panel", at: "#panel" },
  {
    id: "event-code-refused",
    drive: async (p) => {
      await go(p, "event");
      await press(p, "Have a code?");
      await p.locator("#code-in").fill("NOTACODE");
      await p.locator("#code-in").press("Enter");
    },
    proof: "#code-err",
    at: "#panel",
  },
  { id: "event-postponed", drive: shortcut("postponed"), proof: "#panel" },
  { id: "event-cancelled", drive: (p) => openShow(p, "Dust Parade"), proof: H1 },
  { id: "event-free", drive: (p) => openShow(p, "First Listen"), proof: "#panel" },
  { id: "event-workshop", training: true, drive: (p) => openShow(p, "Home Studio"), proof: "#panel" },
  { id: "event-past", drive: (p) => openShow(p, "Paper Moons"), proof: H1 },
  { id: "festival", drive: (p) => go(p, "festival"), proof: "#tt-h", more: [DARK, PHONE, PHONE_AR] },
  {
    id: "festival-timetable",
    drive: async (p) => {
      await go(p, "festival");
    },
    proof: "#tt-panel",
    at: "#tt-h",
  },

  // Checkout: the details, refused; held, with each way to pay and the button that orders; what can go wrong.
  { id: "checkout", drive: (p) => go(p, "checkout"), proof: "#f-name", more: [PHONE, PHONE_AR] },
  {
    id: "checkout-refused",
    drive: async (p) => {
      await buy(p, { show: "Neon Circuit", type: "Standard", q: 2 });
      await press(p, "Hold my tickets — {what}", "main", { what: "2 × Standard" });
    },
    proof: "#e-name",
    more: [PHONE_AR],
  },
  {
    id: "checkout-now",
    drive: async (p) => {
      await neonHeld(p);
      await markContract(p);
    },
    proof: AT,
    at: AT,
    more: [DARK, PHONE, PHONE_DARK, PHONE_AR, PHONE_DE],
  },
  {
    id: "checkout-door",
    drive: async (p) => {
      await neonHeld(p);
      await payBy(p, "Pay at the door");
      await markContract(p);
    },
    proof: AT,
    at: AT,
    more: [DARK, PHONE, PHONE_DARK],
  },
  {
    id: "checkout-transfer",
    drive: async (p) => {
      await buy(p, { show: "Cinder", type: "Standard", q: 2, buyer: MIA, hold: true, names: ["Mia Okada", "Jo Petrak"] });
      await payBy(p, "Pay by bank transfer");
      await markContract(p);
    },
    proof: AT,
    at: AT,
    more: [PHONE],
  },
  {
    id: "checkout-names-refused",
    drive: async (p) => {
      await neonHeld(p);
      await p.getByRole("textbox").nth(3).fill("");
      await (await contract(p)).click();
    },
    proof: "#e-t1",
    at: "#e-t1",
  },
  { id: "checkout-mail", drive: shortcut("transfer"), proof: "#co-mail", more: [PHONE] },
  { id: "checkout-last", drive: shortcut("last-balcony"), proof: "#co-h" },
  { id: "checkout-hold-out", drive: shortcut("hold-out"), proof: SHEET, overlay: true },
  { id: "checkout-code-out", drive: shortcut("code-out"), proof: "#co-h" },
  {
    id: "checkout-free",
    drive: async (p) => {
      await buy(p, { show: "First Listen", type: "Register", q: 1, buyer: MIA, hold: true, names: ["Mia Okada"] });
      await markAt(p, "button", "Get my ticket");
    },
    proof: AT,
    at: AT,
  },
  {
    id: "checkout-training",
    training: true,
    drive: async (p) => {
      await workshopHeld(p);
      await markContract(p);
    },
    proof: AT,
    at: "#f-early",
    more: [PHONE, PHONE_AR, PHONE_DE],
  },
  {
    id: "checkout-training-open",
    training: true,
    drive: async (p) => {
      await workshopHeld(p);
      await p.locator("[data-legal=withdrawal] summary").click();
    },
    proof: "[data-legal=withdrawal] details[open]",
    at: "[data-legal=withdrawal] summary",
  },
  {
    id: "checkout-training-refused",
    training: true,
    drive: async (p) => {
      await workshopHeld(p);
      await (await contract(p)).click();
    },
    proof: "#e-early",
    at: "#f-early",
    more: [PHONE_AR],
  },
  {
    id: "checkout-signed-in",
    drive: async (p) => {
      await signedIn(p);
      await buy(p, { show: "Neon Circuit", type: "Standard", q: 2, names: ["Mia Okada", "Kai Renner"] });
    },
    proof: "#co-h",
    more: [PHONE],
  },
  {
    id: "keep-hold",
    drive: async (p) => {
      await neonHeld(p);
      await press(p, "Back to Neon Circuit");
    },
    proof: SHEET,
    overlay: true,
  },

  // The order's own page: paid, paid online just now, at the door, by transfer, free, let go, called off, past.
  { id: "going", drive: (p) => go(p, "going"), proof: H1, more: [DARK, PHONE, PHONE_AR] },
  {
    id: "going-online",
    drive: async (p) => {
      await neonHeld(p);
      await (await contract(p)).click();
      await expect(p.locator("#co-h")).toHaveCount(0, { timeout: 15_000 });
    },
    proof: H1,
    more: [PHONE],
  },
  { id: "going-door", drive: shortcut("going-door"), proof: H1 },
  {
    id: "going-transfer",
    drive: async (p) => {
      await play(p, "going-transfer");
      // The checkout tab asks after its e-mailed order every 3 s (`buyer.pollMail`): its next ask finds it confirmed,
      // moves on to the same order page and says "Order confirmed". Waited for, so the shot never races it.
      await p.waitForFunction(() => (window as unknown as { __wave: Wave }).__wave.app.state.co === null, undefined, { timeout: 10_000 });
    },
    proof: H1,
    more: [PHONE],
  },
  { id: "going-free", drive: shortcut("going-free"), proof: H1 },
  { id: "going-released", drive: shortcut("going-released"), proof: H1 },
  { id: "going-cancelled", drive: shortcut("going-cancelled"), proof: H1 },
  { id: "going-past", drive: shortcut("going-past"), proof: H1 },
  {
    id: "send-ticket",
    drive: async (p) => {
      await go(p, "going");
      await press(p, "Send a ticket to a friend");
    },
    proof: SHEET,
    overlay: true,
    more: [PHONE],
  },

  // The transfer's confirm page: the second button that makes the order.
  {
    id: "confirm",
    drive: async (p) => {
      await confirmPage(p);
      await markContract(p);
    },
    proof: AT,
    at: AT,
    more: [PHONE, PHONE_DE],
  },

  // Signing in.
  { id: "signin", drive: (p) => go(p, "signin"), proof: "#si-email", more: [PHONE, PHONE_AR] },
  {
    id: "signin-refused",
    drive: async (p) => {
      await go(p, "signin");
      await p.locator("#si-email").press("Enter");
    },
    proof: "#si-email-err",
  },
  {
    id: "signin-sent",
    drive: async (p) => {
      await play(p, "mia");
      await p.locator("#si-email").press("Enter");
    },
    proof: "#si-code-lbl",
    more: [DARK],
  },
  { id: "signin-link", drive: shortcut("open-link"), proof: H1 },
  { id: "signin-expired", drive: shortcut("link-expires"), proof: H1 },
  { id: "signin-mail-down", drive: shortcut("mail-down"), proof: 'main [role="alert"]' },
  { id: "signin-too-many", drive: shortcut("too-many"), proof: 'main [role="alert"]' },
  { id: "signin-check-fails", drive: shortcut("check-fails"), proof: 'main [role="status"] button' },

  // My tickets, its menus and the account's.
  { id: "tickets", drive: signedIn, proof: H1, more: [DARK, PHONE, PHONE_AR] },
  {
    id: "tickets-menu",
    drive: async (p) => {
      await signedIn(p);
      await p.getByRole("button", { name: /^More for / }).first().click();
    },
    proof: SHEET,
    overlay: true,
  },
  {
    id: "account-menu",
    drive: async (p) => {
      await signedIn(p);
      await p.locator("header button[aria-haspopup]").first().click();
    },
    proof: '[role="menu"]',
    overlay: true,
  },
  {
    id: "delete-details",
    drive: async (p) => {
      await signedIn(p);
      await p.locator("header button[aria-haspopup]").first().click();
      await p.locator('[role="menu"] [role="menuitem"]').last().click();
    },
    proof: SHEET,
    overlay: true,
  },
  { id: "tickets-signed-out", drive: shortcut("signed-out"), proof: "#si-email" },
  // The ticket shown for the door, as "Show ticket" opens it on Mia's own order (the card's own "doormode" screen opens
  // her first ticket for a show still to come since A1).
  {
    id: "doormode",
    drive: async (p) => {
      await signedIn(p);
      await press(p, "Show ticket", "main");
    },
    proof: '[role="dialog"]',
    overlay: true,
    more: [PHONE, PHONE_AR],
  },

  // The venue's legal parts: the band at the foot (above the phone's tab bar), the terms with how the contract is made,
  // the law's withdrawal information for a course and the model form after it, the steps opened above checkout's
  // total, a moved version said above the hold, and "Cancel a contract" at each step.
  { id: "band", drive: async () => undefined, proof: "[data-kit-band]", at: "[data-kit-band]", looks: [PHONE, PHONE_AR] },
  { id: "legal-terms", drive: (p) => go(p, "legal"), proof: H1, more: [DARK, PHONE, PHONE_AR, PHONE_DE] },
  { id: "legal-terms-steps", drive: (p) => go(p, "legal"), proof: "section[data-legal=contract-steps]", at: "section[data-legal=contract-steps]", more: [PHONE] },
  {
    id: "legal-withdrawal",
    training: true,
    drive: async (p) => {
      await go(p, "legal");
      await p.locator("[data-kit-band] a").last().scrollIntoViewIfNeeded();
      await p.locator("[data-kit-band] a").nth(3).click();
    },
    proof: "[data-legal=model-form]",
    more: [PHONE_DE],
  },
  {
    id: "checkout-steps-open",
    drive: async (p) => {
      await neonHeld(p);
      await p.locator("details[data-legal=contract-steps] summary").click();
    },
    proof: "details[data-legal=contract-steps][open]",
    at: "details[data-legal=contract-steps]",
    more: [PHONE],
  },
  { id: "checkout-terms-moved", drive: shortcut("terms-moved"), proof: "#co-moved", at: "#co-moved", more: [PHONE_AR] },
  { id: "cancel", training: true, drive: (p) => go(p, "cancel"), proof: "#wd-name", more: [PHONE, PHONE_AR, PHONE_DE] },
  {
    id: "cancel-refused",
    training: true,
    drive: async (p) => {
      await go(p, "cancel");
      await p.locator("form.wv-cx button[type=submit]").click();
    },
    proof: "#wd-name-err",
    more: [PHONE_AR],
  },
  {
    id: "cancel-check",
    training: true,
    drive: async (p) => {
      await cancelFilled(p);
    },
    proof: "#wd-check",
    more: [PHONE],
  },
  {
    id: "cancel-done",
    training: true,
    drive: async (p) => {
      await cancelFilled(p);
      await p.locator("[data-legal=withdraw-confirm]").click();
    },
    proof: "#wd-done",
  },

  // A friend's ticket, a waitlist offer, what no page is.
  { id: "friend", drive: (p) => go(p, "friend"), proof: H1, more: [PHONE] },
  { id: "offer", drive: (p) => go(p, "offer"), proof: H1, more: [PHONE] },
  { id: "not-found", drive: (p) => go(p, "404"), proof: H1, more: [PHONE_AR] },
  // The owner's theme over the skin (`?owner=on`, as the Skin pane writes it): a teal accent, a cream page, serif
  // headings, round corners, What's on's sections in another order with the festival hidden, the announcement above
  // the header (on a rules screen too), the footer's own lines in the © line's place and an Instagram link.
  { id: "owner-theme", owner: true, drive: async () => undefined, proof: ".wv-ann, .sk-ann", more: [DARK, PHONE_AR] },
  { id: "owner-theme-footer", owner: true, drive: async () => undefined, proof: "footer", at: "footer" },
  { id: "owner-theme-rules", owner: true, drive: signedIn, proof: H1 },
  // The box office's Skin pane (a box office manager's, the demo's Priya), a field it refuses, and its Preview: the
  // demo's own audience side with the unsaved skin and the band that says it is not live.
  { id: "skin-pane", box: true, drive: skinPane, proof: "#wv-sk-bar-line", more: [DARK] },
  { id: "skin-pane-invalid", box: true, drive: skinPaneInvalid, proof: '#wv-sk-c-accent-light[aria-invalid="true"]', at: "#wv-sk-c-accent-light" },
  { id: "skin-preview", box: true, drive: skinPreview, proof: ".wv-preview" },
  // The venue's pages: "Our story" inside the header and footer, named in the nav (a wide page) and, on a phone, in
  // the footer under the tab bar's own places; the draft's address the site's own not-found page; the pane's list.
  { id: "owner-page", pages: true, drive: ownerPage, proof: "main .kit-page h1", more: [DARK, PHONE, PHONE_AR] },
  { id: "owner-page-foot", pages: true, drive: ownerPage, proof: "footer", at: "footer", looks: [PHONE] },
  { id: "owner-page-draft", pages: true, drive: ownerPageDraft, proof: H1 },
  { id: "skin-pane-pages", box: true, pages: true, drive: skinPane, proof: "#wv-sk-pages-h", at: "#wv-sk-pages-h" },
  // A customer surface's gate (`?surface=`): switched off, in place of every screen but the legal pages and "Cancel a
  // contract" (no nav, no tab bar, no announcement, the footer linking nothing the gate keeps shut, the legal band
  // kept); for signed-in guests, the venue's sign-in with a word of why where My tickets was asked for; for invited
  // guests with someone else signed in, who that is, a way to write to the venue and to sign in with another address.
  { id: "gate-closed", surface: "closed", pages: true, drive: async () => undefined, proof: ".wv-gate h1", more: [DARK, PHONE_AR] },
  { id: "gate-terms", surface: "closed", drive: (p) => go(p, "legal"), proof: H1 },
  { id: "gate-sign-in", surface: "sign-in", drive: gateSignIn, proof: ".wv-gate-why", more: [PHONE] },
  { id: "gate-not-member", surface: "invited", drive: async () => undefined, proof: ".wv-gate h1" },
  // The reviews: What's on's block of the venue's reviews, a show's own block, the reviews page (a rules screen), a
  // review e-mail's page with a star tapped, checkout saying the venue will ask with the box to say no, the box office's
  // Reviews pane (and its reasons to hide one), and its new order with "Told them about review e-mails".
  { id: "home-reviews", drive: async () => undefined, proof: "#reviews", at: "#reviews", looks: [PHONE, PHONE_DARK, PHONE_AR] },
  { id: "event-reviews", drive: showReviews, proof: 'main [id^="reviews-"]', at: 'main [id^="reviews-"]', more: [DARK, PHONE, PHONE_DARK, PHONE_AR] },
  { id: "reviews", drive: reviewsPage, proof: H1, more: [DARK, PHONE, PHONE_DARK, PHONE_AR, look("light", 1280, "ar-EG")] },
  { id: "review-link", drive: reviewLink, proof: '.rv-rate-star[aria-checked="true"]', more: [DARK, PHONE, PHONE_DARK, PHONE_AR] },
  { id: "checkout-reviews", drive: neonHeldAsking, proof: "#co-rv-line", at: "#co-rv-line", more: [PHONE_DARK, PHONE_AR] },
  { id: "box-reviews", box: true, drive: reviewsPane, proof: "#wv-rv-settings-h", more: [DARK, PHONE, PHONE_AR] },
  // An updated venue's one note on how reviews go out, and Delete as Adminium's admin (a reason, "can't be undone").
  { id: "box-reviews-note", box: true, drive: reviewsPaneNote, proof: ".rv-st-note", at: ".rv-st-note", more: [DARK, PHONE_AR] },
  { id: "box-reviews-delete", box: true, drive: reviewsPaneDelete, proof: ".rv-st-delete", at: "article.wv-sk-card", more: [PHONE_AR] },
  { id: "box-reviews-hide", box: true, drive: reviewsPaneHide, proof: "article.wv-sk-card fieldset", at: "article.wv-sk-card fieldset", more: [PHONE_AR] },
  { id: "box-order-told", box: true, drive: newOrderTold, proof: "#sh-tick-say", at: "#sh-tick-say", more: [DARK, PHONE, PHONE_AR] },
];

// ── axe ─────────────────────────────────────────────────────────────────────

/** The usual tags, with the two rules jsdom cannot run switched ON. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

interface Allowed {
  rule: string;
  /** The node's axe target, joined with a space; a pattern matches any part of it. */
  target: RegExp;
  /** Only when axe's summary of the node says this. */
  summary?: RegExp;
  /** Only at this width; both when absent. */
  width?: 390 | 1280;
  /** Only in these states; every state when absent. */
  states?: string[];
  /** Only in this theme; both when absent. */
  theme?: Theme;
  why: string;
}

/**
 * TODAY'S VIOLATIONS, EACH ONE NAMED. Event Ticketing 0.2.8 as it is; A0 fixes nothing.
 * Delete an entry when the app is fixed; never widen one to let a new element through.
 */
const ALLOWED: Allowed[] = [
  // Not a size: at 390 the app's bottom tab bar is fixed over the page's own scroller, so whichever control sits at
  // the viewport's lower edge in a shot is partly under it ("partially obscured", 2 to 15 px left showing). Which one
  // depends on where the shot is scrolled to. A control scrolled clear of the bar has its full size.
  {
    rule: "target-size",
    target: /./,
    summary: /partially obscured/,
    width: 390,
    why: "at 390 the control at the viewport's lower edge is partly under the fixed bottom tab bar; not its size",
  },
  // The footer's e-mail link at 390: a line of 13 px mono text, 17 px high, its own line in the footer's column (axe
  // names it by its address now the legal band's links are on the page too).
  { rule: "target-size", target: /^a$|^a\[href="mailto:/, summary: /insufficient size \(358px by 17px/, width: 390, why: "the footer's e-mail link is 17 px high at 390" },
  // Not a look: the account menu (OverlaysView) is drawn outside every landmark, beside the page's main.
  { rule: "region", target: /^\.wv-slide$/, states: ["account-menu"], why: "the account menu sits outside the landmarks (OverlaysView)" },
];

/** The states on a free screen (What's on, and the sheets over it; the page nobody found): only these may draw slots in their main. */
const FREE_STATES = new Set(["home", "home-calendar", "home-calendar-august", "home-filter", "home-filter-none", "remind", "venue-getting", "venue-policies", "not-found", "band", "owner-theme", "owner-theme-footer", "skin-preview", "owner-page", "owner-page-foot", "owner-page-draft", "home-reviews"]);

/** The two rules this run exists for: each must have looked at something, or the run proves nothing about it. */
const MUST_RUN = ["color-contrast", "target-size"];

function allowed(f: { rule: string; target: string; summary: string }, state: string, l: Look): boolean {
  return ALLOWED.some(
    (a) =>
      a.rule === f.rule &&
      a.target.test(f.target) &&
      (a.summary === undefined || a.summary.test(f.summary)) &&
      (a.width === undefined || a.width === l.width) &&
      (a.states === undefined || a.states.includes(state)) &&
      (a.theme === undefined || a.theme === l.theme),
  );
}

/** `VISUAL_AXE_DUMP=<dir>`: every state's violations written there too, to read the list from (never in CI). */
const DUMP = process.env["VISUAL_AXE_DUMP"];

// ── the run ─────────────────────────────────────────────────────────────────

/**
 * One state in one look (in a built-in skin, or the venue's own): reached, still, shot, its rules held (no slot in a
 * rules screen's main, every contract button the kit's locked one; under a skin, in the skin's accent with the venue's
 * own face and corners) and swept by axe.
 */
async function shoot(page: Page, info: { project: { use: { baseURL?: string } }; attach: (name: string, o: { body: string; contentType: string }) => Promise<void> }, state: State, l: Look, name: string, skin: Skin | null): Promise<void> {
        const outside: string[] = [];
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("request", (r) => {
          const url = new URL(r.url());
          if (url.protocol !== "data:" && url.protocol !== "blob:" && url.host !== new URL(info.project.use.baseURL!).host) outside.push(r.url());
        });

        await open(page, l, state.training === true, skin, { owner: state.owner === true, box: state.box === true, pages: state.pages === true, ...(state.surface === undefined ? {} : { surface: state.surface }) });
        await state.drive(page);
        const proof = typeof state.proof === "string" ? state.proof : await state.proof(page);
        await expect(page.locator(proof).first(), `never reached ${proof}`).toBeVisible({ timeout: 15_000 });
        await still(page, state.overlay === true ? "here" : (state.at ?? "top"));

        // What's on at 1280 is shot whole: the page scrolls inside the app's own scroller, so the window is made
        // as tall as what it holds (the header stays at the top), and set back after.
        const whole = state.id === "home" && l.width === 1280;
        if (whole) {
          const tall = await page.locator(SCROLL).evaluate((e) => e.scrollHeight);
          await page.setViewportSize({ width: l.width, height: tall });
          await still(page, "top");
        }
        await expect(page).toHaveScreenshot(`${name}.png`);
        if (whole) {
          await page.setViewportSize({ width: l.width, height: HEIGHT[l.width] });
          await still(page, "top");
        }

        // A rules screen carries no slot in its main: only the header and the footer are a look's there.
        if (!FREE_STATES.has(state.id)) expect(await page.locator("main [data-slot]").count(), "a slot inside a rules screen's main").toBe(0);

        // Every contract button on the screen is the kit's locked one: its class and mark, outside every slot, never the amount.
        const contracts = await page.locator(CONTRACT).evaluateAll((els) => els.map((e) => ({ kit: e.classList.contains("kit-contract"), inSlot: e.closest("[data-slot], [data-kit-slot]") !== null, words: (e.textContent ?? "").trim() })));
        for (const c of contracts) {
          expect(c.kit, `${c.words}: the kit's class`).toBe(true);
          expect(c.inSlot, `${c.words}: inside a slot`).toBe(false);
          expect(contractLabelProblem(c.words), c.words).toBeNull();
        }
        // Under a skin the contract button wears the skin's accent; its face and corners stay the venue's own.
        if (skin !== null) {
          const worn = await page.locator(CONTRACT).evaluateAll((els) => els.map((e) => { const cs = getComputedStyle(e); return { bg: cs.backgroundColor, face: cs.fontFamily, radius: cs.borderTopLeftRadius }; }));
          for (const c of worn) {
            expect(c.bg, "the contract button in the skin's accent").toBe(SKIN_ACCENT[skin][l.theme]);
            expect(c.face, "the contract button in the venue's own face").toMatch(/^"?Manrope/);
            expect(c.radius, "the contract button's own corners").toBe("13px");
          }
        }

        const result = await new AxeBuilder({ page })
          .withTags(TAGS)
          .options({ rules: { "color-contrast": { enabled: true }, "target-size": { enabled: true } } })
          .analyze();
        const nodes = (rules: typeof result.violations) => rules.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, impact: v.impact ?? "?", target: n.target.join(" "), summary: n.failureSummary ?? "" })));
        const found = nodes(result.violations);
        if (DUMP !== undefined) {
          mkdirSync(DUMP, { recursive: true });
          writeFileSync(join(DUMP, `${name}.json`), JSON.stringify(found, null, 1));
        }
        // What axe could not decide (text over a picture, a gradient) is kept for a reader, not failed on.
        await info.attach("axe.json", { body: JSON.stringify({ violations: found, incomplete: nodes(result.incomplete) }, null, 2), contentType: "application/json" });
        expect(result.passes.length, "axe examined nothing").toBeGreaterThan(0);
        const looked = new Set([...result.passes, ...result.violations, ...result.incomplete].map((r) => r.id));
        for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
        expect(
          found.filter((f) => !allowed(f, state.id, l)).map((f) => `${f.rule} (${f.impact}): ${f.target}`),
          `${name}: axe found violations not in ALLOWED`,
        ).toEqual([]);

        expect(outside, "the page reached outside the static server").toEqual([]);
        expect(errors, "the page threw").toEqual([]);
}

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const l of state.looks ?? [BASE, ...(state.more ?? [])]) {
      const name = `${state.id}--${l.theme}-${String(l.width)}-${l.lang}`;
      test(name, async ({ page }, info) => {
        await shoot(page, info, state, l, name, null);
      });
    }
  });
}

/**
 * EACH BUILT-IN SKIN'S REDUCED TABLE: What's on light and dark at both widths and in Arabic at 390 (the phone's
 * menu is the tab bar, on every 390 shot), its calendar, a kind of night chosen (Afterhours' chosen chip keeps its
 * edge), the reminder's sheet, the page nobody found, the legal band; and the rules screens in light at 1280 and dark
 * at 390: a show's page and the festival's, checkout (with a German contract button at 390), a course's checkout,
 * the order's page, the transfer's confirm page, signing in, My tickets, the terms and the withdrawal information,
 * "Cancel a contract"; the customer surface's gate, closed at 1280 and the sign-in behind it dark at 390. The states
 * are the venue's own (`STATES`), opened with `?skin=<id>`.
 */
const SKIN_TABLE: { id: string; looks: Look[]; at?: string }[] = [
  { id: "home", looks: [BASE, DARK, PHONE, PHONE_DARK, PHONE_AR] },
  { id: "home-calendar", looks: [BASE, PHONE_DARK] },
  { id: "home-filter", looks: [PHONE, DARK], at: '[aria-pressed="true"]' },
  { id: "remind", looks: [BASE] },
  { id: "not-found", looks: [BASE, PHONE_AR] },
  { id: "band", looks: [PHONE] },
  { id: "event", looks: [BASE, PHONE_DARK] },
  { id: "event-low-stock", looks: [BASE] },
  { id: "festival", looks: [BASE, PHONE_DARK] },
  { id: "checkout-now", looks: [BASE, PHONE_DARK, PHONE_DE] },
  { id: "checkout-training", looks: [BASE] },
  { id: "going", looks: [BASE, PHONE_DARK] },
  { id: "confirm", looks: [BASE] },
  { id: "signin", looks: [BASE, PHONE_DARK] },
  { id: "tickets", looks: [BASE, PHONE_DARK] },
  { id: "legal-terms", looks: [BASE, PHONE_DARK] },
  { id: "legal-withdrawal", looks: [BASE] },
  { id: "cancel", looks: [PHONE] },
  { id: "owner-theme", looks: [BASE] },
  { id: "owner-page", looks: [BASE] },
  { id: "gate-closed", looks: [BASE] },
  { id: "gate-sign-in", looks: [PHONE_DARK] },
];

for (const skin of SKINS) {
  for (const row of SKIN_TABLE) {
    const base = STATES.find((s) => s.id === row.id);
    if (base === undefined) throw new Error(`no state ${row.id}`);
    const state: State = { ...base, ...(row.at === undefined ? {} : { at: row.at }) };
    test.describe(`${skin}-${row.id}`, () => {
      for (const l of row.looks) {
        const name = `${skin}-${row.id}--${l.theme}-${String(l.width)}-${l.lang}`;
        test(name, async ({ page }, info) => {
          await shoot(page, info, state, l, name, skin);
        });
      }
    });
  }
}

// ── words on pictures ───────────────────────────────────────────────────────

/**
 * Words drawn over a picture (a show's poster art, the festival band, the
 * event page's crop and its pills) are measured here, which axe cannot do (it
 * leaves text over a gradient "incomplete"). Each such element is shot twice,
 * its words drawn and hidden: the pixels that change are its words, and the
 * hidden shot under them (and 2px around them) is the ground they sit on. The
 * words' colour laid over each of those ground pixels must read at AA (4.5:1,
 * 3:1 for large words), the worst one too. Only what a visitor sees is
 * measured: words on top at their centre, cut to the viewport and to every box
 * above them that clips (a poster, a scroller); a poster's round corner or a
 * band's empty width is no ground any word sits on.
 *
 * `PICTURE_ALLOWED`: what may read under AA, each with its measured ratio as a
 * floor (a change that makes it worse fails) and why. Never add one to let a
 * new failure through.
 */
interface PictureAllowed {
  shot: string;
  width?: 390 | 1280;
  words: RegExp;
  floor: number;
  why: string;
}
const PICTURE_ALLOWED: PictureAllowed[] = [];
const PICTURED: { id: string; drive: (page: Page) => Promise<void>; proof: string }[] = [
  { id: "home", drive: async () => undefined, proof: "main h1" },
  { id: "event", drive: (p) => openShow(p, "Neon Circuit"), proof: H1 },
  { id: "festival", drive: (p) => go(p, "festival"), proof: "#tt-h" },
  { id: "going", drive: (p) => go(p, "going"), proof: H1 },
];

for (const shot of PICTURED) {
  for (const l of [BASE, PHONE]) {
    test(`words on pictures read at AA--${shot.id}-${String(l.width)}`, async ({ page }) => {
      await open(page, l, false);
      await shot.drive(page);
      await expect(page.locator(shot.proof).first()).toBeVisible({ timeout: 15_000 });
      await still(page, "top");
      const count = await page.evaluate(() => {
        let n = 0;
        const painted = (el: Element): boolean => {
          for (let at: Element | null = el; at !== null; at = at.parentElement) {
            const cs = getComputedStyle(at);
            if (cs.backgroundImage.includes("gradient")) return true;
            const m = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor);
            const alpha = m === null ? 0 : Number(m[1]!.split(",")[3] ?? 1);
            if (alpha >= 1) return false;
          }
          return false;
        };
        for (const el of Array.from(document.querySelectorAll("[data-wv-scroll] *"))) {
          const own = Array.from(el.childNodes).some((c) => c.nodeType === Node.TEXT_NODE && (c.textContent ?? "").trim() !== "");
          if (!own || (el as HTMLElement).offsetParent === null || !painted(el)) continue;
          el.setAttribute("data-visual-pic", String(n));
          n += 1;
        }
        return n;
      });
      expect(count, "no words on a picture").toBeGreaterThan(0);
      const low: string[] = [];
      for (let i = 0; i < count; i += 1) {
        const el = page.locator(`[data-visual-pic="${String(i)}"]`);
        // In the middle of the page, never under the phone's tab bar at its foot.
        await el.evaluate((n) => n.scrollIntoView({ block: "center", inline: "nearest" }));
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        // Its box, cut to the viewport and to every box above it that clips; and whether it is on top at its centre.
        const at = await el.evaluate((n) => {
          const r = n.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          const seen = r.width > 4 && r.height > 4 && hit !== null && (hit === n || n.contains(hit));
          let c = { l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(window.innerWidth, r.right), b: Math.min(window.innerHeight, r.bottom) };
          for (let up = n.parentElement; up !== null; up = up.parentElement) {
            const cs = getComputedStyle(up);
            if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
            const b = up.getBoundingClientRect();
            c = { l: Math.max(c.l, b.left), t: Math.max(c.t, b.top), r: Math.min(c.r, b.right), b: Math.min(c.b, b.bottom) };
          }
          const x = Math.ceil(c.l);
          const y = Math.ceil(c.t);
          return { seen, clip: { x, y, width: Math.floor(c.r) - x, height: Math.floor(c.b) - y } };
        });
        if (!at.seen || at.clip.width < 4 || at.clip.height < 4) continue;
        const shown = await page.screenshot({ clip: at.clip });
        const { colour, large } = await el.evaluate((n) => {
          // Read before the words are hidden: a computed style is live.
          const cs = getComputedStyle(n as HTMLElement);
          const [colour, px, bold] = [cs.color, parseFloat(cs.fontSize), Number(cs.fontWeight) >= 700];
          (n as HTMLElement).style.setProperty("transition", "none", "important");
          (n as HTMLElement).style.setProperty("color", "transparent", "important");
          return { colour, large: px >= 24 || (bold && px >= 18.66) };
        });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const hidden = await page.screenshot({ clip: at.clip });
        await el.evaluate((n) => {
          (n as HTMLElement).style.removeProperty("color");
          (n as HTMLElement).style.removeProperty("transition");
        });
        if (process.env["VISUAL_PIC_DUMP"] !== undefined) {
          writeFileSync(join(process.env["VISUAL_PIC_DUMP"], `${shot.id}-${String(l.width)}-${String(i)}.png`), hidden);
          writeFileSync(join(process.env["VISUAL_PIC_DUMP"], `${shot.id}-${String(l.width)}-${String(i)}-words.png`), shown);
        }
        const worst = await page.evaluate(
          async ([shown, hidden, colour]) => {
            const read = async (b64: string) => {
              const img = new Image();
              img.src = `data:image/png;base64,${b64}`;
              await img.decode();
              const canvas = document.createElement("canvas");
              [canvas.width, canvas.height] = [img.width, img.height];
              const ctx = canvas.getContext("2d")!;
              ctx.drawImage(img, 0, 0);
              return { w: img.width, h: img.height, px: ctx.getImageData(0, 0, img.width, img.height).data };
            };
            const [a, b] = [await read(shown), await read(hidden)];
            // The words: the pixels the hidden shot changed, and 2px around each (the ground at a glyph's edge).
            const words = new Uint8Array(a.w * a.h);
            for (let y = 0; y < a.h; y++) {
              for (let x = 0; x < a.w; x++) {
                const i = (y * a.w + x) * 4;
                const d = Math.abs(a.px[i]! - b.px[i]!) + Math.abs(a.px[i + 1]! - b.px[i + 1]!) + Math.abs(a.px[i + 2]! - b.px[i + 2]!);
                // Under that, a corner's anti-aliasing drawn a shade differently between two shots, not a word.
                if (d < 48) continue;
                for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
                  const [xx, yy] = [x + dx, y + dy];
                  if (xx >= 0 && yy >= 0 && xx < a.w && yy < a.h) words[yy * a.w + xx] = 1;
                }
              }
            }
            // The words' colour as the browser computed it, in whatever syntax: painted once on a clear pixel and read back.
            const probe = document.createElement("canvas").getContext("2d")!;
            probe.fillStyle = colour;
            probe.fillRect(0, 0, 1, 1);
            const [r, g, bl, alpha] = probe.getImageData(0, 0, 1, 1).data;
            const al = alpha! / 255;
            const lum = (c: number[]) => {
              const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
              return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
            };
            let low = 99;
            for (let p = 0; p < words.length; p++) {
              if (words[p] === 0) continue;
              const i = p * 4;
              const under = [b.px[i]!, b.px[i + 1]!, b.px[i + 2]!];
              const over = [r! * al + under[0]! * (1 - al), g! * al + under[1]! * (1 - al), bl! * al + under[2]! * (1 - al)];
              const [hi, lo] = [lum(over), lum(under)].sort((p, q) => q - p);
              low = Math.min(low, (hi! + 0.05) / (lo! + 0.05));
            }
            return low;
          },
          [shown.toString("base64"), hidden.toString("base64"), colour] as const,
        );
        const need = large ? 3 : 4.5;
        const words = ((await el.textContent()) ?? "").trim().slice(0, 40);
        const known = PICTURE_ALLOWED.find((a) => a.shot === shot.id && (a.width === undefined || a.width === l.width) && a.words.test(words));
        if (worst < need && (known === undefined || worst < known.floor)) low.push(`"${words}" ${worst.toFixed(2)} (needs ${String(need)})`);
        if (process.env["VISUAL_PIC_DUMP"] !== undefined) console.log(`${shot.id}-${String(l.width)} #${String(i)} "${words}" ${worst.toFixed(2)} / ${String(need)} ${colour} ${JSON.stringify(at.clip)}`);
      }
      expect(low, "words under AA on a picture").toEqual([]);
    });
  }
}
