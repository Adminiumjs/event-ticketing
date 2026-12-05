/** The built-in skin the audience site wears, for the slots' drawings, the page's own controls and blocks (`./index.ts` sets it). */
import { createContext, useContext } from "react";

import type { SkinId } from "./looks.ts";

export const WornSkin = createContext<SkinId>("venue");

export const useWorn = (): SkinId => useContext(WornSkin);
