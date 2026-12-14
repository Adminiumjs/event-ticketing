/**
 * The demo venue's reviews, as Forms & surveys would keep them for its install: a few reviews of the sample's one
 * past show (Paper Moons, three nights before the demo's Tuesday), each by a sample buyer whose order was scanned at
 * the door, written for the demo (never a real person's). Published but for one held and one hidden. The demo venue
 * starts as a new install does (publish at once, hold flagged ones): the held one waits for the phone number Adminium's
 * filter found in it. The audience site reads the published ones through the reviews module; the box office's Reviews
 * pane reads them all, says why the held one waits, and publishes, hides, answers and deletes them.
 *
 * Only the demo's world carries them: the sample an install adds has no review (Adminium's sample is the venue's own
 * data, and a review is a buyer's). The demo sends no review e-mail, so one link stands for the e-mail's:
 * `DEMO_REVIEW_LINK` and an order's number (`/review#waveform-demo-review-link-for-order-WV-S8107`), which reviews an
 * order that came to its show, once.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { ReviewChange } from "../data/ports.ts";
import { ApiError, type Id, type Row } from "../data/wire.ts";
import { modeOf, type RvHold, type RvOpen, type RvReason, type RvReview, type RvSent, type RvSource, type RvTaken, type RvTotals } from "../reviews-module/index.ts";
import type { Engine } from "./engine.ts";

/** The demo's stand-in for a review e-mail's link: this, then the number of an order that came to its show. */
export const DEMO_REVIEW_LINK = "waveform-demo-review-link-for-order-";

const DAY = 24 * 60 * 60_000;

/** The demo's reviews: whose order (by its number), stars, title, words, days before the demo's moment, how each stands. */
const SAMPLE: { order: string; stars: number; title: string | null; body: string | null; days: number; state: "published" | "waiting" | "hidden"; reply?: string; reason?: string; found?: RvHold["reasons"] }[] = [
  { order: "WV-S8033", stars: 5, title: "Worth the late bus", body: "The annex was full but never crushed, and the sound was clear from the back wall.", days: 2, state: "published" },
  { order: "WV-S8035", stars: 4, title: "Great set, long queue", body: "Loved the second half. The bar queue at the break took most of it.", days: 2, state: "published", reply: "Thanks. We'll open the second till at the break from the next show." },
  { order: "WV-S8042", stars: 5, title: null, body: "In and out of the door in seconds with the code on my phone.", days: 1, state: "published" },
  { order: "WV-S8060", stars: 3, title: "Too warm in the annex", body: "Good night, but the room got hot after nine.", days: 1, state: "published", reply: "Sorry about the heat. The annex's air is being looked at this week." },
  { order: "WV-S8063", stars: 5, title: "Already booked the next one", body: "First time here. Friendly door staff and a great crowd. Anyone with a spare for Friday, text 0412 555 019.", days: 0, state: "waiting", found: ["phone"] },
  { order: "WV-S8071", stars: 1, title: null, body: "This review names a person and was taken down.", days: 1, state: "hidden", reason: "names-someone" },
];

/** A name as a published review shows it: the first name and the last name's initial. */
const shownNameOf = (full: unknown): string => {
  const name = String(full ?? "").trim().split(/\s+/).filter(Boolean);
  return name.length > 1 ? `${name[0]!} ${name.at(-1)!.charAt(0)}.` : (name[0] ?? "");
};

const answer = <T,>(run: () => T): Promise<T> => {
  try {
    return Promise.resolve(run());
  } catch (error) {
    return Promise.reject(error);
  }
};

export class DemoReviews {
  private readonly engine: Engine;
  private rows: Row[];
  private nextId: number;
  private source$: RvSource | null = null;
  /** What the filter found in each review, by its id, and how reviews went out when it came: Adminium keeps it beside it. */
  private readonly notes = new Map<string, RvHold>();

  constructor(engine: Engine) {
    this.engine = engine;
    const now = engine.world.now;
    const orders = engine.world.all("orders");
    this.rows = SAMPLE.flatMap((r) => {
      const order = orders.find((o) => o["number"] === r.order);
      const show = order === undefined ? undefined : engine.world.get("events", order["event_id"] as Id);
      if (order === undefined || show === undefined) return [];
      const at = new Date(now - r.days * DAY - 2 * 60 * 60_000).toISOString();
      // The order's review is in: its link reviews it no more.
      order["reviewed_at"] = at;
      return [
        {
          app: "events",
          subject_table: "orders",
          subject_key: String(order.id),
          about_table: "events",
          about_key: String(show.id),
          about_name: show["name"] ?? null,
          about_detail: null,
          stars: r.stars,
          title: r.title,
          body: r.body,
          shown_name: shownNameOf(order["buyer_name"]) || null,
          state: r.state,
          hide_reason: r.reason ?? null,
          reply: r.reply ?? null,
          replied_at: r.reply === undefined ? null : new Date(now - r.days * DAY + 3 * 60 * 60_000).toISOString(),
          submitted_at: at,
        },
      ];
    }).map((row, i) => ({ id: i + 1, ...row }) as Row);
    this.nextId = this.rows.length + 1;
    for (const r of SAMPLE) {
      const row = this.rows.find((one) => one["subject_key"] === String(orders.find((o) => o["number"] === r.order)?.id));
      if (row !== undefined && r.found !== undefined) this.notes.set(String(row.id), { id: String(row.id), reasons: r.found, private: null, mode: "hold", held: r.state === "waiting" });
    }
  }

  /** Every review, newest first (the box office's pane). */
  all(): Row[] {
    return [...this.rows].sort((a, b) => String(b["submitted_at"]).localeCompare(String(a["submitted_at"]))).map((r) => ({ ...r }));
  }

  change(id: Id, values: ReviewChange): Row {
    const row = this.rows.find((r) => r.id === Number(id));
    if (row === undefined) throw new ApiError(404, "NOT_FOUND", {}, "No such review.");
    if (values.state === "hidden" && (values.hide_reason ?? row["hide_reason"]) === null) throw new ApiError(422, "VALIDATION_FAILED", { fields: { hide_reason: { code: "required" } } }, "Say why it is hidden.");
    Object.assign(row, values, values.state === "published" ? { hide_reason: null } : {}, values.reply !== undefined ? { replied_at: values.reply === null ? null : new Date(this.engine.now).toISOString() } : {});
    return { ...row };
  }

  /** Why each of these waits, as Adminium's filter found it: only those it kept a note of. */
  holds(ids: readonly Id[]): Map<string, RvHold> {
    return new Map(ids.flatMap((id) => (this.notes.has(String(id)) ? [[String(id), { ...this.notes.get(String(id))! }] as const] : [])));
  }

  /** A review deleted for good, with its reason: its order is never reviewed again (its stamp stays). */
  remove(id: Id, _reason: RvReason): void {
    if (!this.rows.some((r) => r.id === Number(id))) throw new ApiError(404, "NOT_FOUND", {}, "No such review.");
    this.rows = this.rows.filter((r) => r.id !== Number(id));
    this.notes.delete(String(id));
  }

  /** The published ones and their totals, the venue's and each show's, as the reviews module reads them. */
  source(): RvSource {
    const published = (): RvReview[] =>
      this.all()
        .filter((r) => r["state"] === "published")
        .map((r) => ({ id: String(r.id), stars: Number(r["stars"]), title: (r["title"] as string | null) ?? null, body: (r["body"] as string | null) ?? null, name: (r["shown_name"] as string | null) ?? null, at: (r["submitted_at"] as string | null) ?? null, about: String(r["about_key"]), reply: (r["reply"] as string | null) ?? null }));
    const totalsOf = (list: RvReview[]): RvTotals | null =>
      list.length === 0 ? null : { count: list.length, sum: list.reduce((sum, r) => sum + r.stars, 0), bars: [5, 4, 3, 2, 1].map((s) => list.filter((r) => r.stars === s).length) as unknown as RvTotals["bars"] };
    this.source$ ??= {
      totals: (about) => answer(() => totalsOf(published().filter((r) => about === null || r.about === about))),
      things: () =>
        answer(() => {
          const out = new Map<string, RvTotals>();
          for (const key of new Set(published().map((r) => r.about ?? ""))) {
            const totals = totalsOf(published().filter((r) => r.about === key));
            if (key !== "" && totals !== null) out.set(key, totals);
          }
          return out;
        }),
      page: (query) =>
        answer(() => {
          const list = published().filter((r) => (query.stars === null || r.stars === query.stars) && (query.about === null || r.about === query.about));
          // Past the offsets, by cursor: here a cursor is where the page after it starts.
          const by = query.after !== undefined && query.after !== null;
          const from = (by && query.after !== "" ? Number(query.after) : 0) + query.offset;
          const to = from + query.limit;
          return { list: list.slice(from, to), count: from === 0 ? { rows: list.length, atLeast: false } : null, next: by && to < list.length ? String(to) : null };
        }),
    };
    return this.source$;
  }

  /** The order a demo link reviews: one with a ticket scanned at its show's door; any other link no longer works. */
  private orderOf(token: string): Row {
    const number = token.startsWith(DEMO_REVIEW_LINK) ? token.slice(DEMO_REVIEW_LINK.length) : "";
    const order = this.engine.world.all("orders").find((o) => o["number"] === number);
    const came = order !== undefined && this.engine.world.all("check_ins").some((c) => c["order_id"] === order.id);
    if (order === undefined || !came) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", {}, "This link no longer works.");
    return order;
  }

  readLink(token: string): Promise<RvOpen> {
    return answer(() => {
      const order = this.orderOf(token);
      const at = (order["reviewed_at"] as string | null | undefined) ?? null;
      const show = this.engine.world.get("events", order["event_id"] as Id);
      return { open: at === null, reviewedAt: at, shownName: shownNameOf(order["buyer_name"]), about: String(show?.["name"] ?? ""), detail: null };
    });
  }

  /**
   * Taken as Adminium takes it, by the venue's settings now: kept private while the site shows none, else waiting in
   * "check each first", published at once in the other two (the demo's words never hold anything the filter finds).
   */
  send(token: string, review: RvSent): Promise<RvTaken> {
    return answer(() => {
      const order = this.orderOf(token);
      if (order["reviewed_at"] !== null && order["reviewed_at"] !== undefined) throw new ApiError(409, "PUBLIC_UNIQUE", {}, "Already reviewed.");
      const show = this.engine.world.get("events", order["event_id"] as Id);
      const at = new Date(this.engine.now).toISOString();
      const settings = this.engine.world.all("settings")[0];
      const siteOn = settings?.["reviews_public"] !== false && settings?.["reviews_public"] !== 0;
      const mode = modeOf(settings?.["reviews_publish"]);
      const state: "published" | "waiting" = siteOn && mode !== "check" ? "published" : "waiting";
      this.rows.push({
        id: this.nextId++,
        app: "events",
        subject_table: "orders",
        subject_key: String(order.id),
        about_table: "events",
        about_key: String(order["event_id"]),
        about_name: show?.["name"] ?? null,
        about_detail: null,
        stars: review.stars,
        title: review.title,
        body: review.body,
        shown_name: shownNameOf(order["buyer_name"]) || null,
        state,
        hide_reason: null,
        reply: null,
        replied_at: null,
        submitted_at: at,
      });
      this.notes.set(String(this.nextId - 1), { id: String(this.nextId - 1), reasons: [], private: siteOn ? null : "site-off", mode, held: false });
      order["reviewed_at"] = at;
      this.engine.world.touched("orders", order.id);
      return { state };
    });
  }
}
