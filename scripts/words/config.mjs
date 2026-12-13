// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THIS APP'S WORDS: WHERE THEY WERE, AND WHICH PART EACH GOES TO.
 *
 * `convert.mjs` reads this. The other scripts here are the same in every app;
 * an app that copies them writes its own of this file.
 */

export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtime wrote each language's `|` forms in before the folder (its
   * `PLURAL_ORDER`): a word moves with every category given the form that runtime showed (`pipe.mjs`).
   */
  pluralOrder: {
    'en-US': ['one', 'other'],
    'de-DE': ['one', 'other'],
    'fr-FR': ['one', 'other'],
    'da-DK': ['one', 'other'],
    'cs-CZ': ['one', 'few', 'other'],
    'zh-CN': ['other'],
    'zh-TW': ['other'],
    'ar-EG': ['zero', 'one', 'two', 'few', 'many', 'other'],
  },

  /**
   * The screens' words before the folder: each screen writes its sentence in English and the sentence is the key
   * (layout `sentences`), the other seven languages one file each in `src/i18n/strings/wave/`. The sentences, and
   * where each is drawn, are listed by the app's own `sentences()` (the test that held every language to the
   * screens read the same list).
   */
  screens: {
    layout: 'sentences',
    dir: 'src/i18n/strings/wave',
    scan: { module: 'src/i18n/sentences.ts', name: 'sentences' },

    /**
     * The files only one side draws. The audience's pages are the customer side; the box office, the door, the
     * event editor (with its preview) and the Skin pane are the staff side. Every other file (the controller, the
     * formats, the tab's title, the sheets and menus over a page, the account menu) may be drawn by either, so its
     * sentences are `shared`.
     */
    sides: {
      customer: [
        'src/app/buyer.ts',
        'src/app/withdraw.ts',
        'src/app/vals/account.ts',
        'src/app/vals/audience.ts',
        'src/app/vals/event.ts',
        'src/app/vals/legal.ts',
        'src/app/vals/legalPages.ts',
        'src/view/AudienceView.tsx',
        'src/view/ClosedAlone.tsx',
        'src/view/OwnerPage.tsx',
        'src/view/PreviewBand.tsx',
        'src/view/reviews.tsx',
        'src/app/vals/reviews.ts',
        'src/view/skin/',
        'src/view/skins/',
      ],
      staff: [
        'src/app/box.ts',
        'src/app/door.ts',
        'src/app/preview.tsx',
        'src/app/vals/box.ts',
        'src/app/vals/boxMore.ts',
        'src/app/vals/boxOrders.ts',
        'src/app/vals/boxSheets.ts',
        'src/app/vals/door.ts',
        'src/app/vals/editor.ts',
        'src/view/StaffView.tsx',
        'src/view/BoxLayersView.tsx',
        'src/view/DoorView.tsx',
        'src/view/SkinPane.tsx',
        'src/view/ReviewsPane.tsx',
        'src/app/reviewsPaneVals.ts',
      ],
    },

    /**
     * Sentences nobody may change on a server in the languages the app ships: the checkout's newsletter tick and
     * the line under it. Adminium's consent log keeps them, as shipped, with each yes (`src/manifest/people.ts`,
     * `NEWS_TICK`), so no edit may make what a buyer saw differ from what they agreed to. Named by the sentence;
     * the folder's `locked` holds their ids.
     */
    locked: ['Email me about new shows at {venue}', 'Every email has a link to stop them.'],
  },

  /** The manifest's labels before the folder: modules keyed by the English label (layout `english-keyed`). */
  manifest: {
    layout: 'english-keyed',
    modules: [
      { file: 'src/manifest/words.ts', name: 'WORDS' },
      { file: 'src/manifest/words-theme.ts', name: 'THEME_WORDS' },
    ],
    /**
     * "people", the caption of tonight's guest-list tile on the overview, differs from the column label "People" only
     * by case, which Adminium refuses as two keys: the caption is keyed by where it sits.
     */
    places: { people: 'part:tonight-guests' },
  },

  /** No review ledger: the app kept none before the folder, so there is no `translations/status/` to write. */
  status: undefined,

  /** The locked keys are the screens' (above). None read on signed-out screens, or announced. */
  locked: [],
  sensitive: [],
  accessibleNames: [],
};
