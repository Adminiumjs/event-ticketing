/**
 * The skin start-up's tests' shared parts (tests only; nothing that ships imports it): a small skin for the
 * contract, the site's address on the venue's server, and what happy-dom lacks of a browser that wears a skin.
 */

/** A small skin for this contract: Fernlight's colours, a header with the page's three hosts, a hero, this week and a show's card, no CSS. */
export function smallSkin(change: (skin: Record<string, unknown>) => void = () => undefined): Record<string, unknown> {
  const skin: Record<string, unknown> = {
    kit: "1.1",
    of: { app: "events", contract: "1.0" },
    name: "Small",
    tokens: {
      light: { "--bg": "#f2ecdf", "--surface": "#fbf8f1", "--surface-2": "#f6f1e6", "--surface-3": "#e9e0cd", "--border": "#ddd3c0", "--border-strong": "#c8baa1", "--border-control": "#7a705c", "--fg": "#16211b", "--fg-muted": "#424d45", "--fg-subtle": "#56605a", "--accent": "#1f4b36", "--accent-fg": "#fbf8f1", "--accent-2": "#d8c299", "--accent-2-fg": "#1a2a20", "--pos": "#1c6a43", "--warn": "#8a5400", "--danger": "#b0281e", "--info": "#235a8c", "--shadow-color": "rgba(22, 33, 27, .10)" },
      dark: { "--bg": "#0e1611", "--surface": "#152019", "--surface-2": "#1a261e", "--surface-3": "#223028", "--border": "#2a382f", "--border-strong": "#3a4a40", "--border-control": "#7f8e83", "--fg": "#efe9dc", "--fg-muted": "#c4c1b2", "--fg-subtle": "#aaa999", "--accent": "#d2bc8e", "--accent-fg": "#13201a", "--accent-2": "#2f5c45", "--accent-2-fg": "#f2ecdf", "--pos": "#6cc497", "--warn": "#e3ad5a", "--danger": "#ff8b80", "--info": "#8cb9ee", "--shadow-color": "rgba(0, 0, 0, .45)" },
    },
    slots: {
      header: { t: "stack", tag: "header", cls: "top", c: [{ t: "link", to: "home", cls: "name", text: "{brand.name}" }, { t: "host", name: "nav" }, { t: "host", name: "theme" }, { t: "host", name: "account" }] },
      "home.hero": { t: "stack", tag: "section", cls: "hero", c: [{ t: "heading", level: 1, text: "{title}" }, { t: "text", text: "{date.line}" }, { t: "link", to: "{cta.to}", cls: "go", text: "{cta.label}" }] },
      "home.week": { t: "stack", tag: "section", cls: "week", c: [{ t: "heading", level: 2, text: "{t.title}" }, { t: "stack", tag: "ul", each: "items", item: { t: "stack", tag: "li", c: [{ t: "link", to: "{item.to}", text: "{item.name}" }] } }] },
      "show.card": { t: "stack", tag: "article", cls: "show", c: [{ t: "heading", level: 3, text: "{item.name}" }, { t: "text", cls: "when", text: "{item.date.short}" }, { t: "text", when: "item.status.state=soon", cls: "soon", text: "{item.countdown}" }, { t: "host", name: "remind" }] },
    },
  };
  change(skin);
  return skin;
}

/** The small skin's folder on the venue's server, as the config hands it. */
export const SMALL_BASE = "/apps/events/customer/_skin/local-small-skin.1.0.0-3f2a9c1b/";
/** The config's `skin` entry for the small skin, with these other files. */
export const smallEntry = (files: Record<string, string> = {}) => ({ key: "local-small-skin", version: "1.0.0", contract: "1.0", kit: "1.1", base: SMALL_BASE, files, data: { path: "skin.json", integrity: "sha256-AAAA" } });

const ORIGIN = "http://venue.test";
/** The site at an address on the venue's server (a skin's folder must be on the page's own origin). */
export const at = (path: string): void => (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(`${ORIGIN}${path}`);

/*
 * happy-dom reads no `@layer` rule, and its `@media` rule takes no rule of its own: the kit's sheets use both (its
 * guard and the skin's rules each in a layer, the dark theme under a media query). Here each such block is stood in
 * for by an empty rule whose own rules go to the end of the sheet: these tests hold the start-up, and a real browser's
 * parser draws a whole package in the contract's Chromium run.
 */
type Block = CSSRule & { cssRules: CSSRule[]; insertRule(rule: string, index?: number): number };
type Insert = CSSStyleSheet["insertRule"] & { standIn?: true };

export function standInForLayers(): void {
  const insertRule = CSSStyleSheet.prototype.insertRule as Insert;
  if (insertRule.standIn === true) return;
  const standIn: Insert = function (this: CSSStyleSheet, rule: string, index?: number): number {
    const where = index ?? this.cssRules.length;
    if (!/^@(layer|media)\b/.test(rule.trimStart())) return insertRule.call(this, rule, where);
    const placed = insertRule.call(this, ".kit-stand-in {}", where);
    const block = this.cssRules[placed] as Block;
    const own: CSSRule[] = [];
    Object.defineProperty(block, "cssRules", { value: own });
    block.insertRule = (inner: string) => {
      own.push(this.cssRules[this.insertRule(inner, this.cssRules.length)]!);
      return own.length - 1;
    };
    return placed;
  };
  standIn.standIn = true;
  CSSStyleSheet.prototype.insertRule = standIn;
}

/** What the kit asks of a browser before it wears a skin, which happy-dom lacks by name only. */
export function likeABrowser(): void {
  standInForLayers();
  Object.assign(globalThis, { CSSLayerBlockRule: class {} });
  if (typeof Element.prototype.checkVisibility !== "function") Element.prototype.checkVisibility = () => true;
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") Object.assign(globalThis, { CSS: { supports: () => true } });
}

/**
 * A layout as the kit measures one, which happy-dom draws none of: every element with something in it is a box of
 * 200 by 40 at the page's top left, an element with nothing in it (a host the page drew as nothing) none. So a
 * slot whose required host is drawn empty, not said to be off, falls back as it would in a browser. Gives back what
 * puts happy-dom's own measure back.
 */
export function boxesForContent(): () => void {
  const own = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
    const drawn = this.childNodes.length > 0;
    const [w, h] = drawn ? [200, 40] : [0, 0];
    return { x: 0, y: 0, left: 0, top: 0, width: w, height: h, right: w, bottom: h, toJSON: () => ({}) } as DOMRect;
  };
  return () => {
    Element.prototype.getBoundingClientRect = own;
  };
}
