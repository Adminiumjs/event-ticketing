/**
 * WHAT THE PAGE KNOWS OF EACH BUILT-IN SKIN, AS PLAIN DATA: its id, its
 * colours in each theme (the grounds an owner's accent is held to, every
 * text token drawn on them, its accents and their words) and the share of
 * its accent in its tint. No drawing and no stylesheet: the audience side's
 * hold (`../../app/brand.ts`) reads the same values the skin's `tokens.css`
 * writes, and each skin's `tokens.test.ts` holds the two equal, so what is
 * measured is what a buyer sees. The box office's Skin pane reads the same
 * values, so what an owner reads there is what a buyer sees.
 *
 * THE FACES. A skin offers its own faces (the ones its sheet serves, so a
 * chosen face is always loaded while it is worn), Manrope (the venue's own,
 * always served) and three stacks every device has. A display face
 * (Unbounded) is only ever a heading. The first of each list is the skin's
 * own.
 */
import type { FaceCatalogue, HoldLook } from "@adminiumjs/skin-kit";

import { VENUE_LOOK } from "../../app/look.ts";

/**
 * The skins, the venue's own first: it keeps its id (`venue`) and its shown name is the app's own ("Venue"). Poster
 * and Editorial are the family's (every shop app wears them, with the same values); Afterhours is Event Ticketing's
 * own.
 */
export const SKIN_IDS = ["venue", "poster", "editorial", "afterhours"] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export const isSkinId = (value: unknown): value is SkinId => typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value);

/**
 * Every face a skin may offer, by the id the settings keep: its stack as the skin's `tokens.css` writes it (the Arabic
 * face each skin loads beside it in the same stack), and whether it is a heading face only.
 */
export const FACES = {
  manrope: { stack: '"Manrope", system-ui, "Segoe UI", "Noto Sans", "Noto Sans Arabic", sans-serif', name: "Manrope" },
  system: { stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', name: null },
  serif: { stack: 'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, Cambria, "Times New Roman", serif', name: null },
  rounded: { stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT", "Arial Rounded MT Bold", Calibri, sans-serif', name: null },
  bricolage: { stack: '"Bricolage Grotesque", "Changa", system-ui, sans-serif', name: "Bricolage Grotesque" },
  "dm-sans": { stack: '"DM Sans", "Changa", system-ui, sans-serif', name: "DM Sans" },
  fraunces: { stack: '"Fraunces", "Markazi Text", Georgia, serif', name: "Fraunces" },
  "libre-franklin": { stack: '"Libre Franklin", "Markazi Text", system-ui, sans-serif', name: "Libre Franklin" },
  unbounded: { stack: '"Unbounded", "Alexandria", system-ui, sans-serif', name: "Unbounded", script: true },
  "inter-tight": { stack: '"Inter Tight", "Alexandria", system-ui, sans-serif', name: "Inter Tight" },
} as const satisfies Record<string, { stack: string; name: string | null; script?: boolean }>;
export type FaceId = keyof typeof FACES;
export const FACE_IDS = Object.keys(FACES) as FaceId[];
export const isFaceId = (value: unknown): value is FaceId => typeof value === "string" && Object.hasOwn(FACES, value);

/** The catalogue as the skin kit reads it (`holdOwnerTheme`'s `faces`, `allowedFace`): a display face is a heading only. */
export const FACE_CATALOGUE: FaceCatalogue = Object.fromEntries(
  FACE_IDS.map((id) => {
    const face: { stack: string; script?: boolean } = FACES[id];
    return [id, face.script === true ? { stack: face.stack, script: true } : { stack: face.stack }];
  }),
);

/** The faces every skin offers besides its own: Manrope and the device's three. */
const SHARED_FACES = ["manrope", "system", "serif", "rounded"] as const satisfies readonly FaceId[];

/**
 * A skin as the hold reads it: its colours, its accent's share in its tint (`--accent-soft`) per theme, and the faces
 * an owner may choose over it, by id.
 */
export interface SkinLook extends HoldLook {
  accentSoft: Readonly<Record<"light" | "dark", number>>;
  faces: { heading: readonly FaceId[]; text: readonly FaceId[] };
}

/** The venue's own (`../../app/tokens.css`): its tint 10% light and 20% dark; Manrope and the device's faces. */
export const VENUE_SKIN_LOOK: SkinLook = { ...VENUE_LOOK, accentSoft: { light: 0.1, dark: 0.2 }, faces: { heading: SHARED_FACES, text: SHARED_FACES } };

/** Poster's colours (`poster/tokens.css`): the family's, as Maker Shop, Print Shop and Online Ordering wear them. */
export const POSTER_LOOK: SkinLook = {
  accent: { light: "#1c3dd1", dark: "#93a8ff" },
  tokens: {
    light: { "--bg": "#fff8e6", "--surface": "#ffffff", "--surface-2": "#fff2d1", "--surface-3": "#ffe6a6", "--border-control": "#18181c", "--fg": "#111114", "--fg-muted": "#3b3b43", "--fg-subtle": "#4a4a53", "--accent-fg": "#ffffff", "--accent-2": "#ff6a3d", "--accent-2-fg": "#111114", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#0e0e11", "--surface": "#18181d", "--surface-2": "#202027", "--surface-3": "#2b2b34", "--border-control": "#f3f1ea", "--fg": "#f8f6f0", "--fg-muted": "#cecbc3", "--fg-subtle": "#b3b0a8", "--accent-fg": "#0e0e11", "--accent-2": "#ff8c66", "--accent-2-fg": "#0e0e11", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  accentSoft: { light: 0.12, dark: 0.12 },
  faces: { heading: ["bricolage", "dm-sans", ...SHARED_FACES], text: ["dm-sans", "bricolage", ...SHARED_FACES] },
};

/** Editorial's colours (`editorial/tokens.css`): the family's, as Maker Shop, Print Shop, Bookings and Hotel wear them. */
export const EDITORIAL_LOOK: SkinLook = {
  accent: { light: "#8a1d14", dark: "#f2a091" },
  tokens: {
    light: { "--bg": "#f4f0e8", "--surface": "#fbf9f4", "--surface-2": "#f7f3ec", "--surface-3": "#ebe5d9", "--border-control": "#8c8270", "--fg": "#17150f", "--fg-muted": "#47423a", "--fg-subtle": "#57513f", "--accent-fg": "#ffffff", "--accent-2": "#1f3a5f", "--accent-2-fg": "#ffffff", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#12110e", "--surface": "#1a1915", "--surface-2": "#211f1a", "--surface-3": "#2b2822", "--border-control": "#8d8676", "--fg": "#f2eee4", "--fg-muted": "#c8c1b2", "--fg-subtle": "#ada596", "--accent-fg": "#17150f", "--accent-2": "#a9c2e3", "--accent-2-fg": "#12110e", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  accentSoft: { light: 0.12, dark: 0.12 },
  faces: { heading: ["fraunces", "libre-franklin", ...SHARED_FACES], text: ["libre-franklin", "fraunces", ...SHARED_FACES] },
};

/** Afterhours' colours (`afterhours/tokens.css`): the comp's (`Waveform Looks`, its `[data-skin=afterhours]` block). */
export const AFTERHOURS_LOOK: SkinLook = {
  accent: { light: "#5b21d9", dark: "#b8a1ff" },
  tokens: {
    light: { "--bg": "#e9e8ee", "--surface": "#f7f7fa", "--surface-2": "#f0eff4", "--surface-3": "#dddbe4", "--border-control": "#6e6a80", "--fg": "#0d0c12", "--fg-muted": "#3f3c4a", "--fg-subtle": "#4c4958", "--accent-fg": "#ffffff", "--accent-2": "#c3f53c", "--accent-2-fg": "#0d0c12", "--pos": "#0a6640", "--warn": "#874700", "--danger": "#ad1d38", "--info": "#1d4fbd" },
    dark: { "--bg": "#0b0a10", "--surface": "#14121b", "--surface-2": "#1b1924", "--surface-3": "#25222f", "--border-control": "#8a85a0", "--fg": "#f3f2f7", "--fg-muted": "#c6c2d3", "--fg-subtle": "#aaa5bb", "--accent-fg": "#0b0a10", "--accent-2": "#c3f53c", "--accent-2-fg": "#0b0a10", "--pos": "#47d39a", "--warn": "#f0b25e", "--danger": "#ff7d88", "--info": "#80b1ff" },
  },
  accentSoft: { light: 0.12, dark: 0.12 },
  faces: { heading: ["unbounded", "inter-tight", ...SHARED_FACES], text: ["inter-tight", ...SHARED_FACES] },
};

export const LOOKS: Readonly<Record<SkinId, SkinLook>> = { venue: VENUE_SKIN_LOOK, poster: POSTER_LOOK, editorial: EDITORIAL_LOOK, afterhours: AFTERHOURS_LOOK };
