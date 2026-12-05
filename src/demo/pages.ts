/**
 * Waveform's "Our story", a page its owner made with Adminium's Landing pages
 * and switched live: what the site's own read (`_pages/`) would answer for it
 * while the Landing pages add-on is attached, as the kit's served page
 * document. In the blocks a page on the audience site may hold: no form, and
 * no picture (the demo carries none). "Private hire" is a draft: its address
 * is the site's own "This page doesn't exist", as any page that isn't live.
 *
 * Served only when the demo is opened with `?pages=on` (`../main.tsx`): the
 * demo as an install with no Landing pages add-on is the default, so its pages
 * look as they always did.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { PageEntry, ServedPage } from "../app/pages.ts";

/** Whether the demo serves its Landing pages (`?pages=on`). */
export const pagesAsked = (search: string): boolean => new URLSearchParams(search).get("pages") === "on";

const ADDRESS = "our-story";

const STORY: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How a foundry on Foundry Lane became two rooms of live music, comedy and talks.",
  language: "en-US",
  blocks: [
    {
      id: "hero",
      kind: "hero",
      heading: "Our story",
      text: "How a foundry on Foundry Lane became two rooms of live music, comedy and talks.",
    },
    { id: "start", kind: "heading", text: "It started with one night" },
    {
      id: "start-text",
      kind: "text",
      text: "In 2011 a band with nowhere to play asked to borrow the old casting shed for one night. Two hundred people came, and stood among the moulds.\n\nThe moulds went, a stage came, and the shed became the Main Room. The pattern shop upstairs became the Annex.",
    },
    {
      id: "how",
      kind: "features",
      title: "How we run the room",
      items: [
        { icon: "users", heading: "Every age, most nights", text: "Most shows are all ages; the ones that aren't say so on their page." },
        { icon: "volume-x", heading: "Quiet room", text: "A room off the bar to step out of the noise, free for anyone who needs it." },
        { icon: "heart", heading: "Fair tickets", text: "One price per ticket, the fees shown before you pay, and no resale above face value." },
      ],
    },
    { id: "said", kind: "quote", text: "The best sound in the city, and the bar staff know your name.", who: "Sam, a regular since 2014" },
    {
      id: "asked",
      kind: "questions",
      title: "Questions people ask",
      items: [
        { question: "Is there step-free access?", answer: "Yes, to both rooms, the bar and the toilets. The Annex has a lift." },
        { question: "Can I hire a room?", answer: "Yes, on nights without a show. Write to the box office with your date." },
      ],
    },
  ],
};

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: ADDRESS, title: STORY.title, language: STORY.language ?? "" }];
}

/** A live page by its address, as the read answers it: null for any other (the draft, "private-hire", is one of those). */
export function demoPage(address: string): ServedPage | null {
  return address === ADDRESS ? structuredClone(STORY) : null;
}
