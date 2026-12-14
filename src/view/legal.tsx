// The venue's legal parts on the audience site, drawn by the venue and never in a slot (product research, not legal
// advice): the band after the footer, a legal page, "How your contract is made" (folded before a contract button,
// open on the terms page), what to read and a moved version said before the button, and "Cancel a contract".
//
// A text is the venue's own small Markdown (legal-kit's `parse`): headings under the page's own title, paragraphs,
// lists, and links to web, e-mail and phone addresses only. Every part is a text node: nothing of it is ever read as
// markup. Styles are the venue's classes (`audience.css`), on tokens, and the values bag's own control styles.
import type { Block, ContractSteps, Inline } from "@adminiumjs/legal-kit";
import { VisitCountingLink, type VisitChoiceClient } from "@adminiumjs/skin-kit/visits";
import { Fragment, type MouseEvent } from "react";

import { surfaceBase } from "@adminiumjs/app-kit/url";
import { Icon, st } from "./dom.tsx";

/** A path under the site's mount as an address (a new tab, a copied link); `#` outside a browser. */
function hrefOf(path: string): string {
  if (typeof window === "undefined") return "#";
  return `${surfaceBase(window.location.pathname, import.meta.env.BASE_URL)}${path}`;
}

/** A link to one of the site's own pages: its own address, and the venue's own navigation on a plain click. */
export function PageLink({ path, label, go, current = false, className = "wv-legal-a" }: { path: string; label: string; go: () => void; current?: boolean; className?: string }) {
  const onClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    go();
  };
  return (
    <a href={hrefOf(path)} onClick={onClick} className={className} {...(current ? { "aria-current": "page" as const } : {})}>
      {label}
    </a>
  );
}

/** A line's words, its links as real links (a web address in a new tab). */
function Words({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((part, i) =>
        part.kind === "link" ? (
          <a key={i} href={part.href} className="wv-legal-a" {...(/^https?:/.test(part.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {part.text}
          </a>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

/** Blocks of the small Markdown, as text. `top` is the level of the heading the text's own headings sit under. */
export function LegalBlocks({ blocks, top = 1 }: { blocks: readonly Block[]; top?: 1 | 2 }) {
  return (
    <div className="wv-legal-text" dir="auto">
      {blocks.map((block, i) => {
        switch (block.kind) {
          case "heading": {
            // "#" and "##" are the text's own parts, one under the page's heading; "###" a part of a part.
            const level = Math.min(6, top + Math.max(1, block.level - 1));
            const H = `h${String(level)}` as "h2" | "h3" | "h4" | "h5";
            return (
              <H key={i} className="wv-legal-h">
                {block.text}
              </H>
            );
          }
          case "para":
            return (
              <p key={i}>
                <Words parts={block.text} />
              </p>
            );
          case "list": {
            const L = block.ordered ? "ol" : "ul";
            return (
              <L key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Words parts={item} />
                  </li>
                ))}
              </L>
            );
          }
        }
      })}
    </div>
  );
}

/** "How your contract is made", open: its title, then its list and lines (the terms page). */
export function StepsSection({ steps }: { steps: ContractSteps }) {
  return (
    <section className="wv-steps" data-legal="contract-steps" aria-labelledby="lg-steps">
      <h2 id="lg-steps" className="wv-steps-title">
        {steps.title}
      </h2>
      <LegalBlocks blocks={steps.blocks} top={2} />
    </section>
  );
}

/** The same before a contract button, folded to its title until the buyer opens it. */
export function StepsFold({ steps }: { steps: ContractSteps }) {
  return (
    <details className="wv-steps wv-steps--fold" data-legal="contract-steps">
      <summary className="wv-steps-sum">{steps.title}</summary>
      <LegalBlocks blocks={steps.blocks} top={2} />
    </details>
  );
}

/**
 * Just above the total and a contract button: a moved version said (nothing ordered yet: the texts were read
 * again), "How your contract is made" folded, and the venue's terms and privacy notice to read, each once written.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function BeforeContract({ b, id }: { b: any; id: string }) {
  if (b === undefined || b === null) return null;
  return (
    <div className="wv-before">
      {b.movedOn ? (
        <div id={id} role="alert" tabIndex={-1} className="wv-terms-moved">
          <Icon name={"refresh-cw"} style={st("width:17px;height:17px;flex-shrink:0;margin-block-start:2px;color:var(--warn);")} />
          <span>
            {b.movedTxt}{" "}
            {(b.read ?? []).map((r: { k: string; label: string; path: string; go: () => void }, i: number) => (
              <Fragment key={r.k}>
                {i > 0 ? " · " : null}
                <PageLink path={r.path} label={r.label} go={r.go} />
              </Fragment>
            ))}
          </span>
        </div>
      ) : null}
      {b.steps !== null && b.steps !== undefined ? <StepsFold steps={b.steps} /> : null}
      {b.readOn ? (
        <p className="wv-legal-read">
          {b.readTxt}{" "}
          {(b.read ?? []).map((r: { k: string; label: string; path: string; go: () => void }, i: number) => (
            <Fragment key={r.k}>
              {i > 0 ? " · " : null}
              <PageLink path={r.path} label={r.label} go={r.go} />
            </Fragment>
          ))}
        </p>
      ) : null}
    </div>
  );
}

/**
 * After the footer on every audience screen, above the phone's tab bar, outside every slot: the legal pages, and "Visit
 * counting" beside them where Adminium counts more than page views or holds an answer (0.3.98). With no band, the
 * visit banner draws "Visit counting" under the page itself.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function LegalBand({ band }: { band: any }) {
  if (band === undefined || band === null || band.on !== true) return null;
  const visits = (band.visits ?? null) as VisitChoiceClient | null;
  return (
    <nav className="wv-band" data-kit-band="" data-legal-band="" aria-label={band.label}>
      <div className="wv-band-in">
        {(band.links ?? []).map((link: { k: string; label: string; path: string; cur: boolean; go: () => void }) => (
          <PageLink key={link.k} path={link.path} label={link.label} go={link.go} current={link.cur} className="wv-band-link" />
        ))}
        <VisitCountingLink client={visits} className="wv-band-link" {...(typeof band.language === "string" ? { language: band.language } : {})} />
      </div>
    </nav>
  );
}

/** A legal page: its title, the venue's text (or that it is not written yet), and its own parts. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function LegalScreen({ lg }: { lg: any }) {
  if (lg === undefined || lg.on !== true) return null;
  return (
    <div className="wv-screen wv-legal-page">
      {lg.backOn ? (
        <button type="button" className="wv-legal-back" onClick={lg.back}>
          <Icon name={"arrow-left"} style={st("width:16px;height:16px;")} />
          {lg.backTxt}
        </button>
      ) : null}
      <h1 className="wv-legal-title">{lg.title}</h1>
      {lg.textOn ? <LegalBlocks blocks={lg.blocks} /> : null}
      {lg.missingOn ? <p className="wv-legal-none">{lg.missing}</p> : null}
      {lg.wdOn ? (
        <>
          <p className="wv-legal-lead">{lg.wdLead}</p>
          {lg.wdNoteOn ? <p className="wv-legal-note">{lg.wdNote}</p> : null}
          <div className="wv-legal-text" data-legal="withdrawal-information">
            {(lg.sections ?? []).map((sec: { k: number; heading: string; paras: { k: number; text: string }[] }) => (
              <Fragment key={sec.k}>
                <h2 className="wv-legal-h">{sec.heading}</h2>
                {sec.paras.map((p) => (
                  <p key={p.k}>{p.text}</p>
                ))}
              </Fragment>
            ))}
          </div>
          {/* The model form: the app's own block, after the text. */}
          <section className="wv-legal-form" data-legal="model-form" aria-labelledby="lg-form">
            <h2 id="lg-form" className="wv-legal-h">
              {lg.formTitle}
            </h2>
            {(lg.formLines ?? []).map((line: { k: number; text: string }) => (
              <p key={line.k}>{line.text}</p>
            ))}
          </section>
        </>
      ) : null}
      {lg.stepsOn && lg.steps !== null ? <StepsSection steps={lg.steps} /> : null}
    </div>
  );
}

/** "Cancel a contract": the declaration typed, then shown back with the locked press, then its receipt. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function CancelScreen({ cx, s }: { cx: any; s: any }) {
  if (cx === undefined || cx.on !== true) return null;
  const errs = (cx.errs ?? {}) as Record<string, string | undefined>;
  const field = (key: string, label: string, type: "text" | "email" = "text", auto?: string) => {
    const err = errs[key];
    return (
      <div className="wv-cx-field">
        <label htmlFor={`wd-${key}`} style={st(s.lbl)}>
          {label}
        </label>
        <input
          id={`wd-${key}`}
          type={type}
          value={cx.values[key] ?? ""}
          onChange={(e) => cx.set(key, e.target.value)}
          aria-invalid={err !== undefined}
          {...(err !== undefined ? { "aria-describedby": `wd-${key}-err` } : {})}
          {...(auto === undefined ? {} : { autoComplete: auto })}
          style={st(err !== undefined ? s.fldErr : s.fld)}
        />
        {err !== undefined ? (
          <span id={`wd-${key}-err`} style={st(s.err)}>
            <Icon name={"circle-alert"} style={st("width:14px;height:14px;flex-shrink:0;")} />
            {err}
          </span>
        ) : null}
      </div>
    );
  };
  return (
    <div className="wv-screen wv-legal-page">
      <h1 className="wv-legal-title">{cx.title}</h1>
      {cx.formOn ? (
        <form className="wv-cx" noValidate onSubmit={cx.next}>
          <p className="wv-legal-lead">{cx.intro}</p>
          {field("name", cx.labels.name, "text", "name")}
          {field("order_ref", cx.labels.orderRef)}
          <fieldset className="wv-cx-scope">
            <legend style={st(s.lbl)}>{cx.labels.scope}</legend>
            {(["all", "some"] as const).map((scope) => (
              <label key={scope} className="wv-cx-radio">
                <input type="radio" name="wd-scope" value={scope} checked={cx.values.scope === scope} onChange={() => cx.set("scope", scope)} />
                <span>{scope === "all" ? cx.labels.all : cx.labels.some}</span>
              </label>
            ))}
          </fieldset>
          {cx.someOn ? field("which", cx.labels.which) : null}
          {field("email", cx.labels.email, "email", "email")}
          {cx.errSum ? (
            <div role="alert" style={st(s.aDanger)}>
              <Icon name={"circle-alert"} style={st("width:17px;height:17px;flex-shrink:0;margin-block-start:2px;color:var(--danger);")} />
              <span>{cx.errSumTxt}</span>
            </div>
          ) : null}
          <button type="submit" className="wv-btn" style={st(`${s.btnP}align-self:flex-start;`)}>
            {cx.labels.next}
          </button>
        </form>
      ) : null}
      {cx.checkOn ? (
        <section className="wv-cx" aria-labelledby="wd-check">
          <h2 id="wd-check" tabIndex={-1} className="wv-legal-h">
            {cx.labels.check}
          </h2>
          <dl className="wv-cx-rows">
            {(cx.rows ?? []).map((row: { k: string; label: string; value: string }) => (
              <div key={row.k} className="wv-cx-row">
                <dt>{row.label}</dt>
                <dd dir="auto">{row.value}</dd>
              </div>
            ))}
          </dl>
          {cx.sendErr !== null ? (
            <div id="wd-send-err" role="alert" tabIndex={-1} style={st(s.aDanger)}>
              <Icon name={"circle-alert"} style={st("width:17px;height:17px;flex-shrink:0;margin-block-start:2px;color:var(--danger);")} />
              <span>{cx.sendErr}</span>
            </div>
          ) : null}
          <div className="wv-cx-acts">
            {/* The second step's press, in the law's locked words (section 356a BGB): never a slot's, never restyled. */}
            <button type="button" className="wv-btn wv-cx-confirm" data-legal="withdraw-confirm" onClick={cx.send} aria-busy={cx.busy} aria-disabled={cx.busy} style={st(s.btnP)}>
              {cx.confirmTxt}
            </button>
            <button type="button" className="wv-btn" onClick={cx.change} style={st(s.btnG)}>
              {cx.labels.change}
            </button>
          </div>
        </section>
      ) : null}
      {cx.doneOn ? (
        <section className="wv-cx" aria-labelledby="wd-done">
          <div role="status" style={st(s.aPos)}>
            <Icon name={"circle-check"} style={st("width:17px;height:17px;flex-shrink:0;margin-block-start:2px;color:var(--pos);")} />
            <span>
              <strong id="wd-done" tabIndex={-1}>
                {cx.doneHead}
              </strong>{" "}
              {cx.doneTxt}
            </span>
          </div>
          <p style={st(s.p)}>{cx.doneNext}</p>
          <button type="button" className="wv-btn" onClick={cx.goHome} style={st(`${s.btnG}align-self:flex-start;`)}>
            {cx.labels.home}
          </button>
        </section>
      ) : null}
    </div>
  );
}
