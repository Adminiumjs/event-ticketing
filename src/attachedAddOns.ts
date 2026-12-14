/**
 * The add-ons attached to the install a CUSTOMER page is served for. Its own
 * module, apart from the staff config: the kit's staff entry carries the
 * session transport, and an audience bundle carries nothing of the box office.
 */
import { instanceBase } from "@adminiumjs/app-kit/url";

import { HOSTED } from "./surface.ts";

/**
 * Where this page's install answers its config: the page's own mount. The
 * plain mount and a deep link under it ask the baked base, an instance mount
 * (`/apps/<key>/<slug>/customer/`) asks its own, and a mapped domain asks `/`,
 * the only place that knows which install the host is for.
 */
export function customerMount(bakedBase: string, pathname: string): string {
  const baked = bakedBase.endsWith("/") ? bakedBase : `${bakedBase}/`;
  const b = baked.split("/").filter((p) => p !== "");
  if (b.length !== 3 || b[0] !== "apps") return baked;
  return instanceBase(baked, pathname) ?? (pathname.split("/").filter((p) => p !== "")[0] === "apps" ? baked : "/");
}

const record = (v: unknown): Record<string, unknown> => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/**
 * The add-ons attached to this page's install, by key, or null outside a
 * hosted build, or when no config answers.
 *
 * Read from the page's own mount, never the baked base: a later install is
 * served at `/apps/<key>/<slug>/customer/`, and the baked
 * `/apps/<key>/customer/` names the first install, whose add-ons are not this
 * one's. The options are test seams only: the page passes nothing.
 */
export async function loadAttachedAddOns(opts: { hosted?: boolean; base?: string; pathname?: string; fetchImpl?: typeof fetch } = {}): Promise<Record<string, unknown> | null> {
  if (!(opts.hosted ?? HOSTED)) return null;
  const base = opts.base ?? customerMount(import.meta.env.BASE_URL, opts.pathname ?? window.location.pathname);
  const doFetch = opts.fetchImpl ?? fetch;
  try {
    const res = await doFetch(`${base}surface-config.json`, { cache: "no-store" });
    if (!res.ok) return null;
    const doc: unknown = await res.json();
    return record(record(doc).addOns);
  } catch {
    return null;
  }
}
