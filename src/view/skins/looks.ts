/**
 * WHAT THE PAGE KNOWS OF EACH BUILT-IN SKIN, AS PLAIN DATA: its id, its
 * colours in each theme (the grounds an owner's accent is held to, every
 * text token drawn on them, its accents and their words) and the share of
 * its accent in its tint. No drawing and no stylesheet: the audience side's
 * hold (`../../app/brand.ts`) reads the same values the skin's `tokens.css`
 * writes, and each skin's `tokens.test.ts` holds the two equal, so what is
 * measured is what a buyer sees.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";

import { VENUE_LOOK } from "../../app/look.ts";

/**
 * The skins, the venue's own first: it keeps its id (`venue`) and its shown name is the app's own ("Venue"). Poster
 * and Editorial are the family's (every shop app wears them, with the same values); Afterhours is Event Ticketing's
 * own.
 */
export const SKIN_IDS = ["venue", "poster", "editorial", "afterhours"] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export const isSkinId = (value: unknown): value is SkinId => typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value);

/** A skin as the hold reads it: its colours and its accent's share in its tint (`--accent-soft`) per theme. */
export interface SkinLook extends HoldLook {
  accentSoft: Readonly<Record<"light" | "dark", number>>;
}

/** The venue's own (`../../app/tokens.css`): its tint 10% light and 20% dark. */
export const VENUE_SKIN_LOOK: SkinLook = { ...VENUE_LOOK, accentSoft: { light: 0.1, dark: 0.2 } };

/** Poster's colours (`poster/tokens.css`): the family's, as Maker Shop, Print Shop and Online Ordering wear them. */
export const POSTER_LOOK: SkinLook = {
  accent: { light: "#1c3dd1", dark: "#93a8ff" },
  tokens: {
    light: { "--bg": "#fff8e6", "--surface": "#ffffff", "--surface-2": "#fff2d1", "--surface-3": "#ffe6a6", "--border-control": "#18181c", "--fg": "#111114", "--fg-muted": "#3b3b43", "--fg-subtle": "#4a4a53", "--accent-fg": "#ffffff", "--accent-2": "#ff6a3d", "--accent-2-fg": "#111114", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#0e0e11", "--surface": "#18181d", "--surface-2": "#202027", "--surface-3": "#2b2b34", "--border-control": "#f3f1ea", "--fg": "#f8f6f0", "--fg-muted": "#cecbc3", "--fg-subtle": "#b3b0a8", "--accent-fg": "#0e0e11", "--accent-2": "#ff8c66", "--accent-2-fg": "#0e0e11", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  accentSoft: { light: 0.12, dark: 0.12 },
};

/** Editorial's colours (`editorial/tokens.css`): the family's, as Maker Shop, Print Shop, Bookings and Hotel wear them. */
export const EDITORIAL_LOOK: SkinLook = {
  accent: { light: "#8a1d14", dark: "#f2a091" },
  tokens: {
    light: { "--bg": "#f4f0e8", "--surface": "#fbf9f4", "--surface-2": "#f7f3ec", "--surface-3": "#ebe5d9", "--border-control": "#8c8270", "--fg": "#17150f", "--fg-muted": "#47423a", "--fg-subtle": "#57513f", "--accent-fg": "#ffffff", "--accent-2": "#1f3a5f", "--accent-2-fg": "#ffffff", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#12110e", "--surface": "#1a1915", "--surface-2": "#211f1a", "--surface-3": "#2b2822", "--border-control": "#8d8676", "--fg": "#f2eee4", "--fg-muted": "#c8c1b2", "--fg-subtle": "#ada596", "--accent-fg": "#17150f", "--accent-2": "#a9c2e3", "--accent-2-fg": "#12110e", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  accentSoft: { light: 0.12, dark: 0.12 },
};

/** Afterhours' colours (`afterhours/tokens.css`): the comp's (`Waveform Looks`, its `[data-skin=afterhours]` block). */
export const AFTERHOURS_LOOK: SkinLook = {
  accent: { light: "#5b21d9", dark: "#b8a1ff" },
  tokens: {
    light: { "--bg": "#e9e8ee", "--surface": "#f7f7fa", "--surface-2": "#f0eff4", "--surface-3": "#dddbe4", "--border-control": "#6e6a80", "--fg": "#0d0c12", "--fg-muted": "#3f3c4a", "--fg-subtle": "#4c4958", "--accent-fg": "#ffffff", "--accent-2": "#c3f53c", "--accent-2-fg": "#0d0c12", "--pos": "#0a6640", "--warn": "#874700", "--danger": "#ad1d38", "--info": "#1d4fbd" },
    dark: { "--bg": "#0b0a10", "--surface": "#14121b", "--surface-2": "#1b1924", "--surface-3": "#25222f", "--border-control": "#8a85a0", "--fg": "#f3f2f7", "--fg-muted": "#c6c2d3", "--fg-subtle": "#aaa5bb", "--accent-fg": "#0b0a10", "--accent-2": "#c3f53c", "--accent-2-fg": "#0b0a10", "--pos": "#47d39a", "--warn": "#f0b25e", "--danger": "#ff7d88", "--info": "#80b1ff" },
  },
  accentSoft: { light: 0.12, dark: 0.12 },
};

export const LOOKS: Readonly<Record<SkinId, SkinLook>> = { venue: VENUE_SKIN_LOOK, poster: POSTER_LOOK, editorial: EDITORIAL_LOOK, afterhours: AFTERHOURS_LOOK };
