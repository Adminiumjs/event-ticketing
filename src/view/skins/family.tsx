/**
 * THE BUILT-IN SKINS' DRAWINGS OF THE AUDIENCE SITE'S SLOTS, as Poster,
 * Editorial and Afterhours wear them (comp `Waveform Looks` / `WaveformShop`,
 * their `[data-skin=poster|editorial|afterhours]` frames). One markup, as the
 * comp draws it, each skin's sheet giving it its shape:
 *
 *   header      the venue's name (its logo beside it, its line under it), the
 *               nav (wide), the theme switch and the account; Afterhours draws
 *               a bar line under the name
 *   announcement  the owner's one line above the header (Poster on the
 *               accent, Editorial under a rule, Afterhours on the lime)
 *   footer      the name, the address and rooms, "Next up" (Afterhours), the
 *               venue's own pages, its e-mail and the © line (or the owner's
 *               own lines in its place, and the pages elsewhere); Poster's
 *               huge name under it
 *   home.hero   tonight's show: the date block (Afterhours, its words hidden
 *               from a reader: the date is said in a line it hides from sight
 *               instead), the picture (or a quiet tile while there is none)
 *               with Poster's date sticker, the eyebrow and the doors, the
 *               name, the acts, the date and times, the room and age, how
 *               each ticket type sells, the two presses
 *   home.*      a list: Afterhours' bar line, its title and aside, a card per
 *               show (each the `show.card` slot)
 *   show.card   a date-led row: the date (Editorial numbers the week instead),
 *               Afterhours' perforation, the picture, the name (the press that
 *               opens the show), the acts, the room, who may come, the price,
 *               the state (a tone chip, or Afterhours' word in capitals), a few
 *               left as Poster's sticker, "Remind me" where it applies
 *
 * Each reads only its props (`../skin/props.ts`), the page's own controls
 * (`Host`) and the page's own words (`tr`) for what the comp names; the
 * figures stay in the venue's mono face. Decoration (the bars, the
 * perforations, the stickers, the date blocks, the huge name) is
 * `aria-hidden` and drawn from the venue's own data. Also here: What's on's
 * festival band and the phone's tab bar as a built-in skin draws them (the
 * venue's own blocks, the same control, words and order, drawn with the
 * skin's classes).
 */
import { Fragment, type ComponentType, type ReactNode } from "react";

import { tr } from "../../i18n/tr.ts";
import { Icon } from "../dom.tsx";
import { useFollow, useValues } from "../skin/context.ts";
import { Host } from "../skin/hosts.tsx";
import { AnnouncementLine, OwnLines, SocialLinks } from "../skin/owner.tsx";
import type { Image, ListProps, ShowItem, SlotId, SlotProps } from "../skin/props.ts";
import { Cards } from "../skin/venue.tsx";
import { useWorn } from "./worn.ts";

/** The bar lines Afterhours draws: the venue's waveform as bars (decoration). */
const BARS = Array.from({ length: 96 }, (_, i) => i);
const MARK_BARS = Array.from({ length: 12 }, (_, i) => i);

/** A picture where the venue gives one, else a quiet tile with the venue's own icon (decoration: the words beside it say what it is). */
function Pic({ image, className }: { image: Image; className: string }) {
  return (
    <span className={`sk-pic ${className}`} aria-hidden="true">
      {image !== null ? <img src={image.url} alt="" loading="lazy" /> : <Icon name="disc" className="sk-pic-ico" />}
    </span>
  );
}

function Header({ brand }: SlotProps["header"]) {
  const v = useValues();
  const follow = useFollow();
  return (
    <header className="sk-hdr">
      <div className="sk-hdr-in">
        <button className="wv-gi sk-brand" onClick={() => follow("home")} aria-label={v.brandLabel}>
          <span className="sk-brand-row">
            {brand.logo === null ? null : <img className="sk-logo" src={brand.logo.url} alt="" />}
            <span className="sk-brand-words">
              <span className="sk-name">{brand.name}</span>
              {brand.tagline === null ? null : <span className="sk-tagline">{brand.tagline}</span>}
            </span>
          </span>
          <span className="sk-mark-bars" aria-hidden="true">
            {MARK_BARS.map((i) => (
              <i key={i} />
            ))}
          </span>
        </button>
        <Host id="nav" />
        <span className="sk-grow" />
        <Host id="theme" />
        <Host id="account" />
      </div>
    </header>
  );
}

/**
 * The owner's one line above the header (contract 1.2), each skin on its own ground: Poster on the accent, Editorial
 * on the page under a rule, Afterhours on the lime (its second accent).
 */
function Announcement(props: SlotProps["announcement"]) {
  const worn = useWorn();
  return <AnnouncementLine {...props} prefix="sk" {...(worn === "poster" ? { on: "accent" as const } : worn === "afterhours" ? { on: "accent-2" as const } : {})} />;
}

function Footer({ brand, address, rooms, contact, links, line, next, lines, social }: SlotProps["footer"]) {
  const follow = useFollow();
  return (
    <footer className="sk-foot">
      <div className="sk-foot-in">
        <div className="sk-foot-brand">
          <span className="sk-name">{brand.name}</span>
          {brand.tagline === null ? null : <span className="sk-tagline">{brand.tagline}</span>}
          <address className="sk-addr">
            <span>{address}</span>
            <span>{rooms}</span>
          </address>
          {next === null ? null : (
            <span className="sk-next">
              {tr("Next up")}
              {": "}
              <button className="wv-gi sk-next-a" onClick={() => follow(next.to)}>
                {next.name}
              </button>
              {" · "}
              <span className="sk-mono">{next.date}</span>
            </span>
          )}
        </div>
        {/* A column with no link is left out (behind a customer surface's gate the footer links nothing it keeps shut). */}
        {links.length === 0 ? null : (
          <nav className="sk-foot-col" aria-labelledby="sk-foot-venue">
            <h2 id="sk-foot-venue" className="sk-foot-h">
              {tr("The venue")}
            </h2>
            {links.map((l) => (
              <button key={l.to} className="wv-gi sk-foot-a" onClick={() => follow(l.to)}>
                {l.label}
              </button>
            ))}
          </nav>
        )}
        <div className="sk-foot-col">
          <h2 className="sk-foot-h">{tr("Email")}</h2>
          <a className="sk-mono sk-foot-a" href={contact.href}>
            {contact.email}
          </a>
          {lines.length === 0 ? <span className="sk-foot-line">{line}</span> : <OwnLines lines={lines} prefix="sk" />}
          <SocialLinks social={social} prefix="sk" />
        </div>
      </div>
      <div className="sk-giant" aria-hidden="true">
        {brand.name}
      </div>
    </footer>
  );
}

function Hero(p: SlotProps["home.hero"]) {
  const follow = useFollow();
  return (
    <div className="sk-heroband">
      <div className="sk-wrap">
        <section className="sk-hero" aria-labelledby="hero-h">
          <div className="sk-mono sk-hero-date" aria-hidden="true">
            <b>{p.date.day}</b>
            <span>{p.date.month}</span>
            <small>
              {p.date.dow} {p.date.time}
            </small>
          </div>
          <span className="sk-perf" aria-hidden="true" />
          <div className="sk-hero-main">
            <div className="sk-hero-pic-wrap">
              <Pic image={p.picture} className="sk-hero-pic" />
              <span className="sk-hero-sticker" aria-hidden="true">
                <b>{p.date.day}</b>
                <span>{p.date.month}</span>
              </span>
            </div>
            <span className="sk-scrim" aria-hidden="true" />
            <div className="sk-hero-body">
              <div className="sk-row">
                <span className="sk-eyebrow">{p.eyebrow}</span>
                <span className="sk-mono sk-live">
                  <i />
                  {p.doorsIn}
                </span>
              </div>
              <h1 id="hero-h" className="sk-hero-h">
                {p.title}
              </h1>
              {p.support === "" ? null : <p className="sk-hero-sup">{p.support}</p>}
              {/* The date and the times. Afterhours hides this line from sight (its date block says it) and keeps it for a reader. */}
              <div className="sk-mono sk-hero-when">{p.when}</div>
              <div className="sk-row">
                <span className="sk-chip">
                  <Icon name="map-pin" className="sk-i12" />
                  {p.room}
                </span>
                <span className="sk-chip">{p.age}</span>
              </div>
              <div className="sk-avail">
                {p.availability.map((a, i) => (
                  <span key={i}>
                    {a.name}
                    {": "}
                    <strong className="sk-mono" data-tone={a.tone}>
                      {a.text}
                    </strong>
                  </span>
                ))}
              </div>
              <div className="sk-row">
                <button className="sk-btn" onClick={() => follow(p.cta.to)}>
                  <Icon name="ticket" className="sk-i18" />
                  {p.cta.label}
                </button>
                <button className="sk-btn2" onClick={() => follow(p.about.to)}>
                  {p.about.label}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/** A show's card, a date-led row in every list (each skin's sheet lays the lists out its own way). */
function ShowCard({ item }: SlotProps["show.card"]) {
  const follow = useFollow();
  return (
    <div className="sk-show" data-word={item.status.state}>
      <span className="sk-show-num" aria-hidden="true" />
      <span className="sk-mono sk-show-date" aria-hidden="true">
        <span className="sk-dow">{item.date.dow}</span>
        <span className="sk-dnum">{item.date.day}</span>
        <span className="sk-mon">{item.date.month}</span>
        <span className="sk-time">{item.date.time}</span>
      </span>
      <span className="sk-perf" aria-hidden="true" />
      <Pic image={item.picture} className="sk-show-pic" />
      <span className="sk-show-body">
        <span className="sk-mono sk-show-when">{item.date.line}</span>
        <button className="sk-show-a" onClick={() => follow(item.to)}>
          {item.name}
        </button>
        {item.support === "" ? null : <span className="sk-show-sup">{item.support}</span>}
        <span className="sk-show-meta">
          <span className="sk-chip">{item.room}</span>
          <span className="sk-kind">{item.age}</span>
          {item.price === "" ? null : <span className="sk-mono sk-price">{item.price}</span>}
        </span>
        <span className="sk-mono sk-word">{item.status.label}</span>
      </span>
      <span className="sk-tone sk-show-st" data-tone={item.status.tone}>
        <Icon name={item.status.icon} className="sk-i12" />
        {item.status.label}
      </span>
      {item.status.state === "few-left" ? (
        <span className="sk-sticker" aria-hidden="true">
          {item.status.label}
        </span>
      ) : null}
      <Host id="remind" />
    </div>
  );
}

/** A list: Afterhours' bar line, the title and its aside, a card per show. */
function List({ id, hid, title, aside, items, entries }: { id: SlotProps["show.card"]["list"]; hid: string; title: string; aside: string; items: ShowItem[]; entries: { id: unknown }[] }) {
  return (
    <section className="sk-sec" aria-labelledby={hid}>
      <div className="sk-wave" aria-hidden="true">
        {BARS.map((i) => (
          <i key={i} />
        ))}
      </div>
      <div className="sk-sec-h">
        <h2 id={hid} className="sk-h2">
          {title}
        </h2>
        {aside === "" ? null : <span className="sk-mono sk-sec-aside">{aside}</span>}
      </div>
      <div className="sk-list" data-list={id}>
        <Cards items={items} list={id} entries={entries} />
      </div>
    </section>
  );
}

function listOf(id: SlotProps["show.card"]["list"], hid: string, entries: (v: { [k: string]: unknown }) => unknown) {
  return function SkinList({ items, aside, t }: ListProps & { t: { title: string; aside?: string } }) {
    const v = useValues();
    return <List id={id} hid={hid} title={t.title} aside={t.aside ?? aside} items={items} entries={(entries(v) as { id: unknown }[] | undefined) ?? []} />;
  };
}

/** The family's drawing of each slot (Poster, Editorial and Afterhours wear the same markup, each its own sheet). */
export const FAMILY: { readonly [K in SlotId]: ComponentType<SlotProps[K]> } = {
  announcement: Announcement,
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.week": listOf("week", "wk-h", (v) => v["week"]),
  "home.soon": listOf("soon", "soon-h", (v) => v["soon"]),
  "home.coming": listOf("coming", "cu-h", (v) => v["coming"]),
  "home.announced": listOf("announced", "ja-h", (v) => v["announced"]),
  "show.card": ShowCard,
};

/**
 * What's on's festival band as a built-in skin draws it: the venue's own block (no slot), the same press, words and
 * order as the venue's, drawn with the skin's classes and none of the venue's poster art.
 */
export function FestBand({ fest, cta, go }: { fest: { eyebrow: string; name: string; line: string }; cta: string; go: () => void }) {
  return (
    <button className="sk-fest" onClick={go}>
      <span className="sk-mono sk-fest-k">{fest.eyebrow}</span>
      <span className="sk-fest-t">{fest.name}</span>
      <span className="sk-fest-l">
        <span>{fest.line}</span>
        <span className="sk-fest-cta">
          {cta}
          <Icon name="arrow-right" className="sk-i14" />
        </span>
      </span>
    </button>
  );
}

/** The phone's tab bar as a built-in skin draws it: the venue's own nav at the foot of the page, the same tabs. */
export function TabBar({ nav, label }: { nav: { id?: string; go: () => void; cur?: "page"; icon: string; label: string }[]; label: string }): ReactNode {
  return (
    <nav aria-label={label} className="sk-tabs">
      {nav.map((n, i) => (
        <Fragment key={n.id ?? i}>
          <button className="sk-tab" onClick={n.go} aria-current={n.cur}>
            <Icon name={n.icon} className="sk-i22" />
            <span>{n.label}</span>
          </button>
        </Fragment>
      ))}
    </nav>
  );
}
