/**
 * Review requests over the demo's Adminium: who is asked, and when. A paid order the box office made for a
 * buyer the venue knows, told at the desk, is asked once the morning after the show its ticket was scanned at, with
 * one reminder, and a second ticket scanned asks nothing more; nobody is asked while the venue's switch is off, an
 * order nobody told is not, nor a free one. On the site: checkout says so with the box to say no, only while
 * the venue asks, and the no goes with "Order and pay"; the reviews page and a show's block read the published
 * reviews, and a review e-mail's page takes one review, once. In the box office the Reviews pane is the manager's.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Id, Row } from "../data/wire.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { DEMO_REVIEW_LINK } from "../demo/reviews.ts";
import { DemoBoxOffice } from "../demo/sides.ts";
import { rvWords } from "../view/reviews.tsx";
import { mayPublish } from "../view/ReviewsPane.tsx";
import { reviewsPaneVals } from "./reviewsPaneVals.ts";
import { boxOf } from "./box.ts";
import { setLocale } from "../i18n/tr.ts";
import { loadWords } from "../i18n/words.ts";
import { renderVals } from "./vals/base.ts";
import { WaveApp } from "./wave.ts";

afterEach(() => new Promise<void>((done) => setTimeout(done, 0)));

vi.setConfig({ testTimeout: 60_000 });

type V = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const STAFF = { origin: "staff" as const, name: "Priya", roles: ["box-office-manager"] };
const DOOR = { origin: "staff" as const, name: "Sam", roles: ["door"] };

function asks(demo: DemoAdminium, on: boolean): void {
  const s = demo.world.all("settings")[0]!;
  demo.engine.update("settings", s.id, { reviews_on: on }, STAFF);
}

/** A box-office order of `n` tickets of `type` for `show`, for a known buyer, told or not, moved on as the desk does. */
async function deskOrder(demo: DemoAdminium, opts: { show?: string; type?: string; told: boolean; n?: number }): Promise<Id> {
  const w = demo.world;
  const show = w.all("events").find((e) => e["name"] === (opts.show ?? "Neon Circuit"))!;
  const type = w.all("ticket_types").find((t) => t["event_id"] === show.id && (opts.type === undefined ? t["name"] === "Standard" : t["name"] === opts.type))!;
  const buyer = w.all("customers")[0]!;
  const port = demo.boxOffice;
  const tickets = Array.from({ length: opts.n ?? 2 }, () => ({ ticket_type_id: type.id, holder_name: null }));
  const reply = await (port.newOrder as (...a: unknown[]) => Promise<{ data: Row }>)({ values: { event_id: show.id, email: buyer["email"], buyer_name: "Mia Okada", channel: "box_office", ...(opts.told ? { customer_id: buyer.id, told_reviews: true } : {}) }, tickets }, `k-${String(Math.random())}`);
  const id = reply.data.id;
  const total = Number(reply.data["total"] ?? 0);
  if (total > 0) {
    await port.recordPayment(id, total, "card", null, `${String(id)}-pay`);
    await port.move(id, "paid", { paid_method: "card" }, "held");
  } else await port.move(id, "no_charge", {}, "held");
  return id;
}

function scan(demo: DemoAdminium, orderId: Id, which: number): Row {
  const w = demo.world;
  const ticket = w.all("tickets").filter((t) => t["order_id"] === orderId)[which]!;
  const day = w.all("event_days").find((d) => d["event_id"] === ticket["event_id"])!;
  return demo.engine.create("check_ins", { ticket_id: ticket.id, event_day_id: day.id }, DOOR).row;
}

const reviewMails = (demo: DemoAdminium, orderId: Id) => demo.world.all("messages").filter((m) => m["order_id"] === orderId && String(m["kind"]).startsWith("review-"));

describe("who is asked for a review, and when", () => {
  it("asks a told buyer once the morning after the show their ticket was scanned at, with one reminder four days on", async () => {
    const demo = new DemoAdminium();
    asks(demo, true);
    const id = await deskOrder(demo, { told: true });
    const order = demo.world.get("orders", id)!;
    expect([order["made_via"], order["review_may"], order["review_ask"]]).toEqual(["staff", 1, 0]);
    expect(reviewMails(demo, id)).toEqual([]);
    demo.toDoors();
    const first = scan(demo, id, 0);
    expect(first["opens"]).toBe(1);
    // Neon Circuit ends at 23:30 on Tuesday 28 July (New York): asked at 10:00 on Wednesday, reminded on Sunday.
    expect(reviewMails(demo, id).map((m) => [m["kind"], m["status"], m["due"]])).toEqual([
      ["review-request", "queued", "2026-07-29T14:00:00.000Z"],
      ["review-reminder", "queued", "2026-08-02T14:00:00.000Z"],
    ]);
    // The second ticket in: the order came already, so nothing more is asked.
    const second = scan(demo, id, 1);
    expect(second["opens"]).toBe(0);
    expect(reviewMails(demo, id)).toHaveLength(2);
    expect(demo.world.get("orders", id)!["review_ask"]).toBe(1);
  });

  it("asks nobody while the venue's switch is off, nor an order nobody was told about", async () => {
    const off = new DemoAdminium();
    // A new install asks from the start (the seed); this venue turned it off.
    asks(off, false);
    const quiet = await deskOrder(off, { told: true });
    off.toDoors();
    scan(off, quiet, 0);
    expect(reviewMails(off, quiet)).toEqual([]);

    const demo = new DemoAdminium();
    asks(demo, true);
    const untold = await deskOrder(demo, { told: false });
    expect(demo.world.get("orders", untold)!["review_may"]).toBe(0);
    demo.toDoors();
    scan(demo, untold, 0);
    expect(reviewMails(demo, untold)).toEqual([]);
  });

  it("never asks a free order, whoever made it", async () => {
    const demo = new DemoAdminium();
    asks(demo, true);
    const w = demo.world;
    const listen = w.all("events").find((e) => String(e["name"]).startsWith("First Listen"))!;
    const type = w.all("ticket_types").find((t) => t["event_id"] === listen.id)!;
    expect(Number(type["price"])).toBe(0);
    const id = await deskOrder(demo, { show: String(listen["name"]), type: String(type["name"]), told: true, n: 1 });
    const order = w.get("orders", id)!;
    expect([order["status"], Number(order["total"]), order["review_may"]]).toEqual(["no_charge", 0, 0]);
  });
});

describe("checkout says the venue will ask, with the box to say no", () => {
  async function open(on: boolean) {
    const demo = new DemoAdminium();
    asks(demo, on);
    const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "dark" });
    app.demo = { onClock: (fn) => demo.onClock(fn) };
    await app.start({ timers: false });
    const v = async (): Promise<V> => {
      for (let i = 0; i < 6; i += 1) {
        renderVals(app);
        await app.idle();
      }
      return renderVals(app) as V;
    };
    await v();
    const show = app.world()!.shows.find((s) => s.name === "Neon Circuit")!;
    const type = show.types.find((t) => t.short === "Standard")!;
    app.setState({ sel: { [`${String(show.id)}:${String(type.id)}`]: 2 } });
    app.startCheckout(show);
    await v();
    app.buyer.setBuyer({ name: "Mia Okada", email: "mia@example.com" });
    app.buyer.setCoField({ check: "ok" });
    await app.buyer.hold();
    await v();
    app.buyer.setTicket(0, { name: "Mia Okada" });
    app.buyer.setTicket(1, { name: "Kai Renner" });
    return { app, demo, v };
  }

  it("says nothing of reviews while the venue asks nobody", async () => {
    const { v } = await open(false);
    expect((await v())["co"]["rvOn"]).toBe(false);
  });

  it("says it with the venue's address, and sends the buyer's no with Order and pay: that order is never asked", async () => {
    const { app, demo, v } = await open(true);
    const co = (await v())["co"];
    expect(co["rvOn"]).toBe(true);
    const email = String(demo.world.all("settings")[0]!["contact_email"]);
    expect(co["rvLine"]).toBe(`After the show we'll e-mail you to ask for a review, with one reminder. You can say no at any time, at no cost: use the link in that e-mail or write to ${email}.`);
    expect(co["rvLine"]).not.toMatch(/free/i);
    expect(co["noReview"]).toBe(false);
    co["toggleNoReview"]();
    expect((await v())["co"]["noReview"]).toBe(true);
    const id = app.state.co!.orderId!;
    await app.buyer.confirm();
    await v();
    const order = demo.world.get("orders", id)!;
    expect([order["made_via"], order["no_review_request"], order["review_may"]]).toEqual(["online", true, 0]);
  });

  it("sends nothing of it unticked: the order bought on the site may be asked", async () => {
    const { app, demo, v } = await open(true);
    const id = app.state.co!.orderId!;
    await app.buyer.confirm();
    await v();
    const order = demo.world.get("orders", id)!;
    expect([order["made_via"], order["no_review_request"], order["customer_id"] !== null, order["review_may"]]).toEqual(["online", false, true, 1]);
  });
});

describe("the reviews on the site", () => {
  async function site(path: string, hash = "", before: (demo: DemoAdminium) => void = () => undefined) {
    const demo = new DemoAdminium();
    before(demo);
    const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: "en-US", theme: "dark" });
    app.demo = { onClock: (fn) => demo.onClock(fn) };
    await app.start({ timers: false });
    await app.arrive(path, hash);
    const v = async (): Promise<V> => {
      for (let i = 0; i < 6; i += 1) {
        renderVals(app);
        await app.idle();
      }
      return renderVals(app) as V;
    };
    return { app, demo, v };
  }
  /** The number of an order scanned at its show's door and not reviewed yet, and of one never scanned. */
  const numbers = (demo: DemoAdminium) => {
    const w = demo.world;
    const came = new Set(w.all("check_ins").map((c) => c["order_id"]));
    const open = w.all("orders").find((o) => came.has(o.id) && (o["reviewed_at"] ?? null) === null)!;
    const never = w.all("orders").find((o) => !came.has(o.id))!;
    return { open: String(open["number"]), never: String(never["number"]), show: String(w.get("events", open["event_id"] as Id)!["name"]) };
  };

  it("opens the reviews page at /reviews, and a review e-mail's page at /review with its code", async () => {
    const page = await site("reviews");
    const out = await page.v();
    expect([out["scr"]["reviews"], out["rv"]["on"], out["rv"]["promise"]]).toEqual([true, true, "now"]);
    expect(out["rv"]["things"].map((t: { name: string }) => t.name)).toContain("Paper Moons");
    const hash = `#${DEMO_REVIEW_LINK}${numbers(page.demo).open}&star=4`;
    const link = await site("review", hash);
    const lv = await link.v();
    expect([lv["scr"]["review"], lv["rv"]["hash"]]).toEqual([true, hash]);
  });

  it("promises what the venue's mode does: published at once, or read first; and says which after the send", async () => {
    // A new install's settings (the seed): published at once, flagged ones held.
    expect((await (await site("reviews")).v())["rv"]["promise"]).toBe("now");
    const checking = (demo: DemoAdminium) => {
      demo.world.all("settings")[0]!["reviews_publish"] = "check";
    };
    const first = await site("reviews");
    const n = numbers(first.demo);
    const { v } = await site("review", `#${DEMO_REVIEW_LINK}${n.open}`, checking);
    const rv = (await v())["rv"];
    expect(rv.promise).toBe("checked");
    expect(await rv.send({ stars: 5, title: null, body: "Loud and good." })).toEqual({ state: "waiting" });
  });

  it("draws no reviews page while the venue shows no reviews, and the review page then promises the review stays with the venue", async () => {
    const off = (demo: DemoAdminium) => {
      demo.world.all("settings")[0]!["reviews_public"] = false;
    };
    const page = await site("reviews", "", off);
    const out = await page.v();
    expect([out["scr"]["reviews"], out["rv"]["on"]]).toEqual([false, false]);
    const link = await site("review", `#${DEMO_REVIEW_LINK}WV-S1`, off);
    expect((await link.v())["rv"]["promise"]).toBe("private");
  });

  it("takes one review through a link of an order that came, once; a link of an order that never came does not open", async () => {
    const first = await site("reviews");
    const n = numbers(first.demo);
    const { demo, v } = await site("review", `#${DEMO_REVIEW_LINK}${n.open}`);
    const rv = (await v())["rv"];
    expect(await rv.load()).toMatchObject({ open: true, reviewedAt: null, about: n.show });
    expect(await rv.send({ stars: 4, title: null, body: "Good night." })).toEqual({ state: "published" });
    const again = await demo.audience.readReviewLink!(`${DEMO_REVIEW_LINK}${n.open}`);
    expect(again.open).toBe(false);
    await expect(rv.send({ stars: 5, title: null, body: null })).rejects.toBeTruthy();
    const waiting = demo.reviews.all().find((r) => r["body"] === "Good night.")!;
    expect([waiting["state"], waiting["about_name"]]).toEqual(["published", n.show]);
    await expect(demo.audience.readReviewLink!(`${DEMO_REVIEW_LINK}${n.never}`)).rejects.toMatchObject({ code: "PUBLIC_REF_NOT_FOUND" });
  });

  it("reads the published reviews only, the venue's and each show's", async () => {
    const demo = new DemoAdminium();
    const source = demo.audience.reviewSource!();
    const paper = demo.world.all("events").find((e) => e["name"] === "Paper Moons")!;
    const all = await source.totals(null);
    const show = await source.totals(String(paper.id));
    expect(all).toEqual(show);
    expect(all?.count).toBe(4);
    const page = await source.page({ about: null, stars: null, limit: 10, offset: 0 });
    expect(page.list.map((r) => r.name)).not.toContain(null);
    expect(page.count).toEqual({ rows: 4, atLeast: false });
  });

  it("speaks the module's words, a count picking the plural", async () => {
    setLocale("en-US");
    expect(rvWords("block.count", { n: "1" }, 1)).toBe("1 review");
    expect(rvWords("block.count", { n: "4" }, 4)).toBe("4 reviews");
    expect(rvWords("block.seeAll", { n: "1" }, 1)).toBe("See the review");
    expect(rvWords("form.promiseChecked", { name: "Mia O." })).toBe("We read every review first. If it goes on our site, it shows as “Mia O.”.");
    await loadWords("de-DE");
    setLocale("de-DE");
    expect(rvWords("block.count", { n: "4" }, 4)).toBe("4 Bewertungen");
    setLocale("en-US");
  });
});

describe("the box office's new order: told about review e-mails", () => {
  async function sheet(on: boolean, email: string) {
    const demo = new DemoAdminium();
    asks(demo, on);
    const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "box", { lang: "en-US", theme: "dark" });
    app.demo = { onClock: (fn) => demo.onClock(fn) };
    await app.start({ timers: false });
    const v = async (): Promise<V> => {
      for (let i = 0; i < 8; i += 1) {
        renderVals(app);
        await app.idle();
      }
      return renderVals(app) as V;
    };
    await v();
    const box = boxOf(app);
    const neon = box.world()!.shows.find((s) => s.name === "Neon Circuit")!;
    const std = neon.types.find((t) => t.name === "Standard")!;
    app.openSheet("bxNew", { ev: neon.id, q: { [String(std.id)]: 1 }, names: {}, email, how: "paidnow", err: {}, key: "t-told" });
    return { demo, app, v };
  }

  it("offers the tick, with the sentence to read out, for a priced order of a buyer the venue knows, while it asks", async () => {
    const probe = new DemoAdminium();
    const known = String(probe.world.all("customers")[0]!["email"]);
    const { demo, v } = await sheet(true, known);
    const sh = (await v())["sh"];
    expect(sh["tickOn"]).toBe(true);
    const email = String(demo.world.all("settings")[0]!["contact_email"]);
    expect(sh["tick"]["say"]).toBe(`Read it out: “After the show we'll e-mail you to ask for a review, with one reminder. You can say no at any time, at no cost: use the link in that e-mail or write to ${email}.” Tick only once you have said it.`);
    expect(sh["tick"]["on"]).toBe(false);
    sh["tick"]["go"]();
    expect((await v())["sh"]["tick"]["on"]).toBe(true);
  });

  it("offers no tick while the venue asks nobody, nor for an address the venue knows no buyer by", async () => {
    const probe = new DemoAdminium();
    const known = String(probe.world.all("customers")[0]!["email"]);
    expect((await (await sheet(false, known)).v())["sh"]["tickOn"]).toBe(false);
    expect((await (await sheet(true, "nobody-known@example.com")).v())["sh"]["tickOn"]).toBe(false);
  });
});

describe("the box office's Reviews pane", () => {
  it("is the manager's: every review, publishable only while the site shows reviews and since they went on", async () => {
    const demo = new DemoAdminium();
    const rows = (await demo.boxOffice.reviews!())!;
    expect(rows.map((r) => r["state"]).sort()).toEqual(["hidden", "published", "published", "published", "published", "waiting"]);
    const other = new DemoBoxOffice(demo.engine, { name: "Ana", roles: ["box-office"], email: "ana@waveform.example" }, null, demo.reviews);
    expect(await other.reviews()).toBeNull();
    const waiting = rows.find((r) => r["state"] === "waiting")!;
    expect(mayPublish({ reviews_public: true, reviews_public_since: null }, waiting)).toBe(true);
    expect(mayPublish({ reviews_public: 0 }, waiting)).toBe(false);
    expect(mayPublish({ reviews_public: 1, reviews_public_since: "2999-01-01T00:00:00Z" }, waiting)).toBe(false);
    const done = await demo.boxOffice.setReview!(waiting.id, { state: "published" });
    expect(done["state"]).toBe("published");
  });

  it("says why a review waits, and lets only someone with no role of the app delete one, with a reason", async () => {
    const demo = new DemoAdminium();
    const rows = (await demo.boxOffice.reviews!())!;
    const held = rows.find((r) => r["state"] === "waiting")!;
    const notes = await demo.boxOffice.reviewHolds!([held.id]);
    expect(notes.get(String(held.id))).toMatchObject({ reasons: ["phone"], held: true });
    await expect(demo.boxOffice.deleteReview!(held.id, "looks-fake")).rejects.toMatchObject({ status: 403 });
    const admin = new DemoBoxOffice(demo.engine, { name: "Sam", roles: [], email: "sam@waveform.example" }, null, demo.reviews);
    await admin.deleteReview(held.id, "looks-fake");
    expect((await admin.reviews())!.map((r) => r.id)).not.toContain(held.id);
  });

  it("hands the pane whether this person moderates, and saves the venue's review settings", async () => {
    const demo = new DemoAdminium();
    const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "box", { lang: "en-US", theme: "dark" });
    await app.start({ timers: false });
    for (let i = 0; i < 6; i += 1) {
      renderVals(app);
      await app.idle();
    }
    const props = reviewsPaneVals(boxOf(app));
    expect(props.mayEdit).toBe(true);
    // The demo's manager holds a role of the app: Adminium would refuse her a delete, so the pane offers none.
    expect(props.deleteReview).toBeUndefined();
    expect(props.locale).toBe("en-US");
    expect((await props.reviews())?.length).toBe(6);
    expect(await props.save({ reviews_on: true })).toBe(true);
    expect(demo.world.all("settings")[0]!["reviews_on"]).toBe(true);
  });
});
