/**
 * What the box office hands its Skin pane (`../view/SkinPane.tsx`): the
 * venue's settings row as Adminium answered it (its columns say what this
 * install can take), whether this person may set the skin (a box office
 * manager), how a change is saved, where the audience site is for Preview,
 * the install's own skin package and the venue's live pages. Staff only.
 */
import type { SkinPaneProps } from "../view/SkinPane.tsx";
import type { Box } from "./box.ts";
import type { PageEntry } from "./pages.ts";

const none = (): Promise<string | null> => Promise.resolve(null);
const noPages = (): Promise<PageEntry[] | null> => Promise.resolve(null);
/** One reader per door, so the pane asks once per box office. */
const packages = new WeakMap<object, () => Promise<string | null>>();
const pageLists = new WeakMap<object, () => Promise<PageEntry[] | null>>();

export function skinPaneVals(box: Box): SkinPaneProps {
  const port = box.app.ports.boxOffice;
  const w = box.world();
  let skinPackage = none;
  if (port?.skinPackage !== undefined) {
    skinPackage = packages.get(port) ?? (() => port.skinPackage!());
    packages.set(port, skinPackage);
  }
  let landingPages = noPages;
  if (port?.landingPages !== undefined) {
    landingPages = pageLists.get(port) ?? (() => port.landingPages!());
    pageLists.set(port, landingPages);
  }
  const previewHere = box.app.demo?.previewHere;
  return {
    settings: w === null ? null : w.settingsRow,
    mayEdit: box.mayStyle(),
    save: (values) => box.saveLook(values),
    customerAt: port?.customerAddress?.() ?? null,
    skinPackage,
    landingPages,
    ...(previewHere === undefined ? {} : { previewHere }),
  };
}
