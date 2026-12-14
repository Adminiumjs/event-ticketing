/**
 * THE BOX OFFICE'S REVIEWS PANE: what buyers said after a show they came to, as Forms & surveys keeps it, a box
 * office manager's to read and move: waiting, published, hidden. Publish; hide with one of Forms' fixed reasons (never
 * for its stars); answer with a reply shown under it as the venue's. Under them, the venue's review settings: asking
 * buyers for a review, showing reviews on the site, and the venue's page on a review site.
 *
 * While the site shows no reviews (`reviews_public` off) nothing is published, and a review sent before the switch
 * last went on (`reviews_public_since`) was promised to stay with the venue: it is never offered Publish. While the
 * venue asks nobody (`reviews_on` off, as every install starts: the settings row is the owner's own), a card says
 * where to turn it on. Someone else of the box office reads that the pane is a manager's. A buyer's words (the name,
 * the title, the review, the reply) take their own direction (`dir="auto"`, `<bdi>`), as the site's cards do.
 */
import { CircleAlert, CircleCheck, CircleSlash, Info, Mail, MessageSquare, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { HideReason, ReviewChange } from "../data/ports.ts";
import { fD } from "../app/fmt.ts";
import type { Id, Row } from "../data/wire.ts";
import { tr } from "../i18n/tr.ts";

import "./skinPane.css";

/** What the pane is handed by the box office (`../app/reviewsPaneVals.ts`). */
export interface ReviewsPaneProps {
  /** The venue's settings row as the box office read it; null while it is read. */
  settings: Readonly<Record<string, unknown>> | null;
  /** Whether this person moderates the reviews and sets the switches (a box office manager). */
  mayEdit: boolean;
  /** Every review of the venue's shows, newest first; null while Forms & surveys keeps none this person reads. */
  reviews: () => Promise<Row[] | null>;
  /** Publishes, hides or answers one; true once saved. */
  setReview: (id: Id, values: ReviewChange) => Promise<boolean>;
  /** Writes the review settings; true once saved. */
  save: (values: Record<string, string | boolean | null>) => Promise<boolean>;
  toast: (msg: string) => void;
}

/** Forms & surveys' reasons to hide a review, in the box office's words. */
export const HIDE_REASONS: Record<HideReason, () => string> = {
  abusive: () => tr("Abusive or offensive"),
  "names-someone": () => tr("Names another person"),
  "not-about-us": () => tr("Not about us"),
  "looks-fake": () => tr("Looks fake"),
  // Forms 1.0.34: the buyer asked to have it taken down (the review page names the venue's address for it).
  "author-asked": () => tr("The author asked"),
};

type Tab = "waiting" | "published" | "hidden";

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);
/** A yes as every engine answers one: MySQL and SQLite say 1. */
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1";
const no = (value: unknown): boolean => value === false || value === 0 || value === "0";

/**
 * Whether a review may be published: the site shows reviews, and it was sent after they last went on (an empty
 * stamp: on since the install). The safe side: a review from an earlier "on" spell loses Publish too.
 */
export function mayPublish(settings: Readonly<Record<string, unknown>> | null, review: Row): boolean {
  if (settings === null || no(settings["reviews_public"])) return false;
  const since = text(settings["reviews_public_since"]);
  if (since === null) return true;
  const at = text(review["submitted_at"]);
  return at !== null && Date.parse(at) >= Date.parse(since);
}

/** A review's state, as the tab files it. */
export const stateOf = (review: Row): Tab => (review["state"] === "published" ? "published" : review["state"] === "hidden" ? "hidden" : "waiting");

export function ReviewsPane({ settings, mayEdit, reviews, setReview, save, toast }: ReviewsPaneProps) {
  const [rows, setRows] = useState<Row[] | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("waiting");
  const read = useCallback(async () => {
    try {
      setRows(await reviews());
    } catch {
      setRows(null);
    }
  }, [reviews]);
  useEffect(() => {
    if (mayEdit) void read();
  }, [read, mayEdit]);
  if (!mayEdit) {
    return (
      <p className="wv-sk-note" role="note">
        <Info size={16} aria-hidden="true" />
        <span>{tr("Reviews are a box office manager's to read, publish and answer. Ask yours.")}</span>
      </p>
    );
  }
  const change = async (review: Row, values: ReviewChange, done: string): Promise<boolean> => {
    const ok = await setReview(review.id, values);
    if (ok) {
      toast(done);
      await read();
    }
    return ok;
  };
  const list = (rows ?? []).filter((r) => stateOf(r) === tab);
  const tabs: { key: Tab; label: string }[] = [
    { key: "waiting", label: tr("Waiting") },
    { key: "published", label: tr("Published") },
    { key: "hidden", label: tr("Hidden") },
  ];
  return (
    <div className="wv-sk-stack" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <p style={{ margin: 0, maxWidth: "62ch", fontSize: "var(--text-sm)", lineHeight: 1.55, color: "var(--fg-muted)" }}>
        {tr("What buyers said after a show they came to, as Forms & surveys keeps it. Nothing shows on the site until you publish it.")}
      </p>
      {settings !== null && !yes(settings["reviews_on"]) ? (
        <div role="note" className="wv-sk-note">
          <Mail size={16} aria-hidden="true" />
          <span>
            <strong style={{ display: "block", fontSize: "var(--text-sm)" }}>{tr("The venue doesn't ask for reviews yet")}</strong>
            {tr("Turn on “Ask buyers for a review” below: the morning after a show, a buyer who came gets one e-mail asking how it was, and one reminder.")}{" "}
            <a
              href="#wv-rv-settings"
              style={{ color: "var(--fg)", fontWeight: "var(--weight-bold)", textDecoration: "underline" }}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("wv-rv-settings")?.scrollIntoView({ block: "start" });
                document.querySelector<HTMLElement>("#wv-rv-settings [role=switch]")?.focus();
              }}
            >
              {tr("Go to the settings")}
            </a>
          </span>
        </div>
      ) : null}
      {settings !== null && no(settings["reviews_public"]) ? (
        <p role="note" className="wv-sk-note">
          <Info size={16} aria-hidden="true" />
          <span>{tr("The site shows no reviews, so none can be published. You can still read them and reply.")}</span>
        </p>
      ) : null}
      {rows === null ? (
        <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--fg-muted)" }}>{tr("Forms & surveys keeps no reviews for this app. Attach it in Adminium to ask buyers for reviews.")}</p>
      ) : (
        <>
          <div role="tablist" aria-label={tr("Reviews")} style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {tabs.map((b) => {
              const on = tab === b.key;
              return (
                <button
                  key={b.key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setTab(b.key)}
                  className="wv-gi"
                  style={{ display: "inline-flex", alignItems: "center", gap: 7, minHeight: 34, paddingInline: 12, borderRadius: "var(--radius-control)", border: 0, cursor: "pointer", fontSize: "var(--text-sm)", fontWeight: "var(--weight-bold)", background: on ? "var(--fg)" : "transparent", color: on ? "var(--bg)" : "var(--fg-muted)" }}
                >
                  {b.label}
                  <span className="wv-sk-mono">{(rows ?? []).filter((r) => stateOf(r) === b.key).length}</span>
                </button>
              );
            })}
          </div>
          <div role="tabpanel" aria-label={tabs.find((b) => b.key === tab)?.label} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {rows !== undefined && list.length === 0 ? <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--fg-muted)" }}>{tr("Nothing here.")}</p> : null}
            {list.map((r) => (
              <ReviewCard key={String(r.id)} review={r} settings={settings} change={change} />
            ))}
          </div>
        </>
      )}
      <ReviewSettings settings={settings} save={save} />
    </div>
  );
}

function ReviewCard({ review, settings, change }: { review: Row; settings: Readonly<Record<string, unknown>> | null; change: (review: Row, values: ReviewChange, done: string) => Promise<boolean> }) {
  const [replying, setReplying] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [reason, setReason] = useState<HideReason>("abusive");
  const [draft, setDraft] = useState(text(review["reply"]) ?? "");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const replyButton = useRef<HTMLButtonElement>(null);
  const stars = Math.max(0, Math.min(5, Math.round(Number(review["stars"] ?? 0))));
  const state = stateOf(review);
  const hidden = text(review["hide_reason"]) as HideReason | null;
  const publishable = mayPublish(settings, review);
  // Sent while the site showed no reviews: promised to stay with the venue.
  const keptPrivate = settings !== null && !no(settings["reviews_public"]) && !publishable;
  const rid = `wv-rv-reply-${String(review.id)}`;
  const hid = `wv-rv-hide-${String(review.id)}`;
  const venue = text(settings?.["venue_name"]) ?? "";
  const show = text(review["about_name"]);
  const run = async (work: () => Promise<boolean>) => {
    setBusy(true);
    try {
      return await work();
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    setReplying(false);
    setError(false);
    replyButton.current?.focus();
  };
  return (
    <article className="wv-sk-card" style={{ gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span role="img" aria-label={tr("{n} star out of 5|{n} stars out of 5", { n: stars })} style={{ fontSize: 15, letterSpacing: 2, color: "var(--fg)" }}>
          <span aria-hidden="true">{"★".repeat(stars)}</span>
          <span aria-hidden="true" style={{ color: "var(--fg-subtle)" }}>
            {"☆".repeat(5 - stars)}
          </span>
        </span>
        <span style={{ fontSize: "var(--text-sm)", color: "var(--fg-muted)" }}>
          <bdi>{text(review["shown_name"]) ?? tr("A buyer")}</bdi> · <span className="wv-sk-mono">{fD(review["submitted_at"])}</span>
          {show === null ? null : <> · <bdi>{show}</bdi></>}
        </span>
      </div>
      {text(review["title"]) !== null ? (
        <div dir="auto" style={{ fontWeight: "var(--weight-heavy)" }}>
          {text(review["title"])}
        </div>
      ) : null}
      {text(review["body"]) !== null ? (
        <p dir="auto" style={{ margin: 0, lineHeight: 1.6 }}>
          {text(review["body"])}
        </p>
      ) : null}
      {state === "hidden" && hidden !== null ? (
        <p className="wv-sk-cmsg" style={{ margin: 0 }}>
          <CircleSlash size={14} aria-hidden="true" />
          {tr("Hidden · {reason}", { reason: (HIDE_REASONS[hidden] ?? HIDE_REASONS.abusive)() })}
        </p>
      ) : null}
      {keptPrivate && state !== "published" ? (
        <p className="wv-sk-cmsg" style={{ margin: 0 }}>
          <Info size={14} aria-hidden="true" />
          {tr("Sent while the site showed no reviews: it stays with you and can't be published.")}
        </p>
      ) : null}
      {text(review["reply"]) !== null && !replying ? (
        <div style={{ paddingInlineStart: 12, borderInlineStart: "3px solid var(--border)" }}>
          <div className="wv-sk-label" style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-bold)", color: "var(--fg-muted)" }}>
            {tr("Reply from {venue}", { venue })}
          </div>
          <div dir="auto">{text(review["reply"])}</div>
        </div>
      ) : null}
      {replying ? (
        <div className="wv-sk-field" onKeyDown={(e) => e.key === "Escape" && close()}>
          <label htmlFor={rid}>{tr("Your reply")}</label>
          <textarea id={rid} className="wv-sk-input" rows={3} autoFocus value={draft} aria-invalid={error} aria-describedby={error ? `${rid}-err` : undefined} onChange={(e) => setDraft(e.target.value)} />
          {error ? (
            <span id={`${rid}-err`} role="alert" className="wv-sk-err">
              {tr("Write a reply first.")}
            </span>
          ) : null}
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="wv-sk-btn"
              data-primary=""
              disabled={busy}
              onClick={() => {
                if (draft.trim() === "") {
                  setError(true);
                  return;
                }
                void run(async () => {
                  const ok = await change(review, { reply: draft.trim() }, tr("Reply posted."));
                  if (ok) close();
                  return ok;
                });
              }}
            >
              {tr("Post the reply")}
            </button>
            <button type="button" className="wv-sk-btn" onClick={close}>
              {tr("Cancel")}
            </button>
          </div>
        </div>
      ) : null}
      {hiding ? (
        <fieldset className="wv-sk-fieldset" style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-control)", padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
          <legend>{tr("Why hide it?")}</legend>
          {(Object.keys(HIDE_REASONS) as HideReason[]).map((key) => (
            <label key={key} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: "var(--text-sm)" }}>
              <input type="radio" className="wv-sk-radio" name={hid} checked={reason === key} onChange={() => setReason(key)} />
              {HIDE_REASONS[key]()}
            </label>
          ))}
          <p className="wv-sk-cmsg" style={{ margin: 0 }}>
            {tr("Never for its stars: a low rating is a review like any other.")}
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="wv-sk-btn" data-primary="" disabled={busy} onClick={() => void run(async () => change(review, { state: "hidden", hide_reason: reason }, tr("Review hidden.")))}>
              {tr("Hide")}
            </button>
            <button type="button" className="wv-sk-btn" onClick={() => setHiding(false)}>
              {tr("Cancel")}
            </button>
          </div>
        </fieldset>
      ) : null}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {state !== "published" && publishable ? (
          <button type="button" className="wv-sk-btn" data-primary="" disabled={busy} onClick={() => void run(async () => change(review, { state: "published" }, tr("Review published.")))}>
            <CircleCheck size={14} aria-hidden="true" />
            {state === "hidden" ? tr("Show it again") : tr("Publish")}
          </button>
        ) : null}
        {state !== "hidden" && !hiding ? (
          <button type="button" className="wv-sk-btn" disabled={busy} onClick={() => setHiding(true)}>
            <CircleSlash size={14} aria-hidden="true" />
            {tr("Hide")}
          </button>
        ) : null}
        <button ref={replyButton} type="button" className="wv-sk-btn" aria-expanded={replying} aria-controls={replying ? rid : undefined} onClick={() => setReplying(true)}>
          <MessageSquare size={14} aria-hidden="true" />
          {tr("Reply")}
        </button>
      </div>
    </article>
  );
}

/** The venue's review settings, and the warning that turning reviews off does not yet close the public key's list. */
function ReviewSettings({ settings, save }: { settings: Readonly<Record<string, unknown>> | null; save: ReviewsPaneProps["save"] }) {
  const on = yes(settings?.["reviews_on"]);
  const shown = !no(settings?.["reviews_public"]);
  const link = text(settings?.["review_link"]) ?? "";
  const [draft, setDraft] = useState(link);
  const [bad, setBad] = useState(false);
  useEffect(() => setDraft(link), [link]);
  const takes = settings !== null && "reviews_on" in settings;
  if (!takes) return null;
  const saveLink = () => {
    const typed = draft.trim();
    if (typed !== "" && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(typed)) {
      setBad(true);
      return;
    }
    setBad(false);
    void save({ review_link: typed === "" ? null : typed });
  };
  return (
    <section id="wv-rv-settings" aria-labelledby="wv-rv-settings-h" className="wv-sk-card">
      <h2 id="wv-rv-settings-h">{tr("Review requests")}</h2>
      <div className="wv-sk-switch-row" style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
          <span id="wv-rv-ask" style={{ fontWeight: "var(--weight-heavy)" }}>
            {tr("Ask buyers for a review")}
          </span>
          <span style={{ fontSize: "var(--text-sm)", lineHeight: 1.5, color: "var(--fg-muted)" }}>
            {tr("At 10:00 the morning after a show, one e-mail asks a buyer who came how it was, and one reminder follows four days later if no review came. Only orders with a price, bought on the site, and orders the box office made for a buyer who was told. Nobody who said no is asked.")}
          </span>
        </span>
        <button type="button" role="switch" className="wv-sk-switch" aria-checked={on} aria-labelledby="wv-rv-ask" onClick={() => void save({ reviews_on: !on })}>
          <span className="wv-sk-switch-knob" aria-hidden="true" />
        </button>
      </div>
      {on && text(settings?.["contact_email"]) === null ? (
        <p role="note" className="wv-sk-cmsg" data-tone="warn" style={{ margin: 0 }}>
          <TriangleAlert size={14} aria-hidden="true" />
          {tr("Add the venue's contact e-mail in Settings: the review e-mails and the site name it as the way to say no.")}
        </p>
      ) : null}
      <div className="wv-sk-switch-row" style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
          <span id="wv-rv-public" style={{ fontWeight: "var(--weight-heavy)" }}>
            {tr("Show reviews on the site")}
          </span>
          <span style={{ fontSize: "var(--text-sm)", lineHeight: 1.5, color: "var(--fg-muted)" }}>
            {tr("Off: the site shows no reviews and no stars, and a review sent while it is off is never published.")}
          </span>
        </span>
        <button type="button" role="switch" className="wv-sk-switch" aria-checked={shown} aria-labelledby="wv-rv-public" onClick={() => void save({ reviews_public: !shown })}>
          <span className="wv-sk-switch-knob" aria-hidden="true" />
        </button>
      </div>
      {!shown ? (
        <p role="note" className="wv-sk-cmsg" data-tone="warn" style={{ margin: 0 }}>
          <CircleAlert size={14} aria-hidden="true" />
          {tr("Until the next Adminium release, reviews already published can still be read through the site's public key. To take one down now, hide it above.")}
        </p>
      ) : null}
      <div className="wv-sk-field">
        <label htmlFor="wv-rv-link">{tr("The venue's page on a review site (optional)")}</label>
        <div className="wv-sk-rowfield">
          <input id="wv-rv-link" className="wv-sk-input wv-sk-input-mono" type="url" inputMode="url" value={draft} aria-invalid={bad} aria-describedby={bad ? "wv-rv-link-err" : "wv-rv-link-hint"} onChange={(e) => setDraft(e.target.value)} />
          <button type="button" className="wv-sk-btn" disabled={draft.trim() === link} onClick={saveLink}>
            {tr("Save")}
          </button>
        </div>
        {bad ? (
          <span id="wv-rv-link-err" role="alert" className="wv-sk-err">
            {tr("Type an address that starts with https://.")}
          </span>
        ) : (
          <span id="wv-rv-link-hint" className="wv-sk-cmsg">
            {tr("After sending a review, every buyer is offered it, whatever their stars.")}
          </span>
        )}
      </div>
    </section>
  );
}
