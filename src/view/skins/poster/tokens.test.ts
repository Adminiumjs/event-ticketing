/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON POSTER'S OWN TOKENS, both
 * themes, over the venue's own (`../tokenSuite.ts`: the family's cases, the
 * kit's pairs, the venue's own and the contract button in the skin's accent).
 */
import { POSTER_LOOK } from "../looks.ts";
import { describeSkinTokens } from "../tokenSuite.ts";

describeSkinTokens({
  id: "poster",
  name: "Poster",
  look: POSTER_LOOK,
  faces: { display: /^"Bricolage Grotesque", "Changa"/, heading: /^"Bricolage Grotesque", "Changa"/, text: /^"DM Sans", "Changa"/ },
  generic: ["system-ui", "sans-serif"],
  faceCount: 5,
  licences: ["OFL-BricolageGrotesque.txt", "OFL-DMSans.txt", "OFL-Changa.txt"],
  arabic: "Changa",
});
