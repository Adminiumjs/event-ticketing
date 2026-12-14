/**
 * A new install's first row of settings (the manifest's `seeds`): it asks a buyer who came for a review, and publishes
 * a review at once unless Adminium's filter holds it. Nothing of the owner's is in it: the venue's name, address and
 * e-mail are theirs to type, and the sample's row fills those where it is added (`@fillEmpty`). Adminium writes seeds
 * only into a table an update brings, so an updated venue keeps its own row as it was: asking off, every review
 * checked first, and the Reviews pane's one note offering the change. The demo's venue starts from it too.
 */
export const SETTINGS_SEED: Readonly<Record<string, string | boolean>> = { reviews_on: true, reviews_publish: "hold", reviews_publish_asked: true };
