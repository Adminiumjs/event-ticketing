/**
 * The venue on a real Adminium: the box office and the door served by
 * Adminium to the person signed in to it, or the audience's pages through the
 * venue's browser keys — the same screens the demo draws, through the real
 * doors (`../data/adminium*.ts`).
 *
 * The staff build reads its whole start from the staff `surface-config.json`;
 * the audience's from the customer one, or from a standalone build's baked
 * address and key. Nothing here falls back to invented rows: a build with no
 * Adminium to reach says so and stops.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { resolveLocale } from "../i18n/locales.ts";
import { HOSTED, SURFACE_SIDE } from "../surface.ts";
import type { View } from "../surface-nav.ts";
import { WaveRoot } from "./WaveRoot.tsx";
import { WaveApp, type BoxScreen, type Screen } from "./wave.ts";

export type StartupFailure = (detail: string, code: string | null) => void;

/** An address's origin, read against the page's own (`""` is this same origin). */
function originOf(url: string): string {
  try {
    return new URL(url, window.location.href).origin;
  } catch {
    return window.location.origin;
  }
}

export async function bootAdminium(mount: HTMLElement, fail: StartupFailure): Promise<void> {
  // The reader's language among those offered: the server's, once its config is read (`../i18n/served.ts`), else the
  // eight the app ships.
  const readerLang = (): string => resolveLocale(typeof navigator === "undefined" ? [] : navigator.languages);
  const theme = window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  let app: WaveApp;

  // Each side loads only its own door: the branch not taken folds away, and its imports with it.
  if (HOSTED && SURFACE_SIDE === "staff") {
    const [{ loadStaffConfig }, { createSessionTransport }, { AdminiumStaff }] = await Promise.all([import("../staffConnection.ts"), import("@adminiumjs/app-kit/staff"), import("../data/adminiumStaff.ts")]);
    const staff = await loadStaffConfig();
    if (staff === null) {
      fail("This Adminium did not answer the box office's configuration. It may be older than this app, or the app is not installed.", "NO_BACKEND");
      return;
    }
    if (staff.user === null || staff.csrfToken === null) {
      window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const transport = createSessionTransport({
      tableOfRef: staff.tables,
      connectionId: staff.connectionId ?? undefined,
      installId: staff.installId,
      staff: { csrfToken: staff.csrfToken, timezone: staff.timezone, timezoneSource: staff.timezoneSource, serverTimezone: staff.serverTimezone, currency: staff.currency },
      refreshToken: async () => (await loadStaffConfig())?.csrfToken ?? null,
    });
    const port = new AdminiumStaff(transport, staff);
    app = new WaveApp({ boxOffice: port, door: port }, "box", { lang: readerLang(), theme });
  } else {
    const [{ resolveSurfaceConfig }, { loadAttachedAddOns }, { AdminiumAudience }] = await Promise.all([import("../publicConfig.ts"), import("../attachedAddOns.ts"), import("../data/adminiumAudience.ts")]);
    const served = await resolveSurfaceConfig();
    if (served === null) {
      fail(
        "This build has no backend configured. A hosted audience site needs a key bound to it in Studio (or VITE_ADMINIUM_PUBLISHABLE_KEY baked at build time); a standalone build needs that and VITE_ADMINIUM_API_BASE_URL.",
        "NO_BACKEND",
      );
      return;
    }
    // Adminium closed this surface with nothing to read by (its key taken back, its host's surface gone): the site says
    // so, in the visitor's language, and draws nothing else.
    if (served === "closed") {
      const { showClosedAlone } = await import("../view/ClosedAlone.tsx");
      await showClosedAlone(mount, readerLang(), theme);
      return;
    }
    // The customer surface the site was served for (`./gate.ts`): one the owner switched off is behind its gate from
    // the start, and only what every surface keeps open is read.
    if (served.surface?.open === false) {
      const { setGate } = await import("./gate.ts");
      setGate("closed");
    }
    // Receipts come from an add-on: the hosted page's configuration says whether one is attached.
    // This install's own: a later install's page is served under its own mount, with its own add-ons.
    const attached = await loadAttachedAddOns();
    const port = new AdminiumAudience({ ...served, receipts: attached?.["invoices"] !== undefined });
    app = new WaveApp({ audience: port }, "audience", { lang: readerLang(), theme });
    // Signed out on another device, or the details deleted: this tab lets go too, and says so.
    port.onSessionEnded(() => app.buyer.sessionEnded());
    // A tab the box office's Skin pane opened as its preview takes the unsaved skin from it, and only from it: the
    // site's own origin and the Adminium's it talks to, from the served config (`./skinPreview.ts`). Never inside
    // Adminium's frame.
    if (window.parent === window) {
      const { startSkinPreview } = await import("./skinPreview.ts");
      startSkinPreview([window.location.origin, originOf(served.baseUrl)]);
    }
    // A preview or throwaway server's built-in skin, worn for this page load only (stored nowhere); a package draws over it.
    if (served.look !== undefined) (await import("../view/skins/choose.ts")).takeServedLook(served.look);
    // The install's own skin, when it has one: loaded within the kit's budget or not at all, before the first paint.
    // An open tab asks the config again when it is shown: a skin taken away drops at once.
    if (served.skin !== undefined) {
      const { bootSkin } = await import("../view/skin/kit.tsx");
      await bootSkin(served.skin, async () => {
        const again = await resolveSurfaceConfig();
        return again === null || again === "closed" ? null : (again.skin ?? null);
      });
    }
  }

  await app.start();
  const path = window.location.pathname;
  const hash = window.location.hash;
  // A link's code leaves the address bar at once: a reload must not spend it again.
  // A page of the venue's (`…/pages/<address>`) is no link, whatever its address says.
  if (app.persona === "audience" && hash !== "" && /\/(o|t|c|confirm)\/?$/.test(path) && !/\/pages\/[^/]+\/?$/.test(path)) window.history.replaceState(window.history.state, "", path.replace(/\/(o|t|c|confirm)\/?$/, "/"));
  // The address bar's screen first, then where a link takes the reader: the link wins.
  if (HOSTED) await attachToHost(app);
  if (app.persona === "audience") {
    const { pathUnderBase, surfaceBase } = await import("@adminiumjs/app-kit/url");
    await app.arrive(pathUnderBase(path, surfaceBase(path, import.meta.env.BASE_URL)), hash);
    // The built-in skin the venue chose, its sheet in before the first paint; an install's own skin package is the look instead.
    const { SKIN } = await import("../view/skin/kit.tsx");
    if (SKIN.getState().skin === null) {
      const [{ wearSkin }, { skinOf }, { lookNow }] = await Promise.all([import("../view/skins/index.ts"), import("../view/skins/choose.ts"), import("./skinPreview.ts")]);
      await wearSkin(skinOf(lookNow(app.world()?.settings.look)["skin"] ?? null));
    }
  }

  createRoot(mount).render(
    <StrictMode>
      <WaveRoot app={app} />
    </StrictMode>,
  );
}

/** The screen the address bar names. */
function viewOf(app: WaveApp): View {
  return app.persona === "box" ? app.state.bx : app.state.scr;
}

/**
 * Hosted inside Adminium: the address bar follows the screen, and the
 * dashboard's frame — its theme, its language, its sidebar — drives the app.
 */
async function attachToHost(app: WaveApp): Promise<void> {
  const [{ attachUrlSync }, { connectToHost }, { SURFACE_NAV, APP_KEY, PAGES_PREFIX }] = await Promise.all([import("@adminiumjs/app-kit/url"), import("@adminiumjs/app-kit/embed"), import("../surface-nav.ts")]);
  // The box office's own screens change through its controller; only the staff build loads it.
  const staffGo = HOSTED && SURFACE_SIDE === "staff" ? (await import("./box.ts")).boxOf(app) : null;
  let bridge: { navigated: (path: string) => void } | null = null;
  const sync = attachUrlSync<View>({
    nav: SURFACE_NAV,
    side: SURFACE_SIDE,
    bakedBase: import.meta.env.BASE_URL,
    go: (view) => (staffGo !== null ? staffGo.go(view as BoxScreen) : app.go(view as Screen)),
    current: () => viewOf(app),
    onPath: (path) => bridge?.navigated(path),
  });
  bridge = await connectToHost(APP_KEY, SURFACE_SIDE as "staff" | "customer", sync.path(), {
    onTheme: (theme) => app.setState({ theme }),
    onLocale: (tag) => app.setState({ lang: resolveLocale([tag]) }),
    onPath: (path) => sync.applyPath(path),
  });
  let last = viewOf(app);
  // A show's own page keeps its own address (`events/{slug}`), as the link to it reads: a reload, or the
  // address copied from the bar, opens that show; a page of the venue's keeps `pages/{address}` the same way.
  // The screens with a menu entry keep theirs (`sync`).
  let showPath: string | null = null;
  app.subscribe(() => {
    if (app.persona === "audience") {
      const s = app.state;
      const w = app.world();
      const show = s.scr !== "event" || w === null ? undefined : s.evId !== null ? w.byId.get(s.evId) : s.pendingSlug !== null ? w.bySlug.get(s.pendingSlug) : undefined;
      // A legal page keeps `legal/{page}`, and "Cancel a contract" `cancel`, the same way.
      const want =
        show !== undefined
          ? `events/${show.slug}`
          : (s.scr === "page" || s.scr === "404") && s.page !== null
            ? `${PAGES_PREFIX}/${encodeURIComponent(s.page)}`
            : s.scr === "legal" && s.page !== null
              ? `legal/${s.page}`
              : s.scr === "cancel"
                ? "cancel"
                : null;
      if (want !== showPath) {
        showPath = want;
        const path = want ?? sync.path();
        window.history.replaceState(window.history.state, "", `${sync.base}${path}${window.location.search}`);
        bridge?.navigated(path);
      }
    }
    const now = viewOf(app);
    if (now === last) return;
    last = now;
    sync.reflect();
  });
}
