/**
 * THE VENUE'S OWN COLOURS, AS SCRIPT READS THEM: the default look ("Venue")
 * the hold and the drawings need as plain `#rrggbb`, never typed into a
 * screen. `tokens.css` is where the page reads them; `tokens.test.ts` holds
 * the two equal, so they never drift.
 *
 *  - `VENUE_LOOK`: the colours the skin kit's hold (`holdOwnerTheme`) keeps
 *    an owner's accent readable against, per theme (`brand.ts`);
 *  - `VENUE_ACCENT`: the accent a drawing is made in (the waveform under the
 *    venue's name, a show's sales-pace line), when the owner set none;
 *  - `WAVE_INK`: the quiet line the loading skeleton and a ticket's tear are
 *    drawn in;
 *  - `avatarTint`: a signed-in buyer's avatar, a tint of a hue from their
 *    address (the buyer's own colour, from data).
 *
 * A drawing made in script (an SVG picture) can't read a custom property,
 * so these are its colours; everything drawn with CSS reads the tokens.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";

export const VENUE_LOOK: HoldLook = {
  tokens: {
    light: {
      "--bg": "#f6f6f8",
      "--surface": "#ffffff",
      "--surface-2": "#fafafa",
      "--surface-3": "#f1f1f4",
      "--border-control": "#84848f",
      "--fg": "#191920",
      "--fg-muted": "#4a4a54",
      "--fg-subtle": "#5a5a65",
      "--accent-fg": "#ffffff",
      "--accent-2": "#191920",
      "--accent-2-fg": "#ffffff",
      "--pos": "#0b7d59",
      "--warn": "#a95800",
      "--danger": "#cf273c",
      "--info": "#1c59e0",
    },
    dark: {
      "--bg": "#0a0a0d",
      "--surface": "#141419",
      "--surface-2": "#1a1a20",
      "--surface-3": "#24242c",
      "--border-control": "#8b8b96",
      "--fg": "#f4f4f6",
      "--fg-muted": "#b7b7c3",
      "--fg-subtle": "#a1a1ad",
      "--accent-fg": "#0f0f14",
      "--accent-2": "#f4f4f6",
      "--accent-2-fg": "#0f0f14",
      "--pos": "#3ecf8e",
      "--warn": "#e0a458",
      "--danger": "#ff6b6b",
      "--info": "#6ea8ff",
    },
  },
  accent: { light: "#a21caf", dark: "#e08bea" },
};

/** The venue's accent in a theme: the magenta, lighter on the dark theme so words on it keep their contrast. */
export const VENUE_ACCENT = (light: boolean): string => (light ? VENUE_LOOK.accent.light : VENUE_LOOK.accent.dark);

/** The quiet line a loading skeleton and a ticket's tear are drawn in. */
export const WAVE_INK = (light: boolean): string => (light ? "#c9c9d2" : "#3a3a44");

/** A signed-in buyer's avatar: a soft tint of their own hue (from their address), lighter in the light theme. */
export const avatarTint = (light: boolean, hue: number): string => `oklch(${light ? "0.86 0.08" : "0.42 0.1"} ${String(hue)})`;
