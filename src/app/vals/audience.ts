/**
 * The audience site's values: the header and its nav, What's on (the hero,
 * the filters, the lists, the festival band, the calendar), the footer, the
 * page nobody found — and, from `event.ts` and `account.ts`, the show's page,
 * the ticket panel, checkout and the buyer's own pages.
 */
import type { TypeLeft } from "../../data/wire.ts";
import { tr } from "../../i18n/tr.ts";
import { appName } from "../../i18n/ambient.ts";
import { drawnScreen, gateNow } from "../gate.ts";
import { poster, wave, type Poster } from "../art.ts";
import { accentFor } from "../brand.ts";
import { lookNow } from "../skinPreview.ts";
import { announcementOf, contactLinesOf, footerLinksOf, ownerThemeOf, shownSections } from "../theme.ts";
import { aboutRoute, routeOf, showRoute } from "../../view/skin/routes.ts";
import { PAGES_PREFIX } from "../../surface-nav.ts";
import type { Availability, DateParts, ShowItem, ShowState, SlotProps } from "../../view/skin/props.ts";
import { day0, dayKey, dayOf, dur, fD, fMonth, fT, fWd, fMon, money, sameDay } from "../fmt.ts";
import type { WaveApp } from "../wave.ts";
import { typeState, type Show, type TypeState, type World } from "../world.ts";
import type { V } from "./base.ts";
import { accountVals } from "./account.ts";
import { bandLinks, isLegalPage } from "../legal.ts";
import { legalPageVals } from "./legalPages.ts";
import { eventVals } from "./event.ts";
import { reviewVals } from "./reviews.ts";

const DAY = 86_400_000;

/** A show's chip on a card: its words, icon and tone. */
export interface Status {
  txt: string;
  k: "pos" | "warn" | "danger" | "info" | "accent" | "muted";
  icon: string;
}

/** A show's status, with the word a look may compare it by (`ShowItem.status.state`). */
export interface ShowStatus extends Status {
  state: ShowState;
}

export const stStyle = (k: Status["k"]): string => {
  const m = {
    pos: ["var(--pos)", "var(--pos-soft)"],
    warn: ["var(--warn)", "var(--warn-soft)"],
    danger: ["var(--danger)", "var(--danger-soft)"],
    info: ["var(--info)", "var(--info-soft)"],
    accent: ["var(--accent)", "var(--accent-soft)"],
    muted: ["var(--fg-muted)", "var(--surface-3)"],
  }[k];
  return `display:inline-flex; align-items:center; gap:5px; min-height:28px; padding:0 11px; border-radius:var(--radius-chip); background:${m[1]}; color:${m[0]}; font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-heavy); white-space:nowrap; justify-self:start;`;
};

/** The age as the chip says it; `long` adds what the door will ask. */
export function ageWords(age: string, long = false): string {
  switch (age) {
    case "18":
      return long ? tr("18+ — bring photo ID") : tr("18+");
    case "16":
      return tr("16+");
    case "14_adult":
      return tr("14+ with an adult");
    default:
      return tr("All ages");
  }
}

/** What the page knows of a show at this moment: its types' states and counts, as Adminium answered. */
export interface Reading {
  show: Show;
  left: Map<number, TypeLeft> | undefined;
  states: TypeState[];
  past: boolean;
}

export function reading(app: WaveApp, show: Show): Reading {
  const left = app.left(show);
  const past = app.now > show.curfew;
  /*
   * No answer at all about what is left — still on its way, or refused (the
   * read limit): nothing is offered. A type's own sales window used to stand
   * in, so a sold-out show read "available" and offered its tickets, which the
   * hold then refused.
   */
  if (left === undefined && !show.cancelled && !past) return { show, left, states: show.types.map(() => "checking" as const), past };
  return { show, left, states: show.types.map((t) => typeState(show, t, left?.get(t.id), app.now)), past };
}

/** The lowest count Adminium said is left (it says one only when little is), or null. */
export function lowest(r: Reading): number | null {
  const counts = r.show.types.map((t, i) => (r.states[i] === "on" ? r.left?.get(t.id)?.left : undefined)).filter((n): n is number => typeof n === "number");
  return counts.length > 0 ? Math.min(...counts) : null;
}

export function status(_app: WaveApp, w: World, r: Reading): ShowStatus {
  const ev = r.show;
  if (ev.cancelled) return { txt: tr("Called off"), k: "danger", icon: "circle-x", state: "cancelled" };
  if (r.past) return { txt: tr("This one's happened"), k: "muted", icon: "history", state: "past" };
  if (ev.was !== null) return { txt: tr("Postponed from {date}", { date: fD(ev.was) }), k: "warn", icon: "calendar-clock", state: "postponed" };
  const st = r.states;
  if (st.length > 0 && st.every((x) => x === "checking")) return { txt: tr("Checking what's left"), k: "muted", icon: "clock", state: "checking" };
  if (st.length > 0 && st.every((x) => x === "soldout")) {
    return w.settings.waitlistOn && ev.waitlistOn
      ? { txt: tr("Sold out — join the waitlist"), k: "danger", icon: "ban", state: "waitlist" }
      : { txt: tr("Sold out"), k: "danger", icon: "ban", state: "sold-out" };
  }
  if (st.length > 0 && st.every((x) => x === "soon" || x === "soldout")) {
    const opens = Math.min(...ev.types.filter((_, i) => st[i] === "soon").map((t) => t.salesStart ?? ev.onSaleAt ?? Infinity));
    return { txt: tr("On sale {date} {time}", { date: fD(opens), time: fT(opens) }), k: "info", icon: "clock", state: "soon" };
  }
  if (st.length > 0 && st.every((x) => x === "ended" || x === "stopped" || x === "soldout")) {
    // Pay at the door only when some type takes the door's money.
    return ev.types.some((t) => t.payDoor && t.price > 0)
      ? { txt: tr("Pay at the door"), k: "info", icon: "door-open", state: "at-the-door" }
      : { txt: tr("Sales closed"), k: "muted", icon: "ban", state: "closed" };
  }
  if (ev.types.length > 0 && ev.types.every((t) => t.price === 0)) return { txt: tr("Just register"), k: "accent", icon: "pen-line", state: "free" };
  const low = lowest(r);
  if (low !== null) return { txt: tr("{n} left", { n: low }), k: "warn", icon: "gauge", state: "few-left" };
  return { txt: tr("On sale"), k: "pos", icon: "ticket", state: "on-sale" };
}

export function priceFrom(show: Show): string {
  const prices = show.types.map((t) => t.price);
  if (prices.length === 0 || prices.every((p) => p === 0)) return tr("No charge");
  return tr("from {price}", { price: money(Math.min(...prices.filter((p) => p > 0))) });
}

export function posterOf(app: WaveApp, show: Show): Poster {
  return poster(show.name, show.short, show.posterStyle, app.light(), show.posterHue);
}

/** The show's line of acts or words under its name. */
export const supportTxt = (show: Show): string => (show.support === null ? "" : tr("with {support}", { support: show.support }));

/** A show's date in the parts a slot is given (`DateParts`), each a figure. */
export const dateParts = (show: Show): DateParts => ({
  dow: fWd(show.start),
  day: dayOf(show.start)?.d.toString().padStart(2, "0") ?? "",
  month: fMon(show.start),
  line: `${fD(show.start)} · ${fT(show.start)}`,
  short: fD(show.start).toUpperCase(),
  time: fT(show.start),
});

/** A show as a card's slot is given it (`../../view/skin/props.ts`): words, figures and its page, nothing else. */
export function showItem(show: Show, st: ShowStatus, countdown: string | null = null): ShowItem {
  return {
    name: show.name,
    to: showRoute(show.id),
    date: dateParts(show),
    support: show.support ?? "",
    room: show.room?.name ?? "",
    age: ageWords(show.age),
    price: show.cancelled ? "" : priceFrom(show),
    status: { tone: st.k, icon: st.icon, label: st.txt, state: st.state },
    countdown,
    picture: null,
  };
}

/** A show's page at its "About the night": the page opens, then the section is scrolled to and takes focus. */
function openAbout(app: WaveApp, id: Show["id"]): void {
  app.openShow(id);
  setTimeout(() => {
    const h = document.querySelector<HTMLElement>("#about h2");
    if (h !== null) {
      h.setAttribute("tabindex", "-1");
      h.scrollIntoView({ block: "start" });
      h.focus({ preventScroll: true });
    }
  }, 80);
}

/**
 * Follow a slot's route id (`../../view/skin/routes.ts`) with the page's own navigation: What's on, the festival,
 * My tickets, a show's page (at "About the night" too), one of the venue's pages or the venue sheet's sections.
 * Anything else goes nowhere.
 */
export function followRoute(app: WaveApp, w: World | null, to: string): void {
  const move = routeOf(to);
  if (move === null) return;
  switch (move.kind) {
    case "home":
      app.go("home");
      return;
    case "festival": {
      const fest = w === null ? null : nextFestival(app, w);
      if (fest !== null) app.openShow(fest.id);
      return;
    }
    case "tickets":
      if (w?.settings.accountsOn === true) app.goTickets();
      return;
    case "show": {
      const show = w?.shows.find((e) => String(e.id) === move.id);
      if (show === undefined) return;
      if (move.about) openAbout(app, show.id);
      else app.openShow(show.id);
      return;
    }
    case "venue":
      app.openSheet("venue", { sec: move.sec });
      return;
    case "legal":
      app.openLegal(move.page);
      return;
    case "cancel":
      app.withdraw.open();
      return;
    case "page":
      app.go("page", { page: move.address });
      return;
    case "reviews":
      if (w?.settings.reviewsPublic === true) app.go("reviews");
      return;
  }
}

/**
 * The address under the site's mount a slot's route id opens, for a skin's link opened in a new tab or copied: What's
 * on at the mount itself, My tickets at its own (while the venue keeps accounts), a show's page and its "About the
 * night" at the show's own (`events/<slug>`), the festival at the next festival's, one of the venue's pages at its
 * own (`pages/<address>`; the page itself says when there is none there); the venue sheet's sections have no address
 * of their own, so What's on's (the sheet opens over it). Null for a route the page cannot open now.
 */
export function routePath(w: World | null, fest: Show | null, to: string): string | null {
  const move = routeOf(to);
  if (move === null) return null;
  switch (move.kind) {
    case "home":
    case "venue":
      return "";
    case "tickets":
      return w?.settings.accountsOn === true ? "my-tickets" : null;
    case "festival":
      return fest === null ? null : `events/${fest.slug}`;
    case "show": {
      const show = w?.shows.find((e) => String(e.id) === move.id);
      return show === undefined ? null : `events/${show.slug}`;
    }
    case "legal":
      return `legal/${move.page}`;
    case "cancel":
      return "cancel";
    case "page":
      return `${PAGES_PREFIX}/${move.address}`;
    case "reviews":
      return w?.settings.reviewsPublic === true ? "reviews" : null;
  }
}

export function evCard(app: WaveApp, w: World, show: Show): V {
  const r = reading(app, show);
  const st = status(app, w, r);
  return {
    item: showItem(show, st),
    id: show.id,
    name: show.name,
    supportTxt: show.support ?? "",
    room: show.room?.name ?? "",
    age: ageWords(show.age),
    // A cancelled show's card names no price.
    price: show.cancelled ? "" : priceFrom(show),
    dow: fWd(show.start),
    dnum: dayOf(show.start)?.d.toString().padStart(2, "0") ?? "",
    mon: fMon(show.start),
    date: `${fD(show.start)} · ${fT(show.start)}`,
    p: posterOf(app, show),
    status: st.txt,
    statusIcon: st.icon,
    statusStyle: stStyle(st.k) + (app.narrow() ? "grid-column:3;" : ""),
    open: () => app.openShow(show.id),
  };
}

function matches(app: WaveApp, show: Show): boolean {
  const s = app.state;
  if (s.room !== "all" && show.room?.id !== s.room && show.room?.kind !== "both") return false;
  switch (s.filter) {
    case "all":
      return true;
    case "free":
      return show.types.length > 0 && show.types.every((t) => t.price === 0);
    case "allages":
      return show.age === "all";
    case "gig":
      return show.kind === "gig" || show.kind === "festival";
    default:
      return show.kind === s.filter;
  }
}

/** The next published festival still to come (the Festival tab and band open it). */
export function nextFestival(app: WaveApp, w: World): Show | null {
  return w.shows.find((e) => e.festival && !e.cancelled && app.now <= e.curfew) ?? null;
}

/** Tonight's show, or the next one not called off or moved: the home page's hero, and the footer's "Next up". */
function nextShow(app: WaveApp, w: World): Show | null {
  const n = app.now;
  const live = w.shows.filter((e) => !e.festival && n <= e.curfew);
  return live.find((e) => sameDay(e.start, n) && !e.cancelled) ?? live.filter((e) => !e.cancelled && e.was === null)[0] ?? null;
}

function homeVals(app: WaveApp, w: World): V {
  const s = app.state;
  const n = app.now;
  const nar = app.narrow();
  const live = w.shows.filter((e) => !e.festival && n <= e.curfew);
  const tonight = nextShow(app, w);
  const out: V = {};
  if (tonight !== null) {
    const r = reading(app, tonight);
    const hp = posterOf(app, tonight);
    const doorsIn =
      n < tonight.doors
        ? sameDay(tonight.start, n)
          ? tr("Doors in {span}", { span: dur(tonight.doors - n) })
          : tr("In {span}", { span: dur(tonight.doors - n) })
        : n < tonight.curfew
          ? tr("Doors are open")
          : tr("Finished");
    const avail = tonight.types
      .map((t, i) => {
        const st = r.states[i];
        const l = r.left?.get(t.id)?.left;
        const low = st === "on" && typeof l === "number";
        const txt =
          st === "soldout" ? tr("sold out") : st === "soon" ? tr("on sale {date}", { date: fD(t.salesStart ?? tonight.onSaleAt) }) : st === "ended" ? tr("at the door") : low ? tr("{n} left", { n: l }) : tr("available");
        const col = st === "soldout" ? "var(--danger)" : low ? "var(--warn)" : "var(--fg)";
        const tone: Availability["tone"] = st === "soldout" ? "danger" : low ? "warn" : "fg";
        return { id: t.id, name: t.short, txt, tone, style: `color:${col}; font-weight:var(--weight-heavy); font-family:var(--font-mono);`, sold: st === "soldout" };
      })
      .sort((a, b) => Number(a.sold) - Number(b.sold));
    const pace = paceOf(app, r, 520);
    out["hero"] = {
      name: tonight.name,
      supportTxt: supportTxt(tonight),
      when: tr("{date} · Doors {doors} · on stage {start}", { date: fD(tonight.start), doors: fT(tonight.doors), start: fT(tonight.start) }),
      room: tonight.room?.name ?? "",
      age: ageWords(tonight.age),
      eyebrow: sameDay(tonight.start, n) ? tr("Tonight") : tr("Next up"),
      doorsIn,
      avail,
      paceOn: pace.on,
      pace: pace.src,
      paceAlt: pace.alt,
      p: hp,
      wash: hp.wash,
      dateShort: fD(tonight.start).toUpperCase(),
      posterLabel: tr("Poster for {name}", { name: tonight.name }),
      open: () => app.openShow(tonight.id),
      about: () => openAbout(app, tonight.id),
    };
  }
  out["heroOn"] = tonight !== null;
  if (tonight !== null) {
    const h = out["hero"] as { eyebrow: string; doorsIn: string; when: string; room: string; age: string; avail: { name: string; txt: string; tone: Availability["tone"] }[] };
    out["slotHero"] = {
      title: tonight.name,
      eyebrow: h.eyebrow,
      doorsIn: h.doorsIn,
      support: supportTxt(tonight),
      when: h.when,
      date: dateParts(tonight),
      room: h.room,
      age: h.age,
      availability: h.avail.map((a) => ({ name: a.name, text: a.txt, tone: a.tone })),
      cta: { label: tr("Get tickets"), to: showRoute(tonight.id) },
      about: { label: tr("About the night"), to: aboutRoute(tonight.id) },
      picture: null,
    } satisfies Omit<SlotProps["home.hero"], "t">;
  }
  const pool = live.filter((e) => e.id !== tonight?.id && matches(app, e));
  const soonL = pool.filter((e) => {
    const r = reading(app, e);
    return r.states.length > 0 && r.states.every((x) => x === "soon");
  });
  // Just announced: published within the last 14 days, on sale, not "soon".
  const annL = pool.filter((e) => !soonL.includes(e) && e.publishedAt !== null && n - e.publishedAt <= 14 * DAY && n >= e.publishedAt);
  const rest = pool.filter((e) => !soonL.includes(e) && !annL.includes(e)).sort((a, b) => a.start - b.start);
  const cut = day0(n, 7);
  const week = rest.filter((e) => e.start < cut).map((e) => evCard(app, w, e));
  const coming = rest.filter((e) => e.start >= cut).map((e) => evCard(app, w, e));
  const fest = nextFestival(app, w);
  const festBand = fest !== null && matches(app, fest);
  const chip = (on: boolean) =>
    `display:inline-flex; align-items:center; min-height:36px; padding:0 14px; border-radius:var(--radius-chip); white-space:nowrap; font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-bold); border:1px solid ${on ? "var(--fg)" : "var(--border-control)"}; background:${on ? "var(--fg)" : "var(--surface)"}; color:${on ? "var(--bg)" : "var(--fg-muted)"};`;
  const seg = (on: boolean) =>
    `display:inline-flex; align-items:center; gap:6px; min-height:32px; padding:0 12px; border-radius:calc(var(--radius-control) - 3px); border:0; cursor:pointer; font-size:var(--text-sm); font-weight:var(--weight-bold); background:${on ? "var(--surface)" : "transparent"}; color:${on ? "var(--fg)" : "var(--fg-muted)"}; box-shadow:${on ? "var(--wv-seg-shadow)" : "none"};`;
  const filters = (
    [
      ["all", tr("All")],
      ["gig", tr("Gigs")],
      ["club", tr("Club nights")],
      ["comedy", tr("Comedy")],
      ["talks", tr("Talks & workshops")],
      ["allages", tr("All ages")],
      ["free", tr("No charge")],
    ] as const
  ).map(([id, label]) => ({ id, label, on: s.filter === id, pressed: s.filter === id ? "true" : "false", style: chip(s.filter === id), go: () => app.setState({ filter: id }) }));
  const roomList = w.rooms.filter((r) => r.kind === "room");
  const rooms = [{ id: "all" as const, label: tr("All rooms") }, ...roomList.map((r) => ({ id: r.id, label: r.name }))].map(({ id, label }) => ({
    id,
    label,
    on: s.room === id,
    pressed: s.room === id ? "true" : "false",
    style: seg(s.room === id),
    go: () => app.setState({ room: id }),
  }));
  const views = (
    [
      ["list", tr("List"), "list"],
      ["cal", tr("Calendar"), "calendar-days"],
    ] as const
  ).map(([id, label, icon]) => ({ id, label, icon, on: s.view === id, pressed: s.view === id ? "true" : "false", style: seg(s.view === id), go: () => app.setState({ view: id }) }));

  // The calendar: the months that have shows (not past), today ringed, past days dimmed.
  const months: string[] = [];
  for (const e of w.shows) {
    if (n > e.curfew) continue;
    for (const t of [e.start, ...e.days.map((d) => d.doors)]) {
      const d = dayOf(t);
      if (d === null) continue;
      const key = dayKey(d).slice(0, 7);
      if (!months.includes(key)) months.push(key);
    }
  }
  months.sort();
  const m = s.calM !== null && months.includes(s.calM) ? s.calM : (months[0] ?? dayKey(dayOf(n)!).slice(0, 7));
  const mi = months.indexOf(m);
  const [yy, mm] = m.split("-").map(Number) as [number, number];
  const firstUtc = Date.UTC(yy, mm - 1, 1);
  const lead = (new Date(firstUtc).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const today = dayOf(n)!;
  const cells: V[] = [];
  for (let i = 0; i < lead; i += 1) cells.push({ k: `b${String(i)}`, num: "", evs: [], off: true, blank: true, label: "", style: `min-height:${nar ? "54px" : "92px"}; border:0; background:transparent;`, open: null });
  for (let d = 1; d <= days; d += 1) {
    const key = `${m}-${String(d).padStart(2, "0")}`;
    const evs = w.shows.filter((e) => matches(app, e) && (e.days.length > 0 ? e.days.some((x) => dayKey(dayOf(x.doors)!) === key) : dayKey(dayOf(e.start)!) === key));
    const past = key < dayKey(today);
    const isToday = key === dayKey(today);
    const at = Date.UTC(yy, mm - 1, d, 12);
    cells.push({
      k: `d${String(d)}`,
      num: d,
      off: evs.length === 0,
      blank: false,
      today: isToday,
      label: `${fD(at)}${evs.length > 0 ? `: ${evs.map((e) => e.name).join(", ")}` : ""}`,
      evs: evs.map((e) => ({ id: e.id, name: e.short, dot: posterOf(app, e).dot })),
      open: evs.length > 1 ? () => app.openSheet("dayPick", { day: at, evs: evs.map((e) => e.id) }) : evs.length === 1 ? () => app.openShow(evs[0]!.id) : null,
      style: `display:flex; flex-direction:column; align-items:flex-start; gap:6px; min-height:${nar ? "54px" : "92px"}; padding:8px; border-radius:var(--radius-control); text-align:start; cursor:${evs.length > 0 ? "pointer" : "default"}; color:${past ? "var(--fg-subtle)" : "var(--fg)"}; border:${isToday ? "2px solid var(--accent)" : "1px solid var(--border)"}; background:${evs.length > 0 ? "var(--surface)" : "transparent"};`,
    });
  }
  const heads = [1, 2, 3, 4, 5, 6, 0].map((wd) => fWd(Date.UTC(2026, 5, 7 + wd, 12)));
  // One tab stop in the grid: today, else the first day with a show, else the first day.
  const days1 = cells.filter((c) => c["blank"] !== true);
  const stop = days1.find((c) => c["today"] === true) ?? days1.find((c) => c["off"] !== true) ?? days1[0];
  for (const c of days1) c["tab"] = c === stop ? 0 : -1;
  const weeks: V[] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push({ k: `w${String(i / 7)}`, cells: cells.slice(i, i + 7) });
  const cal = {
    weeks,
    title: fMonth(Date.UTC(yy, mm - 1, 15, 12)),
    heads,
    cells,
    prevOff: mi <= 0,
    nextOff: mi >= months.length - 1,
    prev: () => app.setState({ calM: months[Math.max(0, mi - 1)] ?? m }),
    next: () => app.setState({ calM: months[Math.min(months.length - 1, mi + 1)] ?? m }),
  };
  const soon = soonL.map((e) => {
    const c = evCard(app, w, e);
    const opens = Math.min(...e.types.map((t) => t.salesStart ?? e.onSaleAt ?? Infinity));
    c["countdown"] = tr("in {span}", { span: dur(opens - n) });
    c["item"] = { ...(c["item"] as ShowItem), countdown: c["countdown"] as string };
    // "Remind me" (the card's `remind` host): only a show about to go on sale offers it.
    c["remind"] = () => app.openSheet("remind", { ev: e.id, email: "", done: false, err: null });
    return c;
  });
  const fp = fest === null ? null : posterOf(app, fest);
  out["fest"] = fest === null ? { p: fp } : festBandVals(fest, fp!);
  const announced = annL.map((e) => evCard(app, w, e));
  const itemsOf = (cards: V[]) => cards.map((c) => c["item"] as ShowItem);
  const weekRange = `${fD(n)} – ${fD(cut - DAY)}`;
  const localTime = tr("All times are {venue}'s local time", { venue: w.settings.venueName });
  // The lists' slots (`../../view/skin/props.ts`): each list's cards and the line beside its title.
  out["slotWeek"] = { items: itemsOf(week), aside: weekRange } satisfies Omit<SlotProps["home.week"], "t">;
  out["slotSoon"] = { items: itemsOf(soon), aside: "" } satisfies Omit<SlotProps["home.soon"], "t">;
  out["slotComing"] = { items: itemsOf(coming), aside: localTime } satisfies Omit<SlotProps["home.coming"], "t">;
  out["slotAnnounced"] = { items: itemsOf(announced), aside: "" } satisfies Omit<SlotProps["home.announced"], "t">;
  return Object.assign(out, {
    week,
    coming,
    soon,
    announced,
    festBand,
    filters,
    rooms,
    views,
    listView: s.view === "list",
    calView: s.view === "cal",
    cal,
    emptyList: week.length === 0 && coming.length === 0 && soonL.length === 0 && annL.length === 0 && !festBand,
    weekRange,
    localTime,
    clearFilters: () => app.setState({ filter: "all", room: "all" }),
    goFest: () => (fest === null ? undefined : app.openShow(fest.id)),
    festCta: w.settings.timetableOn && fest?.setsPublished === true ? tr("See the timetable") : tr("See the passes"),
  });
}

/** The festival band: its dates, rooms, acts and the passes' prices, from its own rows. */
function festBandVals(fest: Show, p: Poster): V {
  const first = fest.days[0]?.doors ?? fest.doors;
  const last = fest.days[fest.days.length - 1]?.doors ?? fest.doors;
  const passes = fest.types.filter((t) => t.admits.length > 1).map((t) => t.price);
  const dayTypes = fest.types.filter((t) => t.admits.length === 1).map((t) => t.price);
  const bits = [tr("{n} acts across two rooms", { n: fest.acts.length })];
  if (passes.length > 0) bits.push(tr("Weekend pass {price}", { price: money(Math.min(...passes)) }));
  if (dayTypes.length > 0) bits.push(tr("Day tickets {price}", { price: money(Math.min(...dayTypes)) }));
  return {
    p,
    name: fest.name,
    eyebrow: tr("Festival · {from} – {to} · both rooms", { from: fD(first), to: fD(last) }),
    line: bits.join(" · "),
  };
}

export function paceOf(app: WaveApp, r: Reading, width: number): { on: boolean; src: string; alt: string; left: number | null } {
  // Adminium says a count only when little is left: the line is drawn only then (or flat, when sold out).
  const onTypes = r.show.types.filter((_, i) => r.states[i] === "on");
  const counts = onTypes.map((t) => r.left?.get(t.id)?.left);
  const all = counts.length > 0 && counts.every((c) => typeof c === "number");
  const soldOut = r.states.length > 0 && r.states.every((x) => x === "soldout");
  const accent = accentFor(ownerThemeOf(lookNow(app.world()?.settings.look)), app.light());
  if (soldOut) return { on: true, src: wave(width, 24, () => 0.05, r.show.id, accent, 1.6), alt: tr("Sold out: the line is flat."), left: 0 };
  if (!all) return { on: false, src: "", alt: "", left: null };
  const left = (counts as number[]).reduce((a, b) => a + b, 0);
  const cap = onTypes.reduce((a, t) => a + (t.capacity ?? 0), 0);
  const fr = cap > 0 ? left / cap : 0.1;
  return {
    on: true,
    src: wave(width, 24, () => Math.max(0.05, Math.min(1, fr * 2.2)), r.show.id, accent, 1.6),
    alt: cap > 0 ? tr("{pct}% of tickets left", { pct: Math.round(fr * 100) }) : tr("{n} left", { n: left }),
    left,
  };
}

/** Every nested bag the audience's screens read, closed: what they draw while nothing has answered yet. */
const CLOSED: V = {
  hero: { avail: [], p: {} },
  heroOn: false,
  pl: { on: false, facts: [], good: [], faq: [], acts: [], setBars: [], others: [], p: {} },
  pn: { rows: [] },
  tt: { on: false, days: [], hours: [], main: [], annex: [], mine: [], columns: [] },
  cal: { heads: [], cells: [] },
  fest: { p: {} },
  filters: [],
  rooms: [],
  views: [],
  week: [],
  coming: [],
  soon: [],
  announced: [],
  venueFacts: [],
};

/** A header nav entry's look, the one on screen marked. */
const navStyle = (on: boolean): string =>
  `height:38px; padding:0 12px; border:0; border-radius:calc(var(--radius-control) - 2px); font-size:var(--text-md); font-weight:var(--weight-bold); background:${on ? "var(--surface-2)" : "transparent"}; color:${on ? "var(--fg)" : "var(--fg-muted)"};`;

export function audienceVals(app: WaveApp, v: V): V {
  const s = app.state;
  const w = app.world();
  const out: V = { ...CLOSED, ...accountVals(app, w, v) };
  const scr: Record<string, boolean> = {};
  for (const k of ["home", "event", "festival", "checkout", "going", "signin", "tickets", "friend", "offer", "confirm", "legal", "cancel", "page", "reviews", "review", "gate", "404"]) scr[k] = false;
  // Behind a customer surface's gate (`../gate.ts`): the screen asked for where it is open past the gate, else the
  // gate's own screen (behind the sign-in gate, the venue's sign-in). An order on screen by its own link stays open.
  const gate = gateNow();
  const want = drawnScreen(s.scr, gate, s.going?.via === "link");
  const fest = w === null || gate !== null ? null : nextFestival(app, w);
  const show = w === null ? null : s.evId !== null ? (w.byId.get(s.evId) ?? null) : s.pendingSlug !== null ? (w.bySlug.get(s.pendingSlug) ?? null) : null;
  if (w !== null && !(v["loading"] as boolean)) {
    if (want === "event") {
      if (show === null) scr["404"] = true;
      else if (show.festival) scr["festival"] = true;
      else scr["event"] = true;
      // The surface asks for a sign-in whatever the venue's own switch: its sign-in is drawn.
    } else if ((want === "signin" || want === "tickets") && !w.settings.accountsOn && gate === null) scr["404"] = true;
    // A legal page the venue has not written says so; a page that is none is the page nobody found.
    else if (want === "legal" && !isLegalPage(s.page)) scr["404"] = true;
    // The reviews page, only while the venue shows its reviews.
    else if (want === "reviews" && !w.settings.reviewsPublic) scr["404"] = true;
    else scr[want] = true;
  }
  out["scr"] = scr;
  // The screen drawn, by the router's name (the festival is a show's page, `event`), for a skin's provider: free or a
  // rules screen (`../../view/skin/kit.tsx`). While the venue loads, the screen asked for.
  out["view"] = scr["festival"] === true ? "event" : (Object.keys(scr).find((k) => scr[k] === true) ?? s.scr);
  const accountsOn = w?.settings.accountsOn ?? false;
  const cur = s.scr === "event" ? (show?.festival === true ? "festival" : "home") : s.scr;
  // Behind a gate the site names none of its places: only what is open past it is drawn.
  const navDef: [string, string, string, () => void][] = gate !== null ? [] : [["home", tr("What's on"), "calendar-days", () => app.go("home")]];
  if (fest !== null) navDef.push(["festival", tr("Festival"), "tent", () => app.openShow(fest.id)]);
  if (accountsOn && gate === null) navDef.push(["tickets", tr("My tickets"), "wallet", () => app.goTickets()]);
  out["nav"] = navDef.map(([id, label, icon, go]) => ({
    id,
    label,
    icon,
    cur: cur === id ? "page" : undefined,
    go,
    style: navStyle(cur === id),
    tabStyle: `display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; border:0; background:transparent; cursor:pointer; font-size:var(--text-2xs); font-weight:var(--weight-heavy); color:${cur === id ? "var(--accent)" : "var(--fg-subtle)"};`,
  }));
  out["navCols"] = `repeat(${String(Math.max(1, navDef.length))},1fr)`;
  // A page of the venue's in the header's nav (after its places): the same button, the page on screen marked.
  out["navStyle"] = navStyle;
  out["goHome"] = () => app.go("home");
  const signed = app.signedIn();
  // Behind a gate the header offers no account: the gate's own screen says who is signed in and how to get in.
  out["showSignIn"] = accountsOn && signed === null && gate === null;
  out["signedIn"] = signed !== null && gate === null;
  out["signInLabel"] = tr("Sign in");
  out["goSignIn"] = () => app.goSignIn();
  out["acctOpen"] = s.acctOpen;
  out["initials"] = signed === null ? "" : (v["initialsOf"] as (x: string) => string)(signed.name ?? signed.email);
  out["avatarStyle"] = `width:36px; height:36px; border-radius:50%; border:0; background:${signed === null ? "var(--surface-3)" : (v["avatarOf"] as (x: string) => string)(signed.email)}; color:var(--fg); font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-heavy); display:flex; align-items:center; justify-content:center;`;
  out["toggleAcct"] = () => {
    app.remember();
    app.setState({ acctOpen: !s.acctOpen });
  };
  // The footer and the venue sheet.
  out["venueGetting"] = () => app.openSheet("venue", { sec: "getting" });
  out["venueAccess"] = () => app.openSheet("venue", { sec: "access" });
  out["venuePolicies"] = () => app.openSheet("venue", { sec: "policies" });
  out["venueName"] = w?.settings.venueName ?? "";
  out["venueAddress"] = w?.settings.address ?? "";
  out["venueRooms"] = (w?.rooms ?? []).filter((r) => r.kind === "room").map((r) => r.name).join(" · ");
  out["contactEmail"] = w?.settings.contactEmail ?? "";
  out["contactHref"] = `mailto:${w?.settings.contactEmail ?? ""}`;
  out["copyright"] = `© ${String(dayOf(app.now)?.y ?? "")} ${w?.settings.venueName ?? ""}`;
  // The venue's live Landing pages, named after its own places in the nav (a wide page) and at the end of the footer's
  // links, and the page on screen among them (`../../view/OwnerPage.tsx`).
  const landing = app.landingList() ?? [];
  out["landing"] = landing;
  // The gate the site is behind, for the parts that name nothing it keeps shut (the pages from a worn skin too).
  out["gate"] = gate;
  out["pageOn"] = s.scr === "page" ? s.page : null;
  // The chrome's slots (`../../view/skin/props.ts`), and where a slot's link goes.
  out["goRoute"] = (to: string) => followRoute(app, w, to);
  out["routePath"] = (to: string) => routePath(w, fest, to);
  // The owner's own look (`../brand.ts`): the logo beside the name and the line under it, each where the owner set one;
  // the line, the announcement, the footer's own lines and What's on's sections as the row keeps them, or a Skin
  // preview's unsaved values over it while this tab is one (`../skinPreview.ts`).
  const look = lookNow(w?.settings.look);
  const logo = w?.settings.logo ?? null;
  const taglineTyped = typeof look["tagline"] === "string" ? look["tagline"].trim() : "";
  const tagline = taglineTyped === "" ? null : taglineTyped;
  out["slotHeader"] = { brand: { name: out["venueName"] as string, logo: logo === null ? null : { url: logo, alt: out["venueName"] as string }, tagline } } satisfies Omit<SlotProps["header"], "t">;
  const next = w === null ? null : nextShow(app, w);
  out["slotFooter"] = {
    brand: { name: out["venueName"] as string, tagline },
    address: out["venueAddress"] as string,
    rooms: out["venueRooms"] as string,
    contact: { email: out["contactEmail"] as string, href: out["contactHref"] as string },
    // Behind a gate the footer links nothing it keeps shut (the legal band stays).
    links:
      gate !== null
        ? []
        : [
            { label: tr("Getting there"), to: "getting-there" },
            { label: tr("Accessibility"), to: "accessibility" },
            { label: tr("Policies"), to: "policies" },
          ],
    line: out["copyright"] as string,
    // The legal band's links, read-only: the pages the venue has written, then the withdrawal pair where it applies.
    legal: bandLinks(w).map((link) => ({ label: link.label, to: link.to })),
    next: next === null || gate !== null ? null : { name: next.name, date: dateParts(next).line, to: showRoute(next.id) },
    // The owner's own lines, in place of the © line, and the venue's pages elsewhere (the Skin pane).
    lines: contactLinesOf(look["footer_contact"]),
    social: footerLinksOf(look["footer_links"]).map((l) => ({ label: l.network, to: l.to })),
  } satisfies Omit<SlotProps["footer"], "t">;
  // The owner's one line above the header, while it is on and written: a link to a page the site can't open now (no
  // festival listed) is left out, its words too.
  const ann = announcementOf(look);
  const annLink = ann?.link ?? null;
  const annPage = annLink === null ? null : routeOf(annLink.to);
  const annOpen =
    annLink !== null &&
    (/^(https|mailto):/i.test(annLink.to) || (annPage?.kind === "page" ? landing.some((p) => p.address === annPage.address) : routePath(w, fest, annLink.to) !== null));
  // Behind a gate no announcement: its line and its link speak of a site the visitor cannot open.
  out["slotAnnouncement"] = ann === null || gate !== null ? null : ({ text: ann.text, link: annOpen ? annLink : null } satisfies Omit<SlotProps["announcement"], "t">);
  // What's on's sections in the owner's order: the lists before the hero, the hero (or, hidden, the venue's name as
  // the page's heading for a reader), the lists after it. The venue's own order is the page as it always was.
  const sections = shownSections(look["home_sections"]);
  const heroAt = sections.indexOf("hero");
  out["homeHero"] = heroAt !== -1;
  out["homeBefore"] = heroAt === -1 ? [] : sections.slice(0, heroAt);
  out["homeAfter"] = heroAt === -1 ? sections : sections.slice(heroAt + 1);
  // One of the venue's pages (`/pages/<address>`): its Landing page as read (undefined while it is read, null for none).
  out["pg"] = { on: scr["page"], address: s.page ?? "", read: scr["page"] === true && s.page !== null ? app.landingPage(s.page) : null };
  // The page nobody found.
  out["nf"] = {
    on: scr["404"],
    code: "404",
    head: tr("This page doesn't exist"),
    txt: tr("The link might be old, or mistyped."),
  };
  // The customer surface's gate: closed, or for invited guests only; behind the sign-in gate, the sign-in says why.
  Object.assign(out, gateVals(app, w, gate));
  // The legal band after the footer, a legal page, "Cancel a contract" (`legalPages.ts`).
  Object.assign(out, legalPageVals(app, w));
  // The reviews: the blocks, the reviews page and a review e-mail's page (`reviews.ts`).
  Object.assign(out, reviewVals(app, w));
  if (w === null) return out;
  Object.assign(out, homeVals(app, w));
  Object.assign(out, eventVals(app, w, show, v));
  return out;
}


/** A plain address, as a mailto: link takes one. */
const MAILABLE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/**
 * The gate's own screen (`../gate.ts`): closed ("This site is closed", the legal pages still open) or, signed in on a
 * surface for invited guests with an address its list does not have, who that is, a way to write to the venue and to
 * sign in with another address; and the word of why above the venue's sign-in behind the sign-in gate. In the venue's
 * name (its settings are open on every surface), or the app's own where the install serves none.
 */
function gateVals(app: WaveApp, w: World | null, gate: ReturnType<typeof gateNow>): V {
  const venue = w?.settings.venueName || appName() || "";
  const email = w?.settings.contactEmail ?? "";
  const who = app.buyer.outsider;
  return {
    gt: {
      closed: gate === "closed",
      icon: gate === "closed" ? "door-closed" : "lock",
      head: gate === "closed" ? tr("This site is closed") : tr("This site is for invited guests"),
      line:
        gate === "closed"
          ? tr("{venue} isn't selling tickets here just now. The legal pages below are still open.", { venue })
          : who === null
            ? tr("The address you signed in with isn't on {venue}'s list.", { venue })
            : tr("You're signed in as {email}, which isn't on {venue}'s list.", { email: who, venue }),
      write: gate === "not-member" && MAILABLE.test(email) ? { href: `mailto:${email}`, label: tr("Write to {venue}", { venue }) } : null,
      other: () => void app.buyer.signInAgain(),
      why: gate === "sign-in" ? tr("{venue} keeps this site for its guests. Sign in with your email to see it.", { venue }) : null,
    },
  };
}
