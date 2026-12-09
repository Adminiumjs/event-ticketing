/**
 * Waveform's "Our story", a page its owner made with Adminium's Landing pages
 * and switched live: what the site's own read (`_pages/`) would answer for it
 * while the Landing pages add-on is attached. It is in the site page format,
 * as a server with sites serves it (`?v=2`): a one-page site document, its
 * words in the page's one language. In what a page on the audience site may
 * hold: no form, and no picture (the demo carries none). "Private hire" is a
 * draft: its address is the site's own "This page doesn't exist", as any page
 * that isn't live.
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
  v: 2,
  rev: 0,
  defaultLanguage: "en-US",
  languages: ["en-US"],
  pages: [
    {
      id: "page",
      title: "page.title",
      description: "page.description",
      sections: [
        {
          id: "hero",
          kind: "section",
          children: [
            { id: "hero-1", kind: "text", as: "heading", level: 1, text: "b.hero.heading" },
            { id: "hero-2", kind: "text", as: "paragraph", text: "b.hero.text" },
          ],
          style: { padding: "xl" },
        },
        {
          id: "start",
          kind: "section",
          children: [{ id: "start-1", kind: "text", as: "heading", level: 2, text: "b.start.text" }],
        },
        {
          id: "start-text",
          kind: "section",
          children: [{ id: "start-text-1", kind: "text", as: "paragraph", text: "b.start-text.text" }],
        },
        {
          id: "how",
          kind: "section",
          children: [
            { id: "how-1", kind: "text", as: "heading", level: 2, text: "b.how.title" },
            {
              id: "how-2",
              kind: "grid",
              style: { columns: 3, gap: "l" },
              tablet: { columns: 2 },
              phone: { columns: 1 },
              children: [
                {
                  id: "how-6",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-3", kind: "icon", icon: "users" },
                    { id: "how-4", kind: "text", as: "heading", level: 3, text: "b.how.items.0.heading" },
                    { id: "how-5", kind: "text", as: "paragraph", text: "b.how.items.0.text" },
                  ],
                },
                {
                  id: "how-10",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-7", kind: "icon", icon: "volume-x" },
                    { id: "how-8", kind: "text", as: "heading", level: 3, text: "b.how.items.1.heading" },
                    { id: "how-9", kind: "text", as: "paragraph", text: "b.how.items.1.text" },
                  ],
                },
                {
                  id: "how-14",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-11", kind: "icon", icon: "heart" },
                    { id: "how-12", kind: "text", as: "heading", level: 3, text: "b.how.items.2.heading" },
                    { id: "how-13", kind: "text", as: "paragraph", text: "b.how.items.2.text" },
                  ],
                },
              ],
            },
          ],
          style: { background: "surface" },
        },
        {
          id: "said",
          kind: "section",
          children: [{ id: "said-1", kind: "quote", text: "b.said.text", who: "b.said.who" }],
        },
        {
          id: "asked",
          kind: "section",
          children: [
            { id: "asked-1", kind: "text", as: "heading", level: 2, text: "b.asked.title" },
            {
              id: "asked-2",
              kind: "disclosure",
              summary: "b.asked.items.0.question",
              children: [{ id: "asked-3", kind: "text", as: "paragraph", text: "b.asked.items.0.answer" }],
            },
            {
              id: "asked-4",
              kind: "disclosure",
              summary: "b.asked.items.1.question",
              children: [{ id: "asked-5", kind: "text", as: "paragraph", text: "b.asked.items.1.answer" }],
            },
          ],
        },
      ],
    },
  ],
  words: {
    "en-US": {
      "b.hero.heading": "Our story",
      "b.hero.text": "How a foundry on Foundry Lane became two rooms of live music, comedy and talks.",
      "b.start.text": "It started with one night",
      "b.start-text.text": "In 2011 a band with nowhere to play asked to borrow the old casting shed for one night. Two hundred people came, and stood among the moulds.\n\nThe moulds went, a stage came, and the shed became the Main Room. The pattern shop upstairs became the Annex.",
      "b.how.title": "How we run the room",
      "b.how.items.0.heading": "Every age, most nights",
      "b.how.items.0.text": "Most shows are all ages; the ones that aren't say so on their page.",
      "b.how.items.1.heading": "Quiet room",
      "b.how.items.1.text": "A room off the bar to step out of the noise, free for anyone who needs it.",
      "b.how.items.2.heading": "Fair tickets",
      "b.how.items.2.text": "One price per ticket, the fees shown before you pay, and no resale above face value.",
      "b.said.text": "The best sound in the city, and the bar staff know your name.",
      "b.said.who": "Sam, a regular since 2014",
      "b.asked.title": "Questions people ask",
      "b.asked.items.0.question": "Is there step-free access?",
      "b.asked.items.0.answer": "Yes, to both rooms, the bar and the toilets. The Annex has a lift.",
      "b.asked.items.1.question": "Can I hire a room?",
      "b.asked.items.1.answer": "Yes, on nights without a show. Write to the box office with your date.",
      "page.title": "Our story",
      "page.description": "How a foundry on Foundry Lane became two rooms of live music, comedy and talks.",
    },
  },
};

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: ADDRESS, title: "Our story", language: "en-US" }];
}

/** A live page by its address, as the read answers it: null for any other (the draft, "private-hire", is one of those). */
export function demoPage(address: string): ServedPage | null {
  return address === ADDRESS ? structuredClone(STORY) : null;
}
