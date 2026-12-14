// @vitest-environment jsdom
/**
 * The venue's reviews blocks write numbers and dates as the rest of the site does: in Arabic, with the Latin digits the
 * design draws (`intlTag`), never a mix of the two on one screen. In the box office's Reviews pane a buyer's words
 * take their own direction, so an English review reads whole in the Arabic box office.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { intlTag } from "../app/fmt.ts";
import type { ReviewVals } from "../app/vals/reviews.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { ReviewsBand, ReviewsScreen } from "./reviews.tsx";
import { ReviewsPane } from "./ReviewsPane.tsx";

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
    send: async () => undefined,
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
