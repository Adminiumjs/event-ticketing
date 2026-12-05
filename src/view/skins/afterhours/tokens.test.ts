/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON AFTERHOURS' OWN TOKENS, both
 * themes, over the venue's own (`../tokenSuite.ts`: the family's cases, the
 * kit's pairs, the venue's own and the contract button in the skin's accent).
 */
import { AFTERHOURS_LOOK } from "../looks.ts";
import { describeSkinTokens } from "../tokenSuite.ts";

describeSkinTokens({
  id: "afterhours",
  name: "Afterhours",
  look: AFTERHOURS_LOOK,
  faces: { display: /^"Unbounded", "Alexandria"/, heading: /^"Unbounded", "Alexandria"/, text: /^"Inter Tight", "Alexandria"/ },
  generic: ["system-ui", "sans-serif"],
  faceCount: 5,
  licences: ["OFL-Unbounded.txt", "OFL-InterTight.txt", "OFL-Alexandria.txt"],
  arabic: "Alexandria",
});
