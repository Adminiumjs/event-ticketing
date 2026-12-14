/**
 * THE OWNER'S OWN PARTS OF THE CHROME (contract 1.2), as the venue and the
 * built-in skins draw them: the announcement above the header, the footer's
 * own lines in place of the © line, and the venue's pages elsewhere. Each is
 * set in the box office's Skin pane and checked before it is given
 * (`../../app/theme.ts`): plain words, and a link that is a route id of the
 * site's or an `https:` or `mailto:` address. A class prefix gives each look
 * its own classes (`wv-` the venue's, `sk-` the built-in skins'); nothing
 * here draws a style of its own.
 */
import type { MouseEvent, ReactNode } from "react";

import { surfaceBase } from "@adminiumjs/app-kit/url";
import { useFollow, useValues } from "./context.ts";
import type { SlotProps, Target } from "./props.ts";

const plainClick = (e: MouseEvent): boolean => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);

/**
 * A link the owner typed: an `https:` or `mailto:` address as it is; a route id of the site's at its address under
 * the site's mount, followed with the page's own navigation on a plain click; a route the page can't open now (no
 * festival listed) draws its words with no link.
 */
export function TargetLink({ link, className }: { link: Target; className: string }): ReactNode {
  const follow = useFollow();
  const v = useValues();
  if (/^(https|mailto):/i.test(link.to)) {
    return (
      <a href={link.to} className={className} {...(/^https:/i.test(link.to) ? { rel: "noopener noreferrer" } : {})}>
        {link.label}
      </a>
    );
  }
  const path = (v.routePath as ((to: string) => string | null) | undefined)?.(link.to) ?? null;
  if (path === null) return <span className={className}>{link.label}</span>;
  const href = typeof window === "undefined" ? path : `${surfaceBase(window.location.pathname, import.meta.env.BASE_URL)}${path}`;
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        follow(link.to);
      }}
    >
      {link.label}
    </a>
  );
}

/**
 * The owner's one line above the header: a region named "Announcement", its words and its link. `on` names the ground
 * it is drawn on, so the focus ring is drawn in that ground's own words: `accent` on the accent, `accent-2` on the
 * second accent, nothing on the page's own grounds.
 */
export function AnnouncementLine({ text, link, t, prefix, on }: SlotProps["announcement"] & { prefix: string; on?: "accent" | "accent-2" }): ReactNode {
  return (
    <div role="region" aria-label={t.label} className={`${prefix}-ann`} {...(on === undefined ? {} : { "data-on": on })}>
      <p className={`${prefix}-ann-in`}>
        <span>{text}</span>
        {link === null ? null : (
          <>
            {" "}
            <TargetLink link={link} className={`${prefix}-ann-link`} />
          </>
        )}
      </p>
    </div>
  );
}

/** The owner's own footer lines (in place of the © line): one a line; nothing while none is set. */
export function OwnLines({ lines, prefix }: { lines: readonly string[]; prefix: string }): ReactNode {
  if (lines.length === 0) return null;
  return (
    <span className={`${prefix}-own-lines`}>
      {lines.map((line, i) => (
        <span key={i} className={`${prefix}-own-line`}>
          {line}
        </span>
      ))}
    </span>
  );
}

/** The venue's pages elsewhere: a network's name, its `https:` address; nothing while none is set. */
export function SocialLinks({ social, prefix }: { social: readonly Target[]; prefix: string }): ReactNode {
  if (social.length === 0) return null;
  return (
    <ul className={`${prefix}-social`}>
      {social.map((l) => (
        <li key={l.to}>
          <TargetLink link={l} className={`${prefix}-social-link`} />
        </li>
      ))}
    </ul>
  );
}
