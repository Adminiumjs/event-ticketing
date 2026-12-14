// @vitest-environment jsdom
/**
 * The venue's reviews blocks write numbers and dates as the rest of the site does: in Arabic, with the Latin digits the
 * design draws (`intlTag`), never a mix of the two on one screen. In the box office's Reviews pane a buyer's words
 * take their own direction, so an English review reads whole in the Arabic box office.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { intlTag } from "../app/fmt.ts";
import type { ReviewVals } from "../app/vals/reviews.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { ReviewsBand, ReviewsScreen } from "./reviews.tsx";
import type { RvHold } from "../reviews-module/index.ts";
import { ReviewsPane, type ReviewsPaneProps } from "./ReviewsPane.tsx";

// The reviews pages drawn whole from a fresh demo: on a loaded machine past vitest's 5 s, as the other screen tests.
vi.setConfig({ testTimeout: 60_000 });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement;
async function draw(node: React.ReactNode): Promise<HTMLDivElement> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(node);
  });
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
  return host;
}
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});

function vals(): ReviewVals {
  const demo = new DemoAdminium();
  return {
    on: true,
    source: demo.audience.reviewSource!(),
    things: [],
    business: "Waveform",
    contactEmail: null,
    elsewhere: null,
    show: null,
    about: null,
    hash: "",
    promise: "checked",
    load: async () => null,
    send: async () => ({ state: null }),
    goAll: () => undefined,
    goHome: () => undefined,
  };
}

/** Arabic-Indic digits (U+0660–U+0669). */
const INDIC = /[٠-٩]/;

describe("the reviews' numbers and dates in Arabic", () => {
  it("are tagged for Latin digits in Arabic only", () => {
    expect(intlTag("ar-EG")).toBe("ar-EG-u-nu-latn");
    expect(intlTag("de-DE")).toBe("de-DE");
  });

  it("draw What's on's block and the reviews page with Latin digits, as every other figure on the site", async () => {
    const block = await draw(<ReviewsBand rv={vals()} about={null} lang="ar-EG" pad="16px" />);
    expect(block.querySelector(".rv-avg-n")?.textContent).toBe("4.3");
    expect(block.textContent).not.toMatch(INDIC);
    act(() => root?.unmount());
    const page = await draw(<ReviewsScreen rv={vals()} lang="ar-EG" pad="16px" />);
    expect(page.querySelector(".rv-avg-n")?.textContent).toBe("4.3");
    expect(page.textContent).toMatch(/2026/);
    expect(page.textContent).not.toMatch(INDIC);
  });
});

describe("the box office's Reviews pane, a buyer's words", () => {
  it("gives the name, the title, the review and the reply their own direction", async () => {
    const row = { id: 7, state: "waiting", stars: 4, shown_name: "Zeb L.", submitted_at: "2026-07-28T03:00:00.000Z", about_name: "Paper Moons", title: "Already booked the next one", body: "First time here. Friendly door staff.", reply: "Thank you." };
    const host = await draw(<ReviewsPane settings={{ reviews_on: true, reviews_public: true, venue_name: "Waveform" }} mayEdit reviews={async () => [row]} setReview={async () => true} save={async () => true} toast={() => undefined} />);
    const card = host.querySelector("article")!;
    const auto = Array.from(card.querySelectorAll('[dir="auto"]')).map((e) => e.textContent);
    expect(auto).toEqual(["Already booked the next one", "First time here. Friendly door staff.", "Thank you."]);
    expect(Array.from(card.querySelectorAll("bdi")).map((e) => e.textContent)).toEqual(["Zeb L.", "Paper Moons"]);
  });
});

describe("the box office's Reviews pane, how reviews go out", () => {
  const waiting = { id: 7, state: "waiting", stars: 4, shown_name: "Zeb L.", submitted_at: "2026-07-28T03:00:00.000Z", about_name: "Paper Moons", title: null, body: "Spare for Friday? Text 0412 555 019.", reply: null };
  const pane = (over: Partial<ReviewsPaneProps>, saved: Record<string, unknown>[] = []) => (
    <ReviewsPane settings={{ reviews_on: true, reviews_public: true, reviews_publish: "check", reviews_publish_asked: false, venue_name: "Waveform" }} mayEdit reviews={async () => [waiting]} setReview={async () => true} save={async (v) => (saved.push(v), true)} toast={() => undefined} {...over} />
  );
  const press = async (button: Element | null | undefined) => {
    expect(button).toBeTruthy();
    await act(async () => (button as HTMLButtonElement).click());
    for (let i = 0; i < 4; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
  };
  const button = (text: string) => Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.trim() === text);

  it("offers an updated venue, still checking each first, to publish at once, once: either answer is kept", async () => {
    const saved: Record<string, unknown>[] = [];
    await draw(pane({}, saved));
    expect(host.textContent).toContain("Reviews can go on the site as they come");
    expect(host.textContent).toContain("Nothing shows on the site until you publish it.");
    await press(host.querySelector('[role="note"] button'));
    expect(saved).toEqual([{ reviews_publish: "hold", reviews_publish_asked: true }]);
  });

  it("shows no note to a venue that was asked, or publishes at once already, and the three modes in its settings", async () => {
    await draw(pane({ settings: { reviews_on: true, reviews_public: true, reviews_publish: "hold", reviews_publish_asked: true, venue_name: "Waveform" } }));
    expect(host.textContent).not.toContain("Reviews can go on the site as they come");
    expect(host.textContent).toContain("unless Adminium's filter holds it for you");
    const modes = Array.from(host.querySelectorAll<HTMLInputElement>('input[name="wv-rv-mode"]'));
    expect(modes.map((m) => [m.value, m.checked])).toEqual([["check", false], ["hold", true], ["open", false]]);
    // The step-1 warning about the public key is gone: the switch now binds Adminium's read.
    expect(host.textContent).not.toContain("Until the next Adminium release");
  });

  it("says what the filter found: the hold itself, or advice while each is checked first", async () => {
    const held: RvHold = { id: "7", reasons: ["phone"], private: null, mode: "hold", held: true };
    await draw(pane({ holds: async () => new Map([["7", held]]) }));
    expect(host.querySelector("article")?.textContent).toContain("Held for you: the filter found a phone number.");
    act(() => root?.unmount());
    host.remove();
    await draw(pane({ holds: async () => new Map([["7", { ...held, mode: "check", held: false }]]) }));
    expect(host.querySelector("article")?.textContent).toContain("The filter found a phone number. Look before you publish it.");
  });

  it("never offers Publish for a review Adminium noted as sent while the site showed none", async () => {
    await draw(pane({ holds: async () => new Map([["7", { id: "7", reasons: [], private: "site-off", mode: "check", held: false }]]) }));
    const card = host.querySelector("article")!;
    expect(card.textContent).toContain("Sent while the site showed no reviews");
    expect(Array.from(card.querySelectorAll("button")).map((b) => b.textContent?.trim())).not.toContain("Publish");
  });

  it("deletes with a reason and says it can't be undone; a refusal says who may, and Delete goes", async () => {
    const asked: [unknown, unknown][] = [];
    await draw(pane({ deleteReview: async (id, reason) => (asked.push([id, reason]), "refused") }));
    await press(button("Delete"));
    expect(host.textContent).toContain("This can't be undone.");
    await press(button("Delete for good"));
    expect(host.textContent).toContain("Choose a reason.");
    expect(asked).toEqual([]);
    await act(async () => host.querySelector<HTMLInputElement>('input[value="looks-fake"]')!.click());
    await press(button("Delete for good"));
    expect(asked).toEqual([[7, "looks-fake"]]);
    expect(host.textContent).toContain("Only Adminium's Super Admin or Admin can delete a review.");
    expect(button("Delete")).toBeUndefined();
  });

  it("offers no Delete where the pane is handed none", async () => {
    await draw(pane({}));
    expect(button("Delete")).toBeUndefined();
  });
});
