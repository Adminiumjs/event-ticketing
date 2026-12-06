/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON EDITORIAL'S OWN TOKENS, both
 * themes, over the venue's own (`../tokenSuite.ts`: the family's cases, the
 * kit's pairs, the venue's own and the contract button in the skin's accent).
 */
import { EDITORIAL_LOOK } from "../looks.ts";
import { describeSkinTokens } from "../tokenSuite.ts";

describeSkinTokens({
  id: "editorial",
  name: "Editorial",
  look: EDITORIAL_LOOK,
  faces: { display: /^"Fraunces", "Markazi Text"/, heading: /^"Fraunces", "Markazi Text"/, text: /^"Libre Franklin", "Markazi Text"/ },
  generic: ["Georgia", "serif", "sans-serif", "system-ui"],
  faceCount: 7,
  licences: ["OFL-Fraunces.txt", "OFL-LibreFranklin.txt", "OFL-MarkaziText.txt"],
  arabic: "Markazi Text",
});
