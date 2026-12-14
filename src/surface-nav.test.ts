/**
 * The venue's own nav, as the kit's `surface.json` writer reads it: both sides
 * build in every language the app ships, and the Skin and Reviews rows are
 * offered only to who may write the settings. The writer itself is the kit's,
 * and tested there; `testing/surfaceBuild.test.ts` greps the real build's
 * output.
 */
import { buildSurfaceJson } from "@adminiumjs/app-kit/vite";
import { describe, expect, it } from "vitest";

import { surfaceWords } from "./i18n/surfaceWords.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./surface-nav.ts";

const MESSAGES = surfaceWords([APP_LABEL_KEY, ...SURFACE_NAV.map((n) => n.labelKey)]);
const OPTS = { appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: MESSAGES };

describe("the venue's surface.json", () => {
  it("builds both sides, every row labelled in every language the app ships", () => {
    for (const side of ["staff", "customer"] as const) {
      const doc = buildSurfaceJson(side, OPTS);
      expect(doc.appKey).toBe("events");
      expect(doc.nav.length).toBeGreaterThan(0);
      for (const row of doc.nav) expect(Object.keys(row.labels).sort()).toEqual(Object.keys(MESSAGES).sort());
    }
  });

  it("offers the venue's Skin row only to who may write the settings, and the box office writes no look", async () => {
    const rows = SURFACE_NAV.filter((entry) => entry.side === "staff" && "requires" in entry);
    // The Reviews pane too: the manager's, as the Skin pane is (its switches are the venue's settings).
    expect(rows.map((entry) => [entry.id, (entry as { requires?: string }).requires])).toEqual([
      ["skin", "table:@settings:update"],
      ["reviews", "table:@settings:update"],
    ]);
    const { ROLES } = await import("./manifest/roles.ts");
    const { LOOK_COLUMNS } = await import("./manifest/tables.ts");
    const grants = Object.fromEntries(ROLES.map((role) => [role.key, role.permissions.includes("table:@settings:update")]));
    // Adminium's `requires` names a table right: the box office holds it for the venue's other settings (Adminium 0.3.89
    // can name no column), so its row shows; its write of the look is refused by its limit, and the pane says whose it is.
    expect(grants).toEqual({ "box-office": true, "box-office-manager": true, door: false });
    const limited = (ROLES.find((role) => role.key === "box-office") as { limits?: { settings?: { writable: string[] } } }).limits?.settings?.writable ?? [];
    expect(limited.length).toBeGreaterThan(20);
    for (const column of LOOK_COLUMNS) expect(limited, column).not.toContain(column);
    // The manager writes every setting; its one limit is on orders (the server's own review columns, and the
    // "told them" tick only as the order is made).
    expect(Object.keys((ROLES.find((role) => role.key === "box-office-manager") as { limits?: object }).limits ?? {})).toEqual(["orders"]);
  });
});
