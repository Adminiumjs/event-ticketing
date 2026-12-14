import { adminiumApp } from "@adminiumjs/app-kit/vite";
import { defineConfig, type UserConfig } from "vite";
import type { InlineConfig } from "vitest/node";
import react from "@vitejs/plugin-react";

import { DEMO_APP_KEY, DEMO_CLOCK, DEMO_DIR, DEMO_FRAMES, DEMO_PERSONAS, DEMO_SCREENS, DEMO_TOGGLES } from "./src/demo-card.ts";
import { DEMO_CARD_MESSAGES } from "./src/i18n/strings/card.ts";
import { surfaceWords } from "./src/i18n/surfaceWords.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./src/surface-nav.ts";

// https://vite.dev/config/
// `base` defaults to "/". The `build:demo` script overrides it with
// --base=/demo/event-ticketing/app/ so the app can be served from the website's
// demo sub-path.
/*
 * The suite's settings sit beside the build's. Vitest carries its own Vite, so
 * its `test` key is typed here rather than by its augmentation of that copy.
 */
const config: UserConfig & { test: InlineConfig } = {
  plugins: [
    react(),
    /*
     * The kit's plugin: every build flag defined (so `SURFACE_SIDE`, `HOSTED`
     * and `DEMO` in `src/surface.ts` fold in every build), the hosted dev
     * proxy (`/api` and a side's `surface-config.json` back to the local
     * Adminium `ADMINIUM_DEV_API` names), `surface.json` beside a surface
     * build's index from the same nav the app routes with (its labels the
     * screens' own sentences), and `demo.json` beside the demo build only
     * (screens, shortcuts, clock row, the online switch, in all eight
     * languages).
     */
    adminiumApp({
      proxy: { surfaceConfig: true },
      emit: {
        surface: {
          appKey: APP_KEY,
          appLabelKey: APP_LABEL_KEY,
          nav: SURFACE_NAV,
          messages: surfaceWords([APP_LABEL_KEY, ...SURFACE_NAV.map((n) => n.labelKey)]),
        },
        demo: {
          appKey: DEMO_APP_KEY,
          dir: DEMO_DIR,
          frames: DEMO_FRAMES,
          screens: DEMO_SCREENS,
          personas: [...DEMO_PERSONAS],
          clock: DEMO_CLOCK,
          toggles: [...DEMO_TOGGLES],
          messages: DEMO_CARD_MESSAGES,
        },
      },
    }),
  ],
  // The kit's shared suites run the published validator over the whole manifest: on a loaded machine that takes more than 5 s.
  test: { testTimeout: 30_000 },
  build: {
    rollupOptions: {
      output: {
        /*
         * Two vendor chunks. React barely changes between releases and the
         * icon set is the biggest dependency, so splitting them keeps the app
         * chunk under Rollup's 500 kB warning and lets a browser reuse both
         * across deploys.
         */
        manualChunks: {
          react: ["react", "react-dom", "react-dom/client"],
          icons: ["lucide-react"],
        },
      },
    },
  },
};

export default defineConfig(config);
