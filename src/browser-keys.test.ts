/**
 * TWO VENUES ON ONE HOST NEVER SHARE A BUYER'S SESSION, A PAYMENT ON ITS WAY OR A DOOR'S QUEUE.
 *
 * Served for one install at `/apps/events/<name>/customer/` (or `/staff/`),
 * every name the app keeps in the browser carries `@<name>`; on the bare
 * mounts, a domain of its own and the demo, the names stay as they always were.
 * A scan holds every module to the one list in `browser-keys.ts`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { browserKey, instanceOf, KEYS } from "./browser-keys.ts";

const CUSTOMER = "/apps/events/customer/";
const STAFF = "/apps/events/staff/";

describe("which install a page is for", () => {
  it("names the install on a shared host, and nothing on the bare mounts, a domain or the demo", () => {
    expect(instanceOf("/apps/events/loft/customer/", CUSTOMER)).toBe("loft");
    expect(instanceOf("/apps/events/loft/customer/tickets", CUSTOMER)).toBe("loft");
    expect(instanceOf("/apps/events/loft/staff/door", STAFF)).toBe("loft");
    expect(instanceOf("/apps/events/customer/", CUSTOMER)).toBeNull();
    expect(instanceOf("/apps/events/customer/tickets", CUSTOMER)).toBeNull();
    expect(instanceOf("/apps/events/staff/", STAFF)).toBeNull();
    expect(instanceOf("/", "/")).toBeNull();
    expect(instanceOf("/demo/event-ticketing/app/", "/demo/event-ticketing/app/")).toBeNull();
    // Another app's install on the same host is not this one.
    expect(instanceOf("/apps/hotel/loft/customer/", CUSTOMER)).toBeNull();
  });

  it("keeps two installs' names apart, and the bare mount's as they were", () => {
    expect(browserKey(`${KEYS.session}.customer`, "loft")).toBe("wv.session.customer@loft");
    expect(browserKey(`${KEYS.session}.customer`, "cellar")).toBe("wv.session.customer@cellar");
    expect(browserKey(KEYS.paying, "loft")).toBe("wv.paying@loft");
    expect(browserKey(KEYS.doorQueue, "loft")).toBe("wv-door-queue@loft");
    expect(browserKey(KEYS.weekend, null)).toBe("wv-weekend");
    // In the test runner there is no page: the names are the bare mount's.
    expect(browserKey(KEYS.paying)).toBe("wv.paying");
  });
});

describe("the app's own code", () => {
  const SRC = join(__dirname);
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return name === "testing" ? [] : files(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it("names a browser key only through browser-keys.ts", () => {
    const literal = new RegExp(Object.values(KEYS).map((k) => k.replace(/[.-]/g, "\\$&")).join("|"));
    const stray = files(SRC)
      .filter((f) => !f.endsWith("browser-keys.ts"))
      .filter((f) => literal.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(stray).toEqual([]);
  });

  it("keeps nothing else in the browser's storage", () => {
    const stores = files(SRC)
      .filter((f) => /\b(localStorage|sessionStorage)\b/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f))
      .sort();
    expect(stores).toEqual(["app/box.ts", "app/buyer.ts", "app/door.ts", "app/wave.ts", "data/adminiumAudience.ts"]);
  });
});
