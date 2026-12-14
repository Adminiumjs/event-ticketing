/**
 * A VENUE'S OWN SKIN PACKAGE, WORN BY THE AUDIENCE SITE.
 *
 * Adminium hands an install's skin in its customer `surface-config.json`
 * (`skin`): one venue's own look, as data, written for this build's contract
 * (`public/skin-contract.json`). The start-up is the skin kit's
 * (`createSkinBoot`), the same in every app; what is the venue's is said here:
 *
 *   - its hosts (`hosts.tsx`: the nav, the theme switch, the account and
 *     "Remind me", each handed to the kit as off where the page draws
 *     nothing), its icons (`../icons.ts`), its links (a route id followed by
 *     the page's own navigation, its address under the site's mount for a new
 *     tab);
 *   - the screens a skin may dress (`FREE_VIEWS`: What's on, the venue's pages and not-found).
 *     Every other screen is a rules screen, a screen added later too, until it
 *     is named there.
 *
 * `bootSkin` loads the skin within the kit's budget or not at all, before the
 * first paint; `?skin=off` never loads one. Whatever fails (a package that
 * doesn't fit the contract, a file that can't be read, the budget) is said in
 * the console and the site draws the venue's own look; Studio in the
 * dashboard says the same to the owner, before a skin is worn and after.
 *
 * NEVER IN THE DEMO: only the audience side's start on a real Adminium
 * (`../../app/bootAdminium.tsx`) calls it, and only with a served config. The
 * box office's preview of a draft draws the venue's own look: nothing boots a
 * skin in a staff build.
 */
import type { SkinContract } from "@adminiumjs/skin-kit";
import { createSkinBoot, type SkinBoot, type SkinBootOptions } from "@adminiumjs/skin-kit/boot";
import type { SkinLinkProps } from "@adminiumjs/skin-kit/react";
import type { MouseEvent, ReactNode } from "react";

import CONTRACT_JSON from "../../../public/skin-contract.json";
import { tr } from "../../i18n/tr.ts";
import { surfaceBase } from "@adminiumjs/app-kit/url";
import { Icon } from "../dom.tsx";
import { useFollow, useValues } from "./context.ts";
import { KIT_HOSTS } from "./hosts.tsx";
import { FREE_VIEWS, screenName, type SlotId } from "./props.ts";
import { WORDS } from "./slot.tsx";

/** The contract this build speaks: the same file is served beside `index.html`, where Adminium reads it. */
export const CONTRACT = CONTRACT_JSON as unknown as SkinContract;

/** One of the venue's icons where a skin draws one (the kit only asks for names the contract lists). */
export function renderIcon(name: string, className: string | undefined): ReactNode {
  return (
    <span className={className === undefined ? "wv-skin-icon" : `wv-skin-icon ${className}`} aria-hidden="true">
      <Icon name={name} />
    </span>
  );
}

const plainClick = (e: MouseEvent): boolean => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);

/**
 * A skin's link. A route id is the page's own navigation on a plain click, and its address under the site's mount
 * otherwise (a new tab, a copied link: `routePath`, `../../app/vals/audience.ts`); an address the site checked
 * (`mailto:`, `https:`) or a part of the page (`#sk-…`) is drawn as it is; a route id the page can't open now draws
 * its words with no link.
 */
export function SkinLink({ to, external, className, label, children }: SkinLinkProps): ReactNode {
  const follow = useFollow();
  const v = useValues();
  const named = { ...(className === undefined ? {} : { className }), ...(label === undefined ? {} : { "aria-label": label }) };
  if (external || to.startsWith("#")) {
    return (
      <a href={to} {...named} {...(external ? { rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  }
  const path = (v.routePath as ((to: string) => string | null) | undefined)?.(to) ?? null;
  if (path === null) return <span {...named}>{children}</span>;
  const href = `${surfaceBase(window.location.pathname, import.meta.env.BASE_URL)}${path}`;
  return (
    <a
      href={href}
      {...named}
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        follow(to);
      }}
    >
      {children}
    </a>
  );
}

/**
 * A skin start-up for the audience site, the kit's: its hosts, icons, links and the screens a skin may dress. `more`
 * is for tests only (the loader's options, where it says why, what a newer skin does, how often a tab asks again).
 */
export function makeSkinBoot(more: Pick<SkinBootOptions, "loadOptions" | "log" | "onNewer" | "rereadMs"> = {}): SkinBoot {
  return createSkinBoot(CONTRACT, {
    hosts: KIT_HOSTS,
    icon: renderIcon,
    free: FREE_VIEWS.map(screenName),
    viewName: screenName,
    renderLink: (props) => <SkinLink {...props} />,
    ...more,
  });
}

/** The site's one skin start-up. */
export const SKIN: SkinBoot = makeSkinBoot();

/** Load and apply the config's skin, once, before the first paint. Never throws: any failure is the venue's own look. */
export const bootSkin = (entry: unknown, reread?: () => Promise<unknown>): Promise<void> => SKIN.boot(entry, reread);

/** Whether an audience screen's main content keeps the venue's own faces: every screen but the free ones. */
export const isRulesScreen = (view: string): boolean => SKIN.isRulesScreen(view);

/** A slot's own words, read as it draws: `tr` speaks the language set now, and the provider draws again when it changes. */
const words = (slot: string): Readonly<Record<string, string>> => (WORDS as Record<string, ((t: typeof tr) => Record<string, string>) | undefined>)[slot as SlotId]?.(tr) ?? {};

/** Give every slot below the loaded skin, for this screen, in the buyer's language. */
export function VenueSkin({ view, language, children }: { view: string; language: string; children: ReactNode }): ReactNode {
  return (
    <SKIN.Provider view={view} language={language} words={words}>
      {children}
    </SKIN.Provider>
  );
}
