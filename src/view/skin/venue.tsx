/**
 * THE VENUE'S OWN LOOK ("Venue"): its drawing of each slot, from the slot's props.
 *
 * Exactly what the audience side drew before it had slots, element for
 * element and style for style (the same inline declarations, on the same
 * tokens), so the venue's own pixels stay where they were. The words, dates,
 * prices and links come from the slot's props; what only draws the venue's
 * own look comes from the screens' values bag (`useValues`): its layout per
 * width, a show's poster art (drawn from the show's name, never a picture a
 * skin could swap) and the tonight band's wash. The look's id is `venue`;
 * its shown name is the app's own, "Venue" (never the demo's venue).
 */
import { Fragment, type ComponentType } from "react";

import { Icon, st } from "../dom.tsx";
import { ShowContext, useFollow, useShow, useValues } from "./context.ts";
import { Host } from "./hosts.tsx";
import { AnnouncementLine, OwnLines, SocialLinks } from "./owner.tsx";
import type { Availability, ShowItem, SlotId, SlotProps } from "./props.ts";
import { Slot } from "./slot.tsx";

export const VENUE_LOOK_ID = "venue";

/** The colour a ticket type's availability is drawn in. */
const TONE_COLOUR: Record<Availability["tone"], string> = { fg: "var(--fg)", warn: "var(--warn)", danger: "var(--danger)" };

function Header({ brand }: SlotProps["header"]) {
  const v = useValues();
  const follow = useFollow();
  return (
    <header style={st("position:sticky; inset-block-start:0; z-index:40; flex-shrink:0; background:var(--hdr); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px); border-block-end:1px solid var(--border);")}>
      <div style={st(`max-width:1280px; margin-inline:auto; height:60px; padding-inline:${v.L.padX}; display:flex; align-items:center; gap:6px;`)}>
        <button className="wv-gi" onClick={() => follow("home")} aria-label={v.brandLabel} style={st("display:flex; flex-direction:column; align-items:flex-start; gap:3px; padding:6px 8px; margin-inline-start:-8px; border:0; border-radius:calc(var(--radius-control) - 2px); background:transparent; color:var(--fg);")}>
          {brand.logo === null ? (
            <>
              <span style={st("font-size:var(--text-xl); font-weight:var(--weight-heavy); letter-spacing:-.055em; line-height:1;")}>
                {brand.name}
              </span>
              {" "}
              {brand.tagline === null ? (
                <img src={v.waveMark} alt="" style={st("display:block; width:88px; height:7px;")} />
              ) : (
                <span data-brand="tagline" style={st("font-size:var(--text-2xs); font-weight:var(--weight-semibold); color:var(--fg-muted); line-height:1;")}>
                  {brand.tagline}
                </span>
              )}
            </>
          ) : (
            // The owner's logo beside the name; the name says whose it is, so the picture is not read out twice.
            <span style={st("display:flex; align-items:center; gap:8px;")}>
              <img data-brand="logo" src={brand.logo.url} alt="" style={st("display:block; height:30px; width:auto; max-width:96px; object-fit:contain;")} />
              <span style={st("display:flex; flex-direction:column; align-items:flex-start; gap:3px;")}>
                <span style={st("font-size:var(--text-xl); font-weight:var(--weight-heavy); letter-spacing:-.055em; line-height:1;")}>
                  {brand.name}
                </span>
                {brand.tagline === null ? null : (
                  <span data-brand="tagline" style={st("font-size:var(--text-2xs); font-weight:var(--weight-semibold); color:var(--fg-muted); line-height:1;")}>
                    {brand.tagline}
                  </span>
                )}
              </span>
            </span>
          )}
        </button>
        {" "}
        <Host id="nav" />
        {" "}
        <span style={st("flex:1;")}></span>
        {" "}
        <Host id="theme" />
        {" "}
        <Host id="account" />
      </div>
    </header>
  );
}

/** The owner's one line above the header, on the venue's accent (its words and its link in the accent's own words). */
function Announcement(props: SlotProps["announcement"]) {
  return <AnnouncementLine {...props} prefix="wv" on="accent" />;
}

function Footer({ brand, address, rooms, contact, links, line, lines, social }: SlotProps["footer"]) {
  const v = useValues();
  const follow = useFollow();
  return (
    <footer style={st("flex-shrink:0; border-block-start:1px solid var(--border); background:var(--surface-2);")}>
      <div style={st(`max-width:1280px; margin-inline:auto; padding:32px ${v.L.padX} 36px; display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:24px;`)}>
        <div style={st("display:flex; flex-direction:column; gap:8px;")}>
          <span style={st("font-size:calc(var(--text-lg) + 1px); font-weight:var(--weight-heavy); letter-spacing:-.05em;")}>
            {brand.name}
          </span>
          {" "}
          <span style={st("font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg-muted); line-height:1.6;")}>
            {address}
            <br />
            {rooms}
          </span>
        </div>
        {" "}
        {/* A column with no link is left out (behind a customer surface's gate the footer links nothing it keeps shut). */}
        {links.length === 0 ? null : (
          <div style={st("display:flex; flex-direction:column; gap:4px; align-items:flex-start;")}>
            {links.map((l, i) => (
              <Fragment key={l.to}>
                {i > 0 ? " " : null}
                <button className="wv-gi" onClick={() => follow(l.to)} style={st(`${v.s.btnT}color:var(--fg);`)}>
                  {l.label}
                </button>
              </Fragment>
            ))}
          </div>
        )}
        {" "}
        <div style={st("display:flex; flex-direction:column; gap:8px;")}>
          <a href={contact.href} style={st("font-family:var(--font-mono); font-size:var(--text-sm);")}>
            {contact.email}
          </a>
          {" "}
          {/* The owner's own lines take the © line's place; the venue's pages elsewhere under them. */}
          {lines.length === 0 ? (
            <span style={st("font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg-subtle);")}>
              {line}
            </span>
          ) : (
            <OwnLines lines={lines} prefix="wv" />
          )}
          <SocialLinks social={social} prefix="wv" />
        </div>
      </div>
    </footer>
  );
}

function Hero(p: SlotProps["home.hero"]) {
  const v = useValues();
  const follow = useFollow();
  const h = v.hero;
  return (
    <section aria-labelledby="hero-h" style={st(`position:relative; border-block-end:1px solid var(--border); background:${h.wash};`)}>
      <div style={st(`max-width:1280px; margin-inline:auto; padding:${v.L.heroPad}; display:grid; grid-template-columns:${v.L.heroCols}; gap:${v.L.heroGap}; align-items:center;`)}>
        <button className="wv-card" onClick={() => follow(p.cta.to)} aria-label={h.posterLabel} style={st(`position:relative; display:block; width:100%; max-width:${v.L.heroPosterMax}; aspect-ratio:4/5; padding:0; border:0; border-radius:calc(var(--radius-card) + 2px); overflow:hidden; container-type:inline-size; ${h.p.bg}`)}>
          <span style={st(h.p.glyph)}>
            {h.p.letter}
          </span>
          <span aria-hidden="true" style={st(h.p.shade)}></span>
          {" "}
          <span style={st("position:absolute; inset-block-start:6cqw; inset-inline-end:6cqw; display:inline-flex; align-items:center; min-height:28px; padding:0 11px; border-radius:var(--radius-chip); background:var(--scrim-photo); color:var(--scrim-fg); font-family:var(--font-mono); font-size:max(var(--text-xs), 3.4cqw); font-weight:var(--weight-bold); letter-spacing:.06em;")}>
            {p.date.short}
          </span>
          {" "}
          <span style={st(h.p.title)}>
            {p.title}
          </span>
        </button>
        {" "}
        <div style={st("display:flex; flex-direction:column; gap:16px; min-width:0;")}>
          <div style={st("display:flex; align-items:center; gap:10px; flex-wrap:wrap;")}>
            <span style={st("font-size:var(--text-xs); font-weight:var(--weight-heavy); letter-spacing:.12em; text-transform:uppercase; color:var(--accent);")}>
              {p.eyebrow}
            </span>
            {" "}
            <span style={st("display:inline-flex; align-items:center; gap:6px; height:26px; padding-inline:10px; border-radius:var(--radius-pill); background:var(--surface); border:1px solid var(--border-strong); font-family:var(--font-mono); font-size:var(--text-xs); font-weight:var(--weight-semibold);")}>
              <span className="wv-pulse" style={st("width:6px; height:6px; border-radius:50%; background:var(--pos);")}></span>
              {p.doorsIn}
            </span>
          </div>
          {" "}
          <h1 id="hero-h" style={st(`margin:0; font-size:${v.L.h1}; font-weight:var(--weight-heavy); letter-spacing:-.055em; line-height:.95; text-wrap:balance;`)}>
            {p.title}
          </h1>
          {" "}
          <p style={st("margin:0; font-size:var(--text-lg); font-weight:var(--weight-semibold); color:var(--fg-muted);")}>
            {p.support}
          </p>
          {" "}
          <div style={st("font-family:var(--font-mono); font-size:var(--text-md); font-weight:var(--weight-semibold); color:var(--fg);")}>
            {p.when}
          </div>
          {" "}
          <div style={st("display:flex; gap:6px; flex-wrap:wrap;")}>
            <span style={st("display:inline-flex; align-items:center; gap:5px; min-height:26px; padding:0 10px; border-radius:var(--radius-pill); border:1px solid var(--border-strong); font-size:var(--text-xs); font-weight:var(--weight-bold); color:var(--fg-muted);")}>
              <Icon name={"map-pin"} style={st("width:12px;height:12px;")} />
              {p.room}
            </span>
            {" "}
            <span style={st("display:inline-flex; align-items:center; min-height:26px; padding:0 10px; border-radius:var(--radius-pill); border:1px solid var(--border-strong); font-size:var(--text-xs); font-weight:var(--weight-bold); color:var(--fg-muted);")}>
              {p.age}
            </span>
          </div>
          {" "}
          <div style={st("display:flex; flex-direction:column; gap:8px; padding:14px 16px; border-radius:calc(var(--radius-card) - 2px); background:var(--surface); border:1px solid var(--border);")}>
            <div style={st("display:flex; flex-wrap:wrap; gap:4px 16px; font-size:var(--text-md); font-weight:var(--weight-semibold); color:var(--fg-muted);")}>
              {p.availability.map((a, i_a) => (
                <Fragment key={i_a}>
                  <span>
                    {a.name}{": "}
                    <strong style={st(`color:${TONE_COLOUR[a.tone]}; font-weight:var(--weight-heavy); font-family:var(--font-mono);`)}>
                      {a.text}
                    </strong>
                  </span>
                </Fragment>
              ))}
            </div>
            {" "}
            {h.paceOn ? <img src={h.pace} alt={h.paceAlt} style={st("display:block; width:100%; height:22px;")} /> : null}
          </div>
          {" "}
          <div style={st("display:flex; gap:10px; flex-wrap:wrap;")}>
            <button className="wv-btn" onClick={() => follow(p.cta.to)} style={st(v.s.btnP)}>
              <Icon name={"ticket"} style={st("width:17px;height:17px;")} />
              {p.cta.label}
            </button>
            {" "}
            <button className="wv-gi" onClick={() => follow(p.about.to)} style={st(v.s.btnG)}>
              {p.about.label}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A show's card in each list, as the venue draws it there: the list's own row or card. */
function ShowCard({ item, list, t }: SlotProps["show.card"]) {
  const v = useValues();
  const follow = useFollow();
  const e = useShowEntry();
  const p = e?.p ?? {};
  if (list === "week" || list === "coming") {
    return (
      <button className="wv-row" onClick={() => follow(item.to)} style={st(v.L.runRow)}>
        <span style={st("display:flex; flex-direction:column; line-height:1; gap:3px; font-family:var(--font-mono);")}>
          <span style={st("font-size:var(--text-xs); font-weight:var(--weight-bold); letter-spacing:.08em; text-transform:uppercase; color:var(--accent);")}>
            {item.date.dow}
          </span>
          <span style={st(`font-size:${v.L.runNum}; font-weight:var(--weight-bold); letter-spacing:-.05em;`)}>
            {item.date.day}
          </span>
          <span style={st("font-size:var(--text-xs); font-weight:var(--weight-semibold); color:var(--fg-subtle);")}>
            {item.date.month}
          </span>
        </span>
        {" "}
        <span style={st(`position:relative; display:block; width:100%; aspect-ratio:4/5; border-radius:calc(var(--radius-control) - 2px); overflow:hidden; container-type:inline-size; ${p.bg}`)}>
          <span style={st(p.glyph)}>
            {p.letter}
          </span>
        </span>
        {" "}
        <span style={st("min-width:0; display:flex; flex-direction:column; gap:6px;")}>
          <span style={st(`font-size:${v.L.runName}; font-weight:var(--weight-heavy); letter-spacing:-.04em; line-height:1.02; text-wrap:balance;`)}>
            {item.name}
          </span>
          {" "}
          <span style={st("font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg-muted); line-height:1.4;")}>
            {item.support}
          </span>
          {" "}
          <span style={st("display:flex; gap:5px; flex-wrap:wrap; align-items:center;")}>
            <span style={st(v.s.chip)}>
              {item.room}
            </span>
            <span style={st(v.s.chip)}>
              {item.age}
            </span>
            {" "}
            <span style={st("font-family:var(--font-mono); font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg); padding-inline-start:4px;")}>
              {item.price}
            </span>
          </span>
        </span>
        {" "}
        <span style={st(e?.statusStyle)}>
          <Icon name={item.status.icon} style={st("width:13px;height:13px;")} />
          {item.status.label}
        </span>
      </button>
    );
  }
  if (list === "soon") {
    return (
      <div style={st("display:flex; flex-direction:column; gap:10px;")}>
        <button className="wv-card" onClick={() => follow(item.to)} aria-label={item.name} style={st(`position:relative; display:block; width:100%; aspect-ratio:4/5; padding:0; border:0; border-radius:calc(var(--radius-card) - 2px); overflow:hidden; container-type:inline-size; ${p.bg}`)}>
          <span style={st(p.glyph)}>
            {p.letter}
          </span>
          <span aria-hidden="true" style={st(p.shade)}></span>
          {" "}
          <span style={st("position:absolute; inset-block-start:10px; inset-inline-end:10px; display:inline-flex; align-items:center; gap:5px; height:26px; padding-inline:9px; border-radius:var(--radius-chip); background:var(--scrim-photo); color:var(--scrim-fg); font-family:var(--font-mono); font-size:calc(var(--text-2xs) + 0.5px); font-weight:var(--weight-bold);")}>
            <Icon name={"clock"} style={st("width:12px;height:12px;")} />
            {item.countdown}
          </span>
          {" "}
          <span style={st(p.title)}>
            {item.name}
          </span>
        </button>
        {" "}
        <div style={st("display:flex; flex-direction:column; gap:3px;")}>
          <span style={st("font-family:var(--font-mono); font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg-muted);")}>
            {item.date.line}{" · "}{item.room}
          </span>
          <span style={st("font-size:var(--text-sm); font-weight:var(--weight-bold); color:var(--info);")}>
            {item.status.label}
          </span>
        </div>
        {" "}
        <Host id="remind" />
      </div>
    );
  }
  // Just announced: the poster beside the date, the name and the room.
  void t;
  return (
    <button className="wv-card" onClick={() => follow(item.to)} style={st("display:grid; grid-template-columns:minmax(0,150px) minmax(0,1fr); gap:18px; align-items:center; padding:12px; border-radius:calc(var(--radius-card) + 2px); border:1px solid var(--border); background:var(--surface); color:var(--fg); text-align:start;")}>
      <span style={st(`position:relative; display:block; aspect-ratio:4/5; border-radius:var(--radius-control); overflow:hidden; container-type:inline-size; ${p.bg}`)}>
        <span style={st(p.glyph)}>
          {p.letter}
        </span>
        <span aria-hidden="true" style={st(p.shade)}></span>
        <span style={st(p.title)}>
          {item.name}
        </span>
      </span>
      {" "}
      <span style={st("display:flex; flex-direction:column; gap:8px; min-width:0;")}>
        <span style={st("font-family:var(--font-mono); font-size:var(--text-sm); font-weight:var(--weight-bold); color:var(--accent);")}>
          {item.date.line}
        </span>
        {" "}
        <span style={st("font-size:var(--text-2xl); font-weight:var(--weight-heavy); letter-spacing:-.045em; line-height:1;")}>
          {item.name}
        </span>
        {" "}
        <span style={st("font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg-muted);")}>
          {item.support}
        </span>
        {" "}
        <span style={st("display:flex; gap:6px; flex-wrap:wrap; align-items:center;")}>
          <span style={st(v.s.chip)}>
            {item.room}
          </span>
          <span style={st(e?.statusStyle)}>
            <Icon name={item.status.icon} style={st("width:13px;height:13px;")} />
            {item.status.label}
          </span>
        </span>
      </span>
    </button>
  );
}

/** The values bag's entry for the card being drawn (its poster art and status chip), from `ShowContext`. */
function useShowEntry(): { p?: Record<string, string>; statusStyle?: string } | null {
  return useShow() as { p?: Record<string, string>; statusStyle?: string } | null;
}

/** Each list's cards, each one the show card slot, with the card's own entry for the hosts below it. */
export function Cards({ items, list, entries }: { items: ShowItem[]; list: SlotProps["show.card"]["list"]; entries: { id: unknown }[] }) {
  return (
    <>
      {items.map((item, i) => (
        <Fragment key={item.to}>
          <ShowContext.Provider value={entries[i] ?? null}>
            <Slot id="show.card" props={{ item, list }} />
          </ShowContext.Provider>
        </Fragment>
      ))}
    </>
  );
}

function Week({ items, aside, t }: SlotProps["home.week"]) {
  const v = useValues();
  return (
    <section aria-labelledby="wk-h" style={st("display:flex; flex-direction:column;")}>
      <div style={st("display:flex; align-items:baseline; justify-content:space-between; gap:12px; padding-block-end:12px; border-block-end:2px solid var(--fg);")}>
        <h2 id="wk-h" style={st(`margin:0; font-size:${v.L.h2}; font-weight:var(--weight-heavy); letter-spacing:-.045em;`)}>
          {t.title}
        </h2>
        {" "}
        <span style={st("font-family:var(--font-mono); font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg-subtle);")}>
          {aside}
        </span>
      </div>
      {" "}
      <Cards items={items} list="week" entries={v.week ?? []} />
    </section>
  );
}

function Soon({ items, t }: SlotProps["home.soon"]) {
  const v = useValues();
  return (
    <section aria-labelledby="soon-h" style={st("display:flex; flex-direction:column; gap:14px;")}>
      <div style={st("display:flex; align-items:baseline; gap:12px;")}>
        <h2 id="soon-h" style={st(`margin:0; font-size:${v.L.h2}; font-weight:var(--weight-heavy); letter-spacing:-.045em;`)}>
          {t.title}
        </h2>
        <span style={st("font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg-subtle);")}>
          {t.aside}
        </span>
      </div>
      {" "}
      <div style={st(`display:grid; grid-template-columns:repeat(auto-fill,minmax(${v.L.soonMin},1fr)); gap:16px;`)}>
        <Cards items={items} list="soon" entries={v.soon ?? []} />
      </div>
    </section>
  );
}

function Coming({ items, aside, t }: SlotProps["home.coming"]) {
  const v = useValues();
  return (
    <section aria-labelledby="cu-h" style={st("display:flex; flex-direction:column;")}>
      <div style={st("display:flex; align-items:baseline; justify-content:space-between; gap:12px; padding-block-end:12px; border-block-end:2px solid var(--fg);")}>
        <h2 id="cu-h" style={st(`margin:0; font-size:${v.L.h2}; font-weight:var(--weight-heavy); letter-spacing:-.045em;`)}>
          {t.title}
        </h2>
        {" "}
        <span style={st("font-family:var(--font-mono); font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-semibold); color:var(--fg-subtle);")}>
          {aside}
        </span>
      </div>
      {" "}
      <Cards items={items} list="coming" entries={v.coming ?? []} />
    </section>
  );
}

function Announced({ items, t }: SlotProps["home.announced"]) {
  const v = useValues();
  return (
    <section aria-labelledby="ja-h" style={st("display:flex; flex-direction:column; gap:14px;")}>
      <h2 id="ja-h" style={st(`margin:0; font-size:${v.L.h2}; font-weight:var(--weight-heavy); letter-spacing:-.045em;`)}>
        {t.title}
      </h2>
      {" "}
      <div style={st("display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr)); gap:16px;")}>
        <Cards items={items} list="announced" entries={v.announced ?? []} />
      </div>
    </section>
  );
}

/** The venue's drawing of each slot. */
export const VENUE: { readonly [K in SlotId]: ComponentType<SlotProps[K]> } = {
  announcement: Announcement,
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.week": Week,
  "home.soon": Soon,
  "home.coming": Coming,
  "home.announced": Announced,
  "show.card": ShowCard,
};
