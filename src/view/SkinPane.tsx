/**
 * THE BOX OFFICE'S SKIN PANE: what buyers see of the venue's site, set by a
 * box office manager, every part empty by default so the skin decides.
 *
 *   - The skin (Venue, Poster, Editorial, Afterhours), each thumbnail drawn
 *     in the owner's own colours and corners, and the skin package worn
 *     instead, when one is: chosen in Studio › Skins, by the venue or by the
 *     server's admin for every venue (then only someone who manages Studio
 *     can change it), with a link to Studio's Skins for someone who may open
 *     it.
 *   - The line under the venue's name (the logo is uploaded with the venue's
 *     settings in Adminium, where a picture can be).
 *   - The colours: the accent, a second accent, the page background and the
 *     surface, each a light value and an optional dark one. Hex values only:
 *     one that is not can't be saved. A colour that would make text hard to
 *     read is shown as a nearby one that reads, and the pane says so ("Shown
 *     as … so text stays readable"), worked out by the same hold the audience
 *     site draws with (`../app/brand.ts`).
 *   - The faces for headings and for text, from the chosen skin's own list,
 *     and the corners.
 *   - What's on's sections in order (moved with buttons, from the keyboard
 *     too), each shown or not.
 *   - The announcement: on or off, its line, its link (a page of the venue's,
 *     or an address) and the link's words.
 *   - The footer: the owner's own lines (in place of the © line), and links
 *     to the venue's pages elsewhere.
 *
 * Nothing reaches buyers until "Make it live". EVERY FIELD MARKS THE PANE
 * CHANGED, and a field that can't be saved keeps "Make it live" off with the
 * bar naming it. Preview opens the audience site in a new tab with the unsaved
 * values, marked "Preview: not live", through the skin kit's handshake
 * (`@adminiumjs/skin-kit/preview`: a one-time number in the address's
 * fragment, never a query string on the live site); the demo shows its own
 * audience side instead. Never CSS, HTML or script: every value is a colour, a
 * choice from a list, plain words or a checked link.
 *
 * An install a release behind has none of these columns: the pane shows only
 * the fields its settings row has, and writes only those.
 *
 * The box office is staff: no skin and no owner's theme reaches it. The pane
 * is drawn in the box office's own shell, on the venue's tokens.
 */
import { mix } from "@adminiumjs/skin-kit";
import { createPreviewHost, type PreviewHost, type PreviewValues } from "@adminiumjs/skin-kit/preview";
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, Contrast, ExternalLink, Info, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { holdTheme } from "../app/brand.ts";
import type { PageEntry } from "../app/pages.ts";
import { changedParts, draftOf, hasProblems, ownerOf, previewOf, problemsOf, saveOf, takes, withSkin, type Part, type SkinDraft } from "../app/skinDraft.ts";
import { ANNOUNCEMENT_ROUTES, COLOUR_COLUMNS, COLOURS, hexOf, MAX, NETWORKS, PREVIEW_SHAPE, type Colour, type HomeSection, type Theme } from "../app/theme.ts";
import type { SkinPackage } from "../data/ports.ts";
import { tr } from "../i18n/tr.ts";
import { FACE_CATALOGUE, FACES, LOOKS, SKIN_IDS, type FaceId, type SkinId } from "./skins/looks.ts";

import "./skinPane.css";

/** What the pane is handed by the box office (`../app/skinPaneVals.ts`). */
export interface SkinPaneProps {
  /** The venue's settings row as the box office read it; null while it is read. */
  settings: Readonly<Record<string, unknown>> | null;
  /** Whether this person may set the skin (a box office manager). */
  mayEdit: boolean;
  /** Writes the changed columns; true once they are saved. */
  save: (values: Record<string, string | boolean | null>) => Promise<boolean>;
  /** The audience site beside the box office, where Preview opens; null where it can't be told. */
  customerAt: string | null;
  /** The install's own skin package, by its name, and whether the server's admin chose it for every venue; null for none. */
  skinPackage: () => Promise<SkinPackage | null>;
  /** Whether this person may open Studio's Skins (Adminium's `manifests.manage`); false where it can't be told. */
  mayOpenStudio: () => Promise<boolean>;
  /** The venue's live Landing pages, as the site reads them; null while the install serves none (no Landing pages add-on). */
  landingPages: () => Promise<PageEntry[] | null>;
  /** The demo only: its own audience side shows the unsaved skin, with "Make it live" saving it here. */
  previewHere?: (values: PreviewValues, makeLive: () => Promise<boolean>) => void;
}

const NAME: Record<SkinId, () => string> = { venue: () => tr("Venue"), poster: () => tr("Poster"), editorial: () => tr("Editorial"), afterhours: () => tr("Afterhours") };
const NOTE: Record<SkinId, () => string> = {
  venue: () => tr("Event Ticketing's own: posters from each show's name, in Manrope."),
  poster: () => tr("Bold type, outlined cards and a date sticker, in Bricolage Grotesque."),
  editorial: () => tr("A quiet listings page with rules and numbers, in Fraunces."),
  afterhours: () => tr("Ticket stubs, mono date blocks and lime chips, in Unbounded."),
};
const COLOUR_NAME: Record<Colour, () => string> = { accent: () => tr("Accent"), accent2: () => tr("Second accent"), bg: () => tr("Page background"), surface: () => tr("Surface") };
const COLOUR_HELP: Record<Colour, () => string> = {
  accent: () => tr("Buttons, links and the button that orders"),
  accent2: () => tr("The announcement and small marks, where the skin draws them"),
  bg: () => tr("Behind everything"),
  surface: () => tr("Cards, the header and forms"),
};
/** Each colour's token, and the token of the words drawn on it. */
const COLOUR_TOKEN: Record<Colour, [string, string]> = { accent: ["--accent", "--accent-fg"], accent2: ["--accent-2", "--accent-2-fg"], bg: ["--bg", "--fg"], surface: ["--surface", "--fg"] };
const SECTION_NAME: Record<HomeSection, () => string> = {
  hero: () => tr("Tonight's show"),
  week: () => tr("This week"),
  festival: () => tr("The festival"),
  soon: () => tr("On sale soon"),
  coming: () => tr("Coming up"),
  announced: () => tr("Just announced"),
};
const PART_NAME: Record<Part, () => string> = {
  skin: () => tr("skin"),
  tagline: () => tr("tagline"),
  colours: () => tr("colours"),
  faces: () => tr("faces"),
  shape: () => tr("corners"),
  sections: () => tr("home page"),
  announcement: () => tr("announcement"),
  footer: () => tr("footer"),
};
const SHAPES = ["square", "soft", "round"] as const;
const SHAPE_NAME: Record<(typeof SHAPES)[number], () => string> = { square: () => tr("Square"), soft: () => tr("Slightly rounded"), round: () => tr("Round") };
/** A corner's radius in the thumbnails and the corner marks, per shape. */
const RADIUS: Record<string, number> = { square: 1, soft: 6, round: 12 };
/** Each skin's own corners, as its cards draw them, in the thumbnails' scale. */
const OWN_RADIUS: Record<SkinId, number> = { venue: 9, poster: 7, editorial: 1, afterhours: 4 };
const DEVICE_FACE: Partial<Record<FaceId, () => string>> = { system: () => tr("The device's own"), serif: () => tr("Serif"), rounded: () => tr("Rounded") };
const PAGE_NAME: Record<(typeof ANNOUNCEMENT_ROUTES)[number], () => string> = {
  festival: () => tr("The festival"),
  tickets: () => tr("My tickets"),
  "getting-there": () => tr("Getting there"),
  accessibility: () => tr("Accessibility"),
  policies: () => tr("Policies"),
};

type Held = ReturnType<typeof holdTheme>;

const faceName = (face: FaceId): string => DEVICE_FACE[face]?.() ?? FACES[face].name ?? face;
const ownRadius = (skin: SkinId) => OWN_RADIUS[skin];

/** One skin as a thumbnail, in the owner's colours, faces and corners: drawn as SVG paint, never a style. */
function Thumb({ skin, draft, name, onPick }: { skin: SkinId; draft: SkinDraft; name: string; onPick: () => void }) {
  const held = useMemo(() => holdTheme(ownerOf(withSkin(draft, skin)), LOOKS[skin]), [skin, draft]);
  const tk = held.tokens.light;
  const heading = FACE_CATALOGUE[held.faces.heading ?? LOOKS[skin].faces.heading[0]!]!.stack;
  const radius = draft.shape === "" ? ownRadius(skin) : RADIUS[draft.shape]!;
  const line = mix(tk["--fg"]!, tk["--surface"]!, 16);
  const checked = draft.skin === skin;
  return (
    <label className="wv-sk-thumb" data-checked={checked || undefined}>
      {/* A picture laid out left to right in any language: its words sit where its boxes are. */}
      <svg className="wv-sk-pic" viewBox="0 0 160 96" direction="ltr" aria-hidden="true" focusable="false">
        <rect width="160" height="96" fill={tk["--bg"]} />
        <rect width="160" height="8" fill={tk["--accent-2"]} />
        <text x="8" y="22" fill={tk["--fg"]} fontFamily={heading} fontSize="10">
          {name}
        </text>
        <rect x="124" y="14" width="28" height="11" rx={Math.min(radius, 5.5)} fill={tk["--accent"]} />
        <rect x="8" y="31" width="144" height="27" rx={radius} fill={tk["--surface"]} stroke={line} />
        <text x="15" y="48" fill={tk["--fg"]} fontFamily={heading} fontSize="9">
          {tr("Get tickets")}
        </text>
        <rect x="8.5" y="64.5" width="68" height="24" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="83.5" y="64.5" width="68" height="24" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="16" y="72" width="30" height="8" rx={Math.min(radius, 4)} fill={tk["--accent"]} />
      </svg>
      {/* A press on the radio itself is heard as a click too (a direct press does not always reach React as a change in
          Chromium, while the label's does); picking is the same either way. */}
      <span className="wv-sk-thumb-head">
        <input type="radio" name="wv-sk-pick" className="wv-sk-radio" checked={checked} onChange={onPick} onClick={onPick} />
        <span className="wv-sk-thumb-name">{NAME[skin]()}</span>
      </span>
      <span className="wv-sk-thumb-note">{NOTE[skin]()}</span>
    </label>
  );
}

/** The colour as shown, with the words drawn on it: SVG paint, never a style. */
function Swatch({ fill, words }: { fill: string | null; words: string }) {
  return (
    <svg className="wv-sk-swatch" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" fill={fill ?? "none"} className="wv-sk-swatch-box" />
      {fill === null ? null : (
        <text x="12" y="15.5" textAnchor="middle" fill={words} fontSize="9.5" fontWeight="800">
          Aa
        </text>
      )}
    </svg>
  );
}

const Mono = ({ children }: { children: ReactNode }) => <span className="wv-sk-mono">{children}</span>;

/** A sentence with one value set in it, by the `{name}` blank: the value drawn as a node. */
function withValue(sentence: string, blank: string, value: ReactNode): ReactNode {
  const at = sentence.indexOf(`{${blank}}`);
  if (at === -1) return sentence;
  return (
    <>
      {sentence.slice(0, at)}
      {value}
      {sentence.slice(at + blank.length + 2)}
    </>
  );
}

/** One colour in one theme: its field, its swatch with words on it, and what the site does with it. */
function ColourField({ colour, theme, value, held, skin, onChange }: { colour: Colour; theme: Theme; value: string; held: Held; skin: SkinId; onChange: (v: string) => void }) {
  const id = `wv-sk-c-${colour}-${theme}`;
  const typed = value.trim();
  const hex = hexOf(typed);
  const invalid = typed !== "" && hex === null;
  const [token, on] = COLOUR_TOKEN[colour];
  const tokens = held.tokens[theme] as Record<string, string>;
  // Every look names its own second accent (the venue's is its words' colour, `../app/look.ts`; skin kit 0.3.89 asks it).
  const shown = tokens[token] ?? LOOKS[skin].tokens[theme][token] ?? "#000000";
  const own = (colour === "accent" ? LOOKS[skin].accent[theme] : LOOKS[skin].tokens[theme][token]) ?? shown;
  const msg: { tone: "danger" | "warn" | "plain"; body: ReactNode } | null = invalid
    ? { tone: "danger", body: tr("Not a hex colour, so it can't be saved. Use 6 digits like #f4efe6.") }
    : hex !== null && shown !== hex
      ? { tone: "warn", body: withValue(tr("Shown as {hex} so text stays readable."), "hex", <Mono>{shown}</Mono>) }
      : typed === "" && theme === "dark"
        ? { tone: "plain", body: withValue(tr("Empty: the dark theme uses {hex}."), "hex", <Mono>{shown}</Mono>) }
        : null;
  const Icon = msg?.tone === "danger" ? CircleAlert : msg?.tone === "warn" ? Contrast : Info;
  return (
    <div className="wv-sk-field wv-sk-cfield">
      <label htmlFor={id}>{theme === "light" ? tr("Light theme") : tr("Dark theme (optional)")}</label>
      <span className="wv-sk-cbox" data-invalid={invalid || undefined}>
        <Swatch fill={invalid ? null : shown} words={tokens[on] ?? "#000000"} />
        <input id={id} className="wv-sk-input wv-sk-input-mono" dir="ltr" value={value} maxLength={9} spellCheck={false} autoComplete="off" placeholder={tr("Skin's own: {hex}", { hex: own })} aria-invalid={invalid} aria-describedby={msg === null ? undefined : `${id}-msg`} onChange={(e) => onChange(e.target.value)} />
      </span>
      {msg === null ? null : (
        <span id={`${id}-msg`} className="wv-sk-cmsg" data-tone={msg.tone}>
          <Icon size={13} aria-hidden="true" />
          <span>{msg.body}</span>
        </span>
      )}
    </div>
  );
}

/** A switch: a button that says whether it is on, named by the words beside it. */
function Switch({ on, labelledBy, disabled, onChange }: { on: boolean; labelledBy: string; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" className="wv-sk-switch" aria-checked={on} aria-labelledby={labelledBy} disabled={disabled} onClick={() => onChange(!on)}>
      <span className="wv-sk-switch-knob" aria-hidden="true" />
    </button>
  );
}

/** Up and down for one row of an ordered list, from the keyboard too: the focus follows the row. */
function MoveButtons({ name, first, last, onMove, idBase }: { name: string; first: boolean; last: boolean; onMove: (by: -1 | 1) => void; idBase: string }) {
  return (
    <>
      <button type="button" id={`${idBase}-up`} className="wv-sk-btn wv-sk-icon" disabled={first} aria-label={tr("Move {name} up", { name })} onClick={() => onMove(-1)}>
        <ArrowUp size={14} aria-hidden="true" />
      </button>
      <button type="button" id={`${idBase}-down`} className="wv-sk-btn wv-sk-icon" disabled={last} aria-label={tr("Move {name} down", { name })} onClick={() => onMove(1)}>
        <ArrowDown size={14} aria-hidden="true" />
      </button>
    </>
  );
}

function moved<T>(list: readonly T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** After a move, the focus follows the pressed button to the row's new place (or its other button at an end). */
function useFocusAfterMove(): (id: string, fallback: string) => void {
  const pending = useRef<[string, string] | null>(null);
  useEffect(() => {
    if (pending.current === null) return;
    const [id, fallback] = pending.current;
    pending.current = null;
    const el = document.getElementById(id) as HTMLButtonElement | null;
    (el !== null && !el.disabled ? el : document.getElementById(fallback))?.focus();
  });
  return (id, fallback) => {
    pending.current = [id, fallback];
  };
}

/** The pane, under the box office's own heading on its `skin` screen. */
export function SkinPane(props: SkinPaneProps) {
  return (
    <div className="wv-sk">
      {props.settings === null ? null : !props.mayEdit ? (
        <p className="wv-sk-card wv-sk-hint">{tr("The skin is a box office manager's to set.")}</p>
      ) : (
        <SkinForm {...props} settings={props.settings} />
      )}
    </div>
  );
}

function SkinForm({ settings, save, customerAt, skinPackage, mayOpenStudio, landingPages, previewHere }: SkinPaneProps & { settings: Readonly<Record<string, unknown>> }) {
  const focusAfter = useFocusAfterMove();
  const columns = useMemo(() => takes(settings), [settings]);
  const saved = useMemo(() => draftOf(settings), [settings]);
  const savedKey = JSON.stringify(saved);
  const [state, setState] = useState<{ base: SkinDraft; draft: SkinDraft }>({ base: saved, draft: saved });
  // A fresh read: the draft follows it while nothing is unsaved, and keeps the owner's changes otherwise.
  useEffect(() => {
    setState((prev) => (changedParts(prev.draft, prev.base).length === 0 ? { base: saved, draft: saved } : { base: saved, draft: prev.draft }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);
  const { draft, base } = state;
  const live = useRef({ draft, base });
  live.current = { draft, base };
  const [busy, setBusy] = useState(false);

  // The venue's live pages (undefined while they are read): the announcement may link to one, the Pages card lists them.
  const [pages, setPages] = useState<PageEntry[] | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    void landingPages().then((list) => on && setPages(list));
    return () => {
      on = false;
    };
  }, [landingPages]);

  const [pkg, setPkg] = useState<SkinPackage | null>(null);
  useEffect(() => {
    let on = true;
    void skinPackage().then((worn) => on && setPkg(worn));
    return () => {
      on = false;
    };
  }, [skinPackage]);
  // Whether to link to Studio's Skins, asked only once a package is worn.
  const [studio, setStudio] = useState(false);
  useEffect(() => {
    if (pkg === null) return;
    let on = true;
    void mayOpenStudio().then((may) => on && setStudio(may));
    return () => {
      on = false;
    };
  }, [pkg, mayOpenStudio]);

  const makeLive = async (): Promise<boolean> => {
    const { draft: d, base: b } = live.current;
    if (hasProblems(problemsOf(d))) return false;
    const values = saveOf(d, b, columns);
    if (Object.keys(values).length === 0) return true;
    setBusy(true);
    try {
      const ok = await save(values);
      // Saved: what is live now is the draft, until the venue is read again.
      if (ok) setState((prev) => ({ base: prev.draft, draft: prev.draft }));
      return ok;
    } finally {
      setBusy(false);
    }
  };
  const makeLiveRef = useRef(makeLive);
  makeLiveRef.current = makeLive;

  // ── Preview: a tab of the audience site this pane opened, answered through the kit's handshake ──
  const host = useRef<PreviewHost | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);
  useEffect(() => {
    if (customerAt === null || previewHere !== undefined) return undefined;
    const siteOrigin = new URL(customerAt, window.location.href).origin;
    const made = createPreviewHost(PREVIEW_SHAPE, { shopOrigin: siteOrigin, values: () => previewOf(live.current.draft, columns), makeLive: () => makeLiveRef.current() });
    host.current = made;
    setNonce(made.issue());
    return () => {
      made.stop();
      host.current = null;
    };
  }, [customerAt, columns, previewHere]);
  // An open preview follows the owner's changes.
  useEffect(() => host.current?.push(), [draft]);

  if (!columns.has("skin")) {
    return <p className="wv-sk-card wv-sk-hint">{tr("Update Event Ticketing to choose a skin and its colours here: this install's settings don't have them yet.")}</p>;
  }

  const set = (patch: Partial<SkinDraft>) => setState((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  const changed = changedParts(draft, base);
  const problems = problemsOf(draft);
  const cantSave = hasProblems(problems);
  const held = holdTheme(ownerOf(draft), LOOKS[draft.skin]);
  const venueName = typeof settings["venue_name"] === "string" && settings["venue_name"].trim() !== "" ? settings["venue_name"] : tr("Venue");
  const has = (column: string) => columns.has(column);

  const bad = [
    ...problems.colours.map((p) => tr("{name}, {theme}", { name: COLOUR_NAME[p.colour](), theme: p.theme === "light" ? tr("light theme") : tr("dark theme") })),
    ...(problems.annAddress ? [tr("Address")] : []),
    ...(problems.annLabel ? [tr("Link words")] : []),
    ...(problems.links.length > 0 ? [tr("Social links")] : []),
  ];
  const barLine = cantSave
    ? tr("Can't be made live until these are fixed: {what}.", { what: bad.join(", ") })
    : changed.length > 0
      ? tr("Not live yet: {what}. Buyers still see the live site.", { what: changed.map((part) => PART_NAME[part]()).join(", ") })
      : tr("Everything here is live.");
  const BarIcon = cantSave ? CircleAlert : changed.length > 0 ? Pencil : CircleCheck;
  // The announcement's link to one of the venue's pages: each live page, and a page it links to now that isn't live
  // (its link is left out on the site until the page is live again).
  const livePages = pages ?? [];
  const pageOptions = [
    ...livePages.map((p) => ({ value: `page:${p.address}`, label: p.title })),
    ...(draft.annLinkKind.startsWith("page:") && !livePages.some((p) => `page:${p.address}` === draft.annLinkKind) ? [{ value: draft.annLinkKind, label: tr("{address} (not live: the link is left out)", { address: `/pages/${draft.annLinkKind.slice(5)}` }) }] : []),
  ];
  const faceOptions = (use: "heading" | "text") => LOOKS[draft.skin].faces[use];
  const sampleStack = (use: "heading" | "text") => FACE_CATALOGUE[(use === "heading" ? held.faces.heading : held.faces.text) ?? faceOptions(use)[0]!]!.stack;

  return (
    <div className="wv-sk-stack">
      <p className="wv-sk-hint">{tr("What buyers see on your site: its skin, the line under your name, the skin's colours, faces and corners, What's on's sections, the announcement and the footer. Nothing changes for them until you make it live.")}</p>

      <div className="wv-sk-bar" data-tone={cantSave ? "danger" : changed.length > 0 ? "accent" : "pos"}>
        <p className="wv-sk-bar-line" id="wv-sk-bar-line" role="status">
          <BarIcon size={16} aria-hidden="true" />
          <span>{barLine}</span>
        </p>
        {previewHere !== undefined ? (
          <button type="button" className="wv-sk-btn" onClick={() => previewHere(previewOf(draft, columns), () => makeLiveRef.current())}>
            <ExternalLink size={14} aria-hidden="true" />
            {tr("Preview")}
          </button>
        ) : customerAt !== null && nonce !== null ? (
          // A link, not `noopener`: the tab asks this window, its opener, for the values; the number is spent once.
          <a
            className="wv-sk-btn"
            href={`${customerAt}#look-preview=${nonce}`}
            target="_blank"
            rel="opener"
            onClick={() => {
              // A fresh number for the next tab, once this one is on its way.
              setTimeout(() => setNonce(host.current?.issue() ?? null), 0);
            }}
          >
            <ExternalLink size={14} aria-hidden="true" />
            {tr("Preview")}
          </a>
        ) : null}
        <button type="button" className="wv-sk-btn" data-primary="" disabled={busy || changed.length === 0 || cantSave} aria-describedby="wv-sk-bar-line" onClick={() => void makeLive()}>
          {tr("Make it live")}
        </button>
      </div>

      {/* ── the skin ── */}
      <div className="wv-sk-card" role="group" aria-labelledby="wv-sk-pick-h">
        <div>
          <h2 id="wv-sk-pick-h">{tr("Skin")}</h2>
          <p className="wv-sk-hint">{tr("How the whole site is laid out and dressed. Each thumbnail uses your colours, faces and corners below.")}</p>
        </div>
        <div role="radiogroup" aria-labelledby="wv-sk-pick-h" className="wv-sk-thumbs">
          {SKIN_IDS.map((skin) => (
            <Thumb key={skin} skin={skin} draft={draft} name={venueName} onPick={() => setState((prev) => ({ ...prev, draft: withSkin(prev.draft, skin) }))} />
          ))}
        </div>
        {pkg === null ? null : (
          <p className="wv-sk-note wv-sk-pkg" data-set={pkg.server ? "server" : undefined}>
            <Package size={16} aria-hidden="true" />
            <span>
              {pkg.server
                ? tr("{name} was chosen by the server's admin for every venue, over {skin}. Its layout, accent and faces are the package's; your other colours and corners still apply. Only someone who manages Studio can change it.", { skin: NAME[draft.skin](), name: pkg.name })
                : tr("Your own skin package is worn instead of {skin}: {name}. Its layout, accent and faces are the package's; your other colours and corners still apply. It is chosen in Studio › Skins.", { skin: NAME[draft.skin](), name: pkg.name })}
              {studio ? (
                <>
                  {" "}
                  <a className="wv-sk-studio" href="/studio/add-ons#skins" target="_blank" rel="noopener">
                    {tr("Open Studio › Skins")}
                    <ExternalLink size={12} aria-hidden="true" />
                    <span className="wv-sr"> {tr("(opens in a new tab)")}</span>
                  </a>
                </>
              ) : null}
            </span>
          </p>
        )}
      </div>

      {/* ── the line under the name ── */}
      {has("tagline") ? (
        <div className="wv-sk-card" role="group" aria-labelledby="wv-sk-line-h">
          <div>
            <h2 id="wv-sk-line-h">{tr("Name and line")}</h2>
            <p className="wv-sk-hint">{tr("The line under your venue's name, in the header and the footer. Your logo is uploaded on the venue's settings in Adminium, where a picture can be.")}</p>
          </div>
          <div className="wv-sk-field">
            <label htmlFor="wv-sk-tagline">{tr("Tagline")}</label>
            <input id="wv-sk-tagline" className="wv-sk-input" dir="auto" maxLength={MAX.tagline} value={draft.tagline} onChange={(e) => set({ tagline: e.target.value })} />
          </div>
        </div>
      ) : null}

      {/* ── the colours ── */}
      {COLOURS.some((c) => has(COLOUR_COLUMNS[c].light)) ? (
        <div className="wv-sk-card" role="group" aria-labelledby="wv-sk-col-h">
          <div>
            <h2 id="wv-sk-col-h">{tr("Colours")}</h2>
            <p className="wv-sk-hint">{tr("Hex values only. A dark-theme value is optional: without one the skin's own dark colour is used. If a colour would make text hard to read, the site shows a nearby colour that keeps it readable.")}</p>
          </div>
          {COLOURS.filter((c) => has(COLOUR_COLUMNS[c].light)).map((colour) => (
            <div key={colour} className="wv-sk-crow" role="group" aria-labelledby={`wv-sk-c-${colour}`}>
              <div>
                <div className="wv-sk-cname" id={`wv-sk-c-${colour}`}>
                  {COLOUR_NAME[colour]()}
                </div>
                <div className="wv-sk-hint">{COLOUR_HELP[colour]()}</div>
              </div>
              {(["light", "dark"] as const)
                .filter((theme) => has(COLOUR_COLUMNS[colour][theme]))
                .map((theme) => (
                  <ColourField key={theme} colour={colour} theme={theme} value={draft.colours[colour][theme]} held={held} skin={draft.skin} onChange={(v) => set({ colours: { ...draft.colours, [colour]: { ...draft.colours[colour], [theme]: v } } })} />
                ))}
            </div>
          ))}
        </div>
      ) : null}

      {/* ── the faces and the corners ── */}
      {has("heading_face") || has("shape") ? (
        <div className="wv-sk-card" role="group" aria-labelledby="wv-sk-type-h">
          <h2 id="wv-sk-type-h">{tr("Faces and corners")}</h2>
          {has("heading_face") && has("text_face") ? (
            <div className="wv-sk-grid">
              {(["heading", "text"] as const).map((use) => (
                <div key={use} className="wv-sk-field">
                  <label htmlFor={`wv-sk-face-${use}`}>{use === "heading" ? tr("Headings") : tr("Text")}</label>
                  <select id={`wv-sk-face-${use}`} className="wv-sk-input" value={use === "heading" ? draft.headingFace : draft.textFace} onChange={(e) => set(use === "heading" ? { headingFace: e.target.value } : { textFace: e.target.value })}>
                    <option value="">{tr("The skin's own ({face})", { face: faceName(faceOptions(use)[0]!) })}</option>
                    {faceOptions(use)
                      .slice(1)
                      .map((face) => (
                        <option key={face} value={face}>
                          {faceName(face)}
                        </option>
                      ))}
                  </select>
                  <span className="wv-sk-sample" data-heading={use === "heading" || undefined} style={{ fontFamily: sampleStack(use) }}>
                    {use === "heading" ? tr("Live tonight, doors at seven") : tr("Doors open an hour before the show, and the bar stays open late.")}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {has("shape") ? (
            <fieldset className="wv-sk-fieldset">
              <legend>{tr("Corners")}</legend>
              <div className="wv-sk-corners">
                {(["", ...SHAPES] as const).map((shape) => (
                  <label key={shape || "own"} className="wv-sk-corner" data-checked={draft.shape === shape || undefined}>
                    <input type="radio" name="wv-sk-shape" className="wv-sk-radio" checked={draft.shape === shape} onChange={() => set({ shape })} onClick={() => set({ shape })} />
                    <svg className="wv-sk-corner-mark" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
                      <rect x="1" y="1" width="26" height="18" rx={Math.min(9, (shape === "" ? ownRadius(draft.skin) : RADIUS[shape]!) * 0.8)} />
                    </svg>
                    {shape === "" ? tr("The skin's own") : SHAPE_NAME[shape]()}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
        </div>
      ) : null}

      {/* ── the home page's sections ── */}
      {has("home_sections") ? (
        <div className="wv-sk-card" role="group" aria-labelledby="wv-sk-sec-h">
          <div>
            <h2 id="wv-sk-sec-h">{tr("What's on sections")}</h2>
            <p className="wv-sk-hint">{tr("Top to bottom, as buyers see them. The kinds of night and the room and view switches stay right above the lists.")}</p>
          </div>
          <ol className="wv-sk-list" aria-labelledby="wv-sk-sec-h">
            {draft.sections.map((row, i) => {
              const name = SECTION_NAME[row.section]();
              const idBase = `wv-sk-sec-${row.section}`;
              return (
                <li key={row.section} className="wv-sk-item">
                  <span className="wv-sk-n" aria-hidden="true">
                    {String(i + 1)}
                  </span>
                  <span id={`${idBase}-name`} className="wv-sk-item-name" data-off={!row.shown || undefined}>
                    {name}
                  </span>
                  <MoveButtons
                    name={name}
                    idBase={idBase}
                    first={i === 0}
                    last={i === draft.sections.length - 1}
                    onMove={(by) => {
                      set({ sections: moved(draft.sections, i, by) });
                      focusAfter(`${idBase}-${by < 0 ? "up" : "down"}`, `${idBase}-${by < 0 ? "down" : "up"}`);
                    }}
                  />
                  <Switch on={row.shown} labelledBy={`${idBase}-name`} onChange={(shown) => set({ sections: draft.sections.map((s, j) => (j === i ? { ...s, shown } : s)) })} />
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      {/* ── the announcement ── */}
      {has("announcement_text") ? (
        <div className="wv-sk-card" role="group" aria-labelledby="wv-sk-ann-h">
          <div className="wv-sk-switch-row">
            <span>
              <strong id="wv-sk-ann-h">{tr("Announcement")}</strong>
              <small className="wv-sk-hint">{tr("One line above the header on every page.")}</small>
            </span>
            {has("announcement_on") ? <Switch on={draft.annOn} labelledBy="wv-sk-ann-h" onChange={(annOn) => set({ annOn })} /> : null}
          </div>
          <div className="wv-sk-field">
            <label htmlFor="wv-sk-ann-text">{tr("Text")}</label>
            <input id="wv-sk-ann-text" className="wv-sk-input" dir="auto" maxLength={MAX.announcementText} value={draft.annText} disabled={!draft.annOn} onChange={(e) => set({ annText: e.target.value })} />
          </div>
          {has("announcement_link") ? (
            <div className="wv-sk-grid">
              <div className="wv-sk-field">
                <label htmlFor="wv-sk-ann-link">{tr("Link")}</label>
                <select id="wv-sk-ann-link" className="wv-sk-input" value={draft.annLinkKind} disabled={!draft.annOn} onChange={(e) => set({ annLinkKind: e.target.value })}>
                  <option value="">{tr("No link")}</option>
                  {ANNOUNCEMENT_ROUTES.map((route) => (
                    <option key={route} value={route}>
                      {PAGE_NAME[route]()}
                    </option>
                  ))}
                  {pageOptions.length > 0 ? (
                    <optgroup label={tr("Your pages")}>
                      {pageOptions.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  <option value="address">{tr("A web or e-mail address")}</option>
                </select>
              </div>
              {draft.annLinkKind === "address" ? (
                <div className="wv-sk-field">
                  <label htmlFor="wv-sk-ann-address">{tr("Address")}</label>
                  <input id="wv-sk-ann-address" className="wv-sk-input wv-sk-input-mono" dir="ltr" maxLength={MAX.announcementLink} placeholder="https://" value={draft.annAddress} disabled={!draft.annOn} aria-invalid={problems.annAddress} aria-describedby="wv-sk-ann-address-help" onChange={(e) => set({ annAddress: e.target.value })} />
                  <span id="wv-sk-ann-address-help" className={problems.annAddress ? "wv-sk-err" : "wv-sk-hint"}>
                    {problems.annAddress ? tr("This address can't be used. Use a full https: or mailto: address.") : tr("A full https: or mailto: address.")}
                  </span>
                </div>
              ) : null}
              {draft.annLinkKind !== "" && has("announcement_link_label") ? (
                <div className="wv-sk-field">
                  <label htmlFor="wv-sk-ann-label">{tr("Link words")}</label>
                  <input id="wv-sk-ann-label" className="wv-sk-input" dir="auto" maxLength={MAX.announcementLabel} value={draft.annLabel} disabled={!draft.annOn} aria-invalid={problems.annLabel} aria-describedby={problems.annLabel ? "wv-sk-ann-label-err" : undefined} onChange={(e) => set({ annLabel: e.target.value })} />
                  {problems.annLabel ? (
                    <span id="wv-sk-ann-label-err" className="wv-sk-err">
                      {tr("Give the link its words.")}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ── the footer ── */}
      {has("footer_contact") || has("footer_links") ? (
        <div className="wv-sk-card" role="group" aria-labelledby="wv-sk-foot-h">
          <div>
            <h2 id="wv-sk-foot-h">{tr("Footer")}</h2>
            <p className="wv-sk-hint">{tr("Your own lines, shown in place of the © line, and your pages elsewhere. The legal pages are always in the legal band under the footer.")}</p>
          </div>
          <div className="wv-sk-grid">
            {has("footer_contact") ? (
              <div className="wv-sk-tight" role="group" aria-labelledby="wv-sk-contact-h">
                <span className="wv-sk-label" id="wv-sk-contact-h">
                  {tr("Contact lines")}
                </span>
                {draft.contact.map((line, i) => (
                  <div key={i} className="wv-sk-rowfield">
                    <input className="wv-sk-input" dir="auto" maxLength={MAX.contactLine} value={line} aria-label={tr("Contact line {n}", { n: String(i + 1) })} onChange={(e) => set({ contact: draft.contact.map((l, j) => (j === i ? e.target.value : l)) })} />
                    <button type="button" className="wv-sk-btn wv-sk-icon" aria-label={tr("Remove contact line {n}", { n: String(i + 1) })} onClick={() => set({ contact: draft.contact.filter((_, j) => j !== i) })}>
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {draft.contact.length < MAX.contactLines ? (
                  <button type="button" className="wv-sk-btn wv-sk-add" onClick={() => set({ contact: [...draft.contact, ""] })}>
                    <Plus size={14} aria-hidden="true" />
                    {tr("Add a line")}
                  </button>
                ) : null}
              </div>
            ) : null}
            {has("footer_links") ? (
              <div className="wv-sk-tight" role="group" aria-labelledby="wv-sk-links-h">
                <span className="wv-sk-label" id="wv-sk-links-h">
                  {tr("Social links")}
                </span>
                {draft.links.map((link, i) => {
                  const wrong = problems.links.includes(i);
                  return (
                    <div key={i} className="wv-sk-tight">
                      <div className="wv-sk-rowfield">
                        <select className="wv-sk-input wv-sk-network" value={link.network} aria-label={tr("Network of link {n}", { n: String(i + 1) })} onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, network: e.target.value } : l)) })}>
                          {[...NETWORKS, ...((NETWORKS as readonly string[]).includes(link.network) ? [] : [link.network])].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                        <input
                          className="wv-sk-input wv-sk-input-mono"
                          dir="ltr"
                          value={link.url}
                          maxLength={MAX.link}
                          placeholder="https://"
                          aria-label={tr("Address of link {n}", { n: String(i + 1) })}
                          aria-invalid={wrong}
                          aria-describedby={wrong ? `wv-sk-link-${String(i)}-bad` : undefined}
                          onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, url: e.target.value } : l)) })}
                        />
                        <button type="button" className="wv-sk-btn wv-sk-icon" aria-label={tr("Remove link {n}", { n: String(i + 1) })} onClick={() => set({ links: draft.links.filter((_, j) => j !== i) })}>
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {wrong ? (
                        <span id={`wv-sk-link-${String(i)}-bad`} className="wv-sk-err">
                          {tr("Use a full https: address.")}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
                {draft.links.length < MAX.links ? (
                  <button type="button" className="wv-sk-btn wv-sk-add" onClick={() => set({ links: [...draft.links, { network: NETWORKS[0], url: "" }] })}>
                    <Plus size={14} aria-hidden="true" />
                    {tr("Add a link")}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ── the venue's pages ── */}
      <div className="wv-sk-card" role="group" aria-labelledby="wv-sk-pages-h">
        <div>
          <h2 id="wv-sk-pages-h">{tr("Pages")}</h2>
          <p className="wv-sk-hint">{tr("Your own pages, made with Landing pages in Adminium (Library › Landing pages), show at /pages/ and their address, inside your site's header and footer and in its skin. A draft or a page switched off is never shown.")}</p>
        </div>
        {pages === undefined ? null : pages === null ? (
          <p className="wv-sk-note">
            <Info size={16} aria-hidden="true" />
            <span>{tr("The Landing pages add-on isn't attached to Event Ticketing. Attach it in Studio › Add-ons to make pages.")}</span>
          </p>
        ) : pages.length === 0 ? (
          <p className="wv-sk-hint">{tr("No page is live yet.")}</p>
        ) : (
          <>
            <ul className="wv-sk-pages">
              {pages.map((p) => (
                <li key={p.address}>
                  {customerAt === null ? (
                    <strong>{p.title}</strong>
                  ) : (
                    <a href={`${customerAt}pages/${p.address}`} target="_blank" rel="noopener noreferrer">
                      {p.title}
                      <span className="wv-sr"> {tr("(opens in a new tab)")}</span>
                    </a>
                  )}
                  <code dir="ltr">/pages/{p.address}</code>
                </li>
              ))}
            </ul>
            <p className="wv-sk-hint">{tr("Your site's nav names each live page after What's on, the festival and My tickets; on a phone they are listed at the foot of the page. The announcement above can link to one.")}</p>
          </>
        )}
      </div>
    </div>
  );
}
