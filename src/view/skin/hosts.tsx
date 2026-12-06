/**
 * THE PAGE'S OWN CONTROLS A SLOT MAY PLACE, IN ONE PLACE.
 *
 * A skin draws the header, the footer and a show's card from data, but it
 * never draws the nav, the theme switch, signing in (or the account's
 * avatar and its menu) or "Remind me": those are the page's, with their
 * behaviour, their words and their accessibility, and a slot only says where
 * each one goes. The venue's own look places the nav, the theme switch and
 * the account in its header and "Remind me" under an on-sale-soon card, where
 * they always were.
 *
 * Each host is drawn exactly as the page drew it before it had slots (inline
 * styles on the venue's tokens): the nav only on a wide page (a phone has the
 * tab bar at the foot of the page, the venue's own), the account as "Sign in"
 * while nobody is and as the avatar that opens the account menu once someone
 * is. "Remind me" reads the card it is drawn in (`ShowContext`).
 *
 * The nav on a phone, the account while the venue keeps no accounts and
 * "Remind me" on a card not about to go on sale draw nothing: the contract
 * calls those three `mayBeOff` (`MAY_BE_OFF`), so a skin that places one is
 * not refused for it, and the kit's start-up is handed each as off there
 * (`KIT_HOSTS`).
 */
import { HOST_OFF } from "@adminiumjs/skin-kit/react";
import { Fragment, type ReactNode } from "react";

import { tr } from "../../i18n/tr.ts";
import { Icon, st } from "../dom.tsx";
import { useWorn } from "../skins/worn.ts";
import { useOwnPages, useShow, useValues } from "./context.ts";
import type { HostId } from "./props.ts";

/** One entry of the header's nav: the venue's places, then its pages. */
interface NavEntry {
  id: string;
  go: () => void;
  cur?: "page";
  style: string;
  label: string;
}

/**
 * The header's nav: the venue's places (What's on, the festival, My tickets), then its pages (a live Landing page, or
 * the worn skin's own), the one on screen marked. On a phone the tab bar is the nav, and it keeps the venue's places
 * only: the pages are in the footer there.
 */
function useNavEntries(): NavEntry[] {
  const v = useValues();
  const pages = useOwnPages();
  const places = (v.nav ?? []) as NavEntry[];
  const navStyle = v.navStyle as ((on: boolean) => string) | undefined;
  return [
    ...places,
    ...pages.map((p) => {
      const on = v.pageOn === p.address;
      return { id: `page:${p.address}`, label: p.title, go: () => v.goRoute?.(`page:${p.address}`), ...(on ? { cur: "page" as const } : {}), style: navStyle?.(on) ?? "" };
    }),
  ];
}

function NavHost() {
  const v = useValues();
  const skinned = useWorn() !== "venue";
  const entries = useNavEntries();
  if (!v.wide) return null;
  // Under a built-in skin: the same buttons, drawn with its classes (its sheet gives them its shape).
  if (skinned)
    return (
      <nav aria-label={tr("Main")} className="sk-nav">
        {entries.map((n, i_n) => (
          <Fragment key={n.id ?? i_n}>
            <button className="wv-gi sk-nav-a" onClick={n.go} aria-current={n.cur}>
              {n.label}
            </button>
          </Fragment>
        ))}
      </nav>
    );
  return (
    <nav aria-label={tr("Main")} style={st("display:flex; gap:2px; margin-inline-start:18px;")}>
      {entries.map((n, i_n) => (
        <Fragment key={n.id ?? i_n}>
          <button className="wv-gi" onClick={n.go} aria-current={n.cur} style={st(n.style)}>
            {n.label}
          </button>
        </Fragment>
      ))}
    </nav>
  );
}

function ThemeHost() {
  const v = useValues();
  if (useWorn() !== "venue")
    return (
      <button className="wv-gi sk-icon-btn" onClick={v.toggleTheme} aria-label={v.themeLabel} title={v.themeLabel}>
        <Icon name={v.themeIcon} className="sk-i18" />
      </button>
    );
  return (
    <button className="wv-gi" onClick={v.toggleTheme} aria-label={v.themeLabel} title={v.themeLabel} style={st("width:38px; height:38px; border:0; border-radius:calc(var(--radius-control) - 2px); background:transparent; color:var(--fg-muted); display:flex; align-items:center; justify-content:center;")}>
      <Icon name={v.themeIcon} style={st("width:17px;height:17px;")} />
    </button>
  );
}

function AccountHost() {
  const v = useValues();
  if (useWorn() !== "venue")
    return (
      <>
        {v.showSignIn ? (
          <button className="wv-gi sk-signin" onClick={v.goSignIn}>
            {v.signInLabel}
          </button>
        ) : null}
        {/* The avatar keeps the buyer's own tint (their colour, from their address). */}
        {v.signedIn ? (
          <button className="wv-btn sk-avatar" onClick={v.toggleAcct} aria-haspopup="menu" aria-expanded={v.acctOpen} aria-label={tr("Your account")} style={st(v.avatarStyle)}>
            {v.initials}
          </button>
        ) : null}
      </>
    );
  return (
    <>
      {v.showSignIn ? (
        <button className="wv-gi" onClick={v.goSignIn} style={st("height:38px; padding-inline:12px; border:0; border-radius:calc(var(--radius-control) - 2px); background:transparent; color:var(--fg); font-size:var(--text-md); font-weight:var(--weight-bold);")}>
          {v.signInLabel}
        </button>
      ) : null}
      {v.signedIn ? (
        <button className="wv-btn" onClick={v.toggleAcct} aria-haspopup="menu" aria-expanded={v.acctOpen} aria-label={tr("Your account")} style={st(v.avatarStyle)}>
          {v.initials}
        </button>
      ) : null}
    </>
  );
}

function RemindHost() {
  const v = useValues();
  const e = useShow();
  const skinned = useWorn() !== "venue";
  if (e === null || typeof e.remind !== "function") return null;
  if (skinned)
    return (
      <button className="wv-gi sk-btn2 sk-btn-s sk-show-act" onClick={e.remind}>
        <Icon name={"bell"} className="sk-i14" />
        {tr("Remind me")}
      </button>
    );
  return (
    <button className="wv-gi" onClick={e.remind} style={st(`${v.s.btnS}align-self:flex-start;`)}>
      <Icon name={"bell"} style={st("width:14px;height:14px;")} />
      {tr("Remind me")}
    </button>
  );
}

/** What each host draws: the page's own control (the venue's own drawing places these; the kit takes `KIT_HOSTS`). */
export const HOST_DRAWERS: { readonly [K in HostId]: () => ReactNode } = {
  nav: () => <NavHost />,
  theme: () => <ThemeHost />,
  account: () => <AccountHost />,
  remind: () => <RemindHost />,
};

/**
 * Whether the page draws a host as nothing here: the nav on a phone (the tab bar
 * is the nav there), the account while the venue keeps no accounts (neither
 * "Sign in" nor the avatar shows), "Remind me" on a card that is not about to go
 * on sale (only an on-sale-soon card's entry carries `remind`) or outside a card.
 */
export function hostOff(id: HostId, v: { wide?: unknown; showSignIn?: unknown; signedIn?: unknown }, show: { remind?: unknown } | null): boolean {
  switch (id) {
    case "nav":
      return v.wide !== true;
    case "account":
      return v.showSignIn !== true && v.signedIn !== true;
    case "remind":
      return show === null || typeof show.remind !== "function";
    case "theme":
      return false;
  }
}

/**
 * Each host as the skin kit's start-up takes them: where the page draws nothing
 * the kit is told so (`HOST_OFF`), and a slot that places it keeps its look (an
 * empty box would read as a host hidden, and the slot would fall back). Called
 * as the kit draws a skin's slot, so the values and the card are this render's.
 */
export const KIT_HOSTS: { readonly [K in HostId]: () => ReactNode | typeof HOST_OFF } = {
  nav: () => (hostOff("nav", useValues(), null) ? HOST_OFF : HOST_DRAWERS.nav()),
  theme: () => HOST_DRAWERS.theme(),
  account: () => (hostOff("account", useValues(), null) ? HOST_OFF : HOST_DRAWERS.account()),
  remind: () => (hostOff("remind", {}, useShow()) ? HOST_OFF : HOST_DRAWERS.remind()),
};

/** A host placed by the venue's own drawing. */
export function Host({ id }: { id: HostId }): ReactNode {
  return HOST_DRAWERS[id]();
}
