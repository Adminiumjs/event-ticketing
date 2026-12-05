/**
 * THE AUDIENCE SIDE READS ITS SHAPE, TYPE AND COLOUR FROM TOKENS.
 *
 * The audience side is on the shared token set (`tokens.css`), so a skin, a
 * built-in look and later the owner's theme move it by setting tokens: every
 * radius, type size, weight, face and colour in the venue's sheet and in the
 * audience screens' inline styles (the `st("…")` and `fx(…)` strings, a
 * style object, the values bags the screens read their changing parts from)
 * reads one. A literal typed in is a part of the look no token reaches, and
 * the next skin would draw beside it. This fails on one.
 *
 * Allowed without a token: `0`, `50%`, `inherit`, `transparent` and
 * `currentColor`; a size or a corner written as a step and an offset
 * (`calc(var(--text-xs) + 0.5px)`, `calc(var(--radius-control) - 3px)`): the
 * venue draws half-pixel sizes and many corners near each step, and keeps
 * every one as it was while following the step a look sets; a size that
 * grows with its box (`min(9cqw, var(--text-4xl))`); the venue's own title
 * size on a phone (`--wv-title-narrow`) and the demo's phone frame
 * (`--wv-frame-radius`); a built-in skin's own size for its largest words
 * (`--sk-*`, named and given its value in that skin's `tokens.css`). The
 * built-in skins' sheets and drawings are scanned with the venue's. `tokens.css` is where the values live, so it is not
 * scanned; nor are the box office and the door (staff: no look reaches
 * them), though the sheets and the shared styles they borrow are. A colour
 * a drawing is made in script (`look.ts`), a show's poster art (`art.ts`) and
 * a buyer's avatar tint are the venue's data, not literals, and come through
 * a value, never a string here.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
/** The built-in skins (`src/view/skins/`): each one's sheet, and the base they share; their `tokens.css` holds the values. */
const SKINS_DIR = join(ROOT, "src/view/skins");
const SKIN_IDS = readdirSync(SKINS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const SHEETS = [
  "src/app/wave.css",
  ...readdirSync(join(ROOT, "src/view")).filter((f) => f.endsWith(".css")).map((f) => `src/view/${f}`),
  "src/view/skins/base.css",
  ...SKIN_IDS.map((id) => `src/view/skins/${id}/${id}.css`),
];
/** A skin's own sizes for its largest words (a hero's headline, a date block), each named and given its value in its `tokens.css`. */
const SKIN_SIZES = new Set(SKIN_IDS.flatMap((id) => [...readFileSync(join(SKINS_DIR, id, "tokens.css"), "utf8").matchAll(/(--sk-[\w-]+)\s*:\s*\d+px;/g)].map((m) => m[1]!)));
const SKIN_DIR = join(ROOT, "src/view/skin");
const SCREENS = [
  "src/view/AudienceView.tsx",
  "src/view/OverlaysView.tsx",
  "src/view/LegalLines.tsx",
  // The venue's legal parts: the band, the pages, "Cancel a contract", what stands before a contract button.
  "src/view/legal.tsx",
  "src/app/WaveRoot.tsx",
  ...readdirSync(join(ROOT, "src/view")).filter((f) => /^(ContractButton)\.tsx$/.test(f)).map((f) => `src/view/${f}`),
  ...(exists(SKIN_DIR) ? readdirSync(SKIN_DIR).filter((f) => f.endsWith(".tsx")).map((f) => `src/view/skin/${f}`) : []),
  ...readdirSync(SKINS_DIR).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx")).map((f) => `src/view/skins/${f}`),
];
const VALUES = ["src/app/vals/audience.ts", "src/app/vals/event.ts", "src/app/vals/account.ts", "src/app/vals/legal.ts", "src/app/vals/legalPages.ts", "src/app/vals/sheets.ts", "src/app/vals/base.ts"];

function exists(dir: string): boolean {
  try {
    readdirSync(dir);
    return true;
  } catch {
    return false;
  }
}

interface Allowed {
  file: string;
  prop: string;
  value: string;
  why: string;
}

/** Every literal the audience side may keep, each with why. Never widen one to let a new value through. */
const ALLOWED: Allowed[] = [];

const STEP = {
  radius: "--radius-(?:card|control|chip|pill)",
  size: "--text-(?:2xs|xs|sm|md|base|lg|xl|2xl|3xl|4xl)",
};
const exact = (step: string) => new RegExp(`^var\\(${step}\\)$`);
/** A step and an offset of at most `max` px, in halves. */
const offset = (step: string, max: number) => (v: string) => {
  const m = new RegExp(`^calc\\(var\\(${step}\\) [+-] (\\d+(?:\\.5)?)px\\)$`).exec(v);
  return m !== null && Number(m[1]) <= max;
};
const TOKEN = {
  radius: (v: string) => exact(STEP.radius).test(v) || offset(STEP.radius, 10)(v) || v === "var(--wv-frame-radius)",
  size: (v: string) => sizeToken(v) || grows(v),
  weight: (v: string) => /^var\(--weight-(normal|medium|semibold|bold|heavy)\)$/.test(v),
  face: (v: string) => /^var\(--(font-display|font-heading|font-text|font-mono|app-font-text|app-font-mono)\)$/.test(v),
};
const FREE = new Set(["0", "50%", "inherit"]);

function sizeToken(v: string): boolean {
  const own = /^var\((--sk-[\w-]+)\)$/.exec(v);
  return exact(STEP.size).test(v) || offset(STEP.size, 6)(v) || v === "var(--wv-title-narrow)" || (own !== null && SKIN_SIZES.has(own[1]!));
}

/** A size that grows with its box, held by a token: `min(9cqw, var(--text-4xl))`, `max(var(--text-xs), 3.4cqw)`. */
function grows(v: string): boolean {
  const m = /^(?:min|max)\((.+), (.+)\)$/.exec(v);
  if (m === null) return false;
  const [a, b] = [m[1]!, m[2]!];
  const box = (x: string) => /^\d+(?:\.\d+)?cqw$/.test(x);
  return (box(a) && sizeToken(b)) || (box(b) && sizeToken(a));
}

/** A colour written out: a hex, a colour function, or a colour's name. */
const NAMED =
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(" ");
const COLOUR = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\(|(^|[\\s,(])(${NAMED.join("|")})(?=$|[\\s,);])`, "i");

interface Declaration {
  file: string;
  selector: string;
  prop: string;
  value: string;
}

/** Declarations split on `;` outside parentheses and quotes, as `st()` reads them. */
function split(css: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i]!;
    if (quote !== null) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth += 1;
    else if (c === ")") depth -= 1;
    else if (c === ";" && depth === 0) {
      out.push(css.slice(start, i));
      start = i + 1;
    }
  }
  out.push(css.slice(start));
  return out;
}

/** Every declaration in a sheet, comments out, `@font-face` skipped. */
function declarations(file: string): Declaration[] {
  const css = readFileSync(join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Declaration[] = [];
  for (const block of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = block[1]!.trim().split("\n").at(-1)!.trim();
    if (selector.startsWith("@font-face")) continue;
    for (const d of block[2]!.matchAll(/([\w-]+)\s*:\s*([^;]+?)\s*(?:!important)?\s*(?:;|$)/g)) out.push({ file, selector, prop: d[1]!, value: d[2]!.replace(/\s+/g, " ").trim() });
  }
  return out;
}

/** A string literal that starts at `at` (a `"`, `'` or `` ` ``): its text, each `${…}` as `${}`, and where it ends. */
function literalAt(src: string, at: number): { text: string; end: number } | null {
  const q = src[at];
  if (q !== '"' && q !== "'" && q !== "`") return null;
  let text = "";
  let i = at + 1;
  while (i < src.length) {
    const c = src[i]!;
    if (c === "\\") {
      text += src[i + 1] ?? "";
      i += 2;
      continue;
    }
    if (c === q) return { text, end: i + 1 };
    if (q === "`" && c === "$" && src[i + 1] === "{") {
      let depth = 1;
      i += 2;
      while (i < src.length && depth > 0) {
        if (src[i] === "{") depth += 1;
        else if (src[i] === "}") depth -= 1;
        i += 1;
      }
      text += "${}";
      continue;
    }
    text += c;
    i += 1;
  }
  return null;
}

/** Every declaration in the strings a screen styles with: `st("…")`, `fx("…", "…")`, a `style="…"` the contract button took. */
function inline(file: string): Declaration[] {
  const src = readFileSync(join(ROOT, file), "utf8");
  const out: Declaration[] = [];
  const read = (text: string, selector: string) => {
    for (const decl of split(text)) {
      const at = decl.indexOf(":");
      if (at < 1) continue;
      const prop = decl.slice(0, at).trim();
      const value = decl.slice(at + 1).replace(/\s+/g, " ").trim();
      // A value handed in (`${…}`) is read where it is made: the values bags, below.
      if (value === "" || value.includes("${}")) continue;
      out.push({ file, selector, prop, value });
    }
  };
  for (const m of src.matchAll(/\b(st|fx)\(\s*/g)) {
    let i = m.index + m[0].length;
    for (let arg = 0; arg < 2; arg += 1) {
      const lit = literalAt(src, i);
      if (lit === null) break;
      read(lit.text, m[1]!);
      i = lit.end;
      const comma = /^\s*,\s*/.exec(src.slice(i));
      if (comma === null) break;
      i += comma[0].length;
    }
  }
  for (const m of src.matchAll(/\bstyle=(["'])/g)) {
    const lit = literalAt(src, m.index + "style=".length);
    if (lit !== null) read(lit.text, "style=");
  }
  // Style objects (`style={{ fontSize: "…" }}`): the props this guard reads.
  const OBJECT: Record<string, string> = { fontSize: "font-size", fontWeight: "font-weight", fontFamily: "font-family", borderRadius: "border-radius", color: "color", background: "background", backgroundColor: "background-color", border: "border", borderColor: "border-color", boxShadow: "box-shadow", outline: "outline" };
  for (const m of src.matchAll(/\b(fontSize|fontWeight|fontFamily|borderRadius|color|background|backgroundColor|border|borderColor|boxShadow|outline)\s*:\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[\d.]+)/g)) {
    const raw = m[2]!;
    const value = /^["']/.test(raw) ? raw.slice(1, -1) : `${raw}${m[1] === "fontWeight" ? "" : "px"}`;
    out.push({ file, selector: "style={{}}", prop: OBJECT[m[1]!]!, value: value.replace(/\s+/g, " ").trim() });
  }
  return out;
}

/** The values bags' strings that end up in a style: any colour, and a size or a weight by the name it is handed under. */
function values(file: string): Declaration[] {
  return valuesIn(readFileSync(join(ROOT, file), "utf8"), file);
}

function valuesIn(src: string, file: string): Declaration[] {
  const out: Declaration[] = [];
  for (const m of src.matchAll(/(["'`])((?:(?!\1)[^\\]|\\.)*)\1/g)) {
    const value = m[2]!;
    const before = src.slice(Math.max(0, m.index - 60), m.index);
    // The key it is handed under: the last `name:` before it (a ternary's own `:` follows no name).
    const key = [...before.matchAll(/(\w+)\s*:\s/g)].at(-1)?.[1] ?? "";
    // A style string handed to a screen (`"display:flex; font-size:…;"`): every declaration in it, as `st()` reads it.
    if (/^\s*[a-z-]+\s*:[^:]+;/.test(value) || /;\s*[a-z-]+\s*:/.test(value)) {
      for (const decl of split(value.replace(/\$\{[^}]*\}/g, "${}"))) {
        const at = decl.indexOf(":");
        if (at < 1) continue;
        const prop = decl.slice(0, at).trim();
        const v = decl.slice(at + 1).replace(/\s+/g, " ").trim();
        if (!/^-?[a-z-]+$/.test(prop) || v === "" || v.includes("${")) continue;
        out.push({ file, selector: key || "style", prop, value: v });
      }
      continue;
    }
    if (COLOUR.test(value)) out.push({ file, selector: key, prop: "color", value });
    else if (/size$/i.test(key) && /^\d/.test(value)) out.push({ file, selector: key, prop: "font-size", value });
    else if (/weight$/i.test(key) && /^\d{3}$/.test(value)) out.push({ file, selector: key, prop: "font-weight", value });
  }
  return out;
}

/** A value's words at the top level: a space inside parentheses does not split. */
function words(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let word = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === " " && depth === 0) {
      if (word !== "") out.push(word);
      word = "";
    } else word += ch;
  }
  return word === "" ? out : [...out, word];
}

const allowed = (d: Declaration) => ALLOWED.some((a) => (a.file === "*" || a.file === d.file) && a.prop === d.prop && a.value === d.value);

/** What is wrong with a declaration, or null when it reads its token. */
function problem(d: Declaration): string | null {
  if (allowed(d)) return null;
  const { prop, value } = d;
  // The contract button's own tokens, which the kit's guard reads: on tokens too.
  if (prop === "--app-contract-radius") return TOKEN.radius(value) ? null : "the contract button's corner not on --radius-*";
  if (/^--app-contract-(bg|fg|edge|ring)$/.test(prop)) return COLOUR.test(value) ? "a colour not on a token" : null;
  if (prop.startsWith("--")) return "a custom property: give it its value in src/app/tokens.css";
  if (prop === "border-radius") return words(value).every((v) => FREE.has(v) || TOKEN.radius(v)) ? null : "a radius not on --radius-*";
  if (/^border-(start|end|top|bottom)-(start|end|left|right)-radius$/.test(prop)) return FREE.has(value) || TOKEN.radius(value) ? null : "a corner not on --radius-*";
  if (prop.endsWith("radius")) return "a radius written another way: write border-radius on --radius-*";
  if (prop === "font-size") return FREE.has(value) || TOKEN.size(value) ? null : "a size not on --text-*";
  if (prop === "font-weight") return FREE.has(value) || TOKEN.weight(value) ? null : "a weight not on --weight-*";
  if (prop === "font-family") return FREE.has(value) || TOKEN.face(value) ? null : "a face not on --font-* or --app-font-*";
  if (prop === "font") return value === "inherit" ? null : "the font shorthand: set its parts on tokens";
  if (COLOUR.test(value)) return "a colour not on a token";
  return null;
}

const list = (ds: Declaration[]) =>
  ds
    .map((d) => ({ d, why: problem(d) }))
    .filter((x) => x.why !== null)
    .map(({ d, why }) => `${d.file} ${d.selector} { ${d.prop}: ${d.value} } — ${why}`);

describe("the venue's sheet", () => {
  it("is scanned", () => {
    expect(SHEETS).toEqual(expect.arrayContaining(["src/app/wave.css"]));
    expect(SHEETS.flatMap(declarations).length).toBeGreaterThan(20);
  });
  for (const file of SHEETS) {
    it(`${file} reads every radius, size, weight, face and colour from a token`, () => {
      expect(list(declarations(file))).toEqual([]);
    });
  }
});

describe("the audience screens' inline styles", () => {
  it("are scanned", () => {
    const found = SCREENS.flatMap(inline);
    expect(found.length).toBeGreaterThan(2000);
    expect(found.filter((d) => d.prop === "font-size").length).toBeGreaterThan(150);
  });
  for (const file of SCREENS) {
    it(`${file} reads every radius, size, weight, face and colour from a token`, () => {
      expect(list(inline(file))).toEqual([]);
    });
  }
});

describe("the values bags the screens draw from", () => {
  it("are scanned", () => {
    expect(VALUES.flatMap((f) => readFileSync(join(ROOT, f), "utf8").match(/var\(--/g) ?? []).length).toBeGreaterThan(50);
  });
  for (const file of VALUES) {
    it(`${file} hands the screens tokens, never a colour, size or weight typed in`, () => {
      expect(list(values(file))).toEqual([]);
    });
  }
});

describe("the allow-list", () => {
  it("uses every allowed literal at least once, so a stale entry is deleted", () => {
    const all = [...SHEETS.flatMap(declarations), ...SCREENS.flatMap(inline), ...VALUES.flatMap(values)];
    expect(ALLOWED.filter((a) => !all.some((d) => (a.file === "*" || a.file === d.file) && a.prop === d.prop && a.value === d.value))).toEqual([]);
  });
});

describe("the guard itself", () => {
  const check = (prop: string, value: string) => problem({ file: "src/view/x.tsx", selector: "st", prop, value });
  it("catches each kind of literal", () => {
    expect(check("border-radius", "12px")).not.toBeNull();
    expect(check("border-radius", "var(--radius-card) 4px")).not.toBeNull();
    expect(check("border-radius", "calc(var(--radius-card) + 12px)")).not.toBeNull();
    expect(check("border-start-start-radius", "16px")).not.toBeNull();
    expect(check("border-top-left-radius", "8px")).not.toBeNull();
    expect(check("font-size", "13.5px")).not.toBeNull();
    expect(check("font-size", "calc(var(--text-xl) + 8px)")).not.toBeNull();
    expect(check("font-size", "calc(var(--radius-card) + 1px)")).not.toBeNull();
    expect(check("font-size", "min(9cqw, 64px)")).not.toBeNull();
    expect(check("border-radius", "calc(var(--radius-card) + 11px)")).not.toBeNull();
    expect(check("font-weight", "700")).not.toBeNull();
    expect(check("font-family", "Manrope, sans-serif")).not.toBeNull();
    expect(check("font-family", "var(--mono)")).not.toBeNull();
    expect(check("font", "600 13px Manrope")).not.toBeNull();
    expect(check("color", "#fff")).not.toBeNull();
    expect(check("color", "rgba(255,255,255,.7)")).not.toBeNull();
    expect(check("background", "linear-gradient(140deg,#25415c,#3a6d92 46%,#4a7a5c)")).not.toBeNull();
    expect(check("box-shadow", "0 1px 3px rgba(0,0,0,.28)")).not.toBeNull();
    expect(check("color", "white")).not.toBeNull();
    expect(check("--tint", "#8b9096")).not.toBeNull();
    expect(check("--app-contract-radius", "13px")).not.toBeNull();
    expect(check("--app-contract-bg", "#1e3a8a")).not.toBeNull();
  });
  it("lets the tokens and the free values through", () => {
    expect(check("border-radius", "calc(var(--radius-control) - 1px)")).toBeNull();
    expect(check("border-start-start-radius", "var(--radius-card)")).toBeNull();
    expect(check("border-radius", "50%")).toBeNull();
    expect(check("font-size", "calc(var(--text-xs) + 0.5px)")).toBeNull();
    expect(check("font-size", "var(--wv-title-narrow)")).toBeNull();
    expect(check("font-size", "min(9cqw, var(--text-4xl))")).toBeNull();
    expect(check("font-size", "max(var(--text-xs), 3.4cqw)")).toBeNull();
    expect(check("font-weight", "var(--weight-heavy)")).toBeNull();
    expect(check("font-family", "var(--app-font-mono)")).toBeNull();
    expect(check("background", "var(--scrim-photo)")).toBeNull();
    expect(check("border", "1px solid transparent")).toBeNull();
    expect(check("border-inline-end-color", "transparent")).toBeNull();
    expect(check("white-space", "nowrap")).toBeNull();
    expect(check("--app-contract-radius", "calc(var(--radius-control) + 1px)")).toBeNull();
  });
  it("reads the strings a screen styles with, and skips the values handed in", () => {
    const found = inline("src/view/AudienceView.tsx");
    expect(found.some((d) => d.selector === "st" && d.prop === "font-size")).toBe(true);
    expect(found.some((d) => d.value.includes("${}"))).toBe(false);
  });
  it("reads a value bag's colours, sizes and weights by the name they are handed under", () => {
    const src = 'const x = { h1Size: narrow ? "24px" : "29px", weight: on ? "700" : "600", bg: "rgba(10,10,15,.42)", fg: "var(--fg)" };';
    expect(valuesIn(src, "x").map((d) => `${d.selector} ${d.value}`)).toEqual(["h1Size 24px", "h1Size 29px", "weight 700", "weight 600", "bg rgba(10,10,15,.42)"]);
    const styled = 'const s = { pill: "display:flex; font-size:13px; border-radius:var(--radius-pill); color:#fff;" };';
    expect(list(valuesIn(styled, "x"))).toHaveLength(2);
  });
});
