/**
 * The venue's legal parts on the audience site, over the demo's Adminium (product research, not legal advice): the
 * band links only the pages written, then the withdrawal information and "Cancel a contract" while the EU's parts
 * show and the venue sells a course; a legal page draws the venue's text (the terms with how the contract is made,
 * open); before every contract button "How your contract is made" (folded) and what to read; the version the page
 * showed goes with the hold and with "Order and pay", and a moved version is said with nothing ordered; "Cancel a
 * contract" takes the declaration in two steps.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { DemoAdminium } from "../demo/adminium.ts";
import { NO_LEGAL } from "../data/wire.ts";
import { bandLinks, legalPageOf, stepsFor, withdrawOn } from "./legal.ts";
import { renderVals } from "./vals/base.ts";
import { WaveApp } from "./wave.ts";

afterEach(() => new Promise<void>((done) => setTimeout(done, 0)));

vi.setConfig({ testTimeout: 60_000 });

type V = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function open(opts: { training?: boolean; sellsEu?: boolean | null; lang?: string } = {}) {
  const demo = new DemoAdminium();
  if (opts.training === true) for (const e of demo.world.all("events")) if (e["slug"] === "home-studio-basics") e["training"] = true;
  if (opts.sellsEu !== undefined) demo.world.all("settings")[0]!["sells_eu"] = opts.sellsEu;
  const app = new WaveApp({ audience: demo.audience, boxOffice: demo.boxOffice, door: demo.door }, "audience", { lang: opts.lang ?? "en-US", theme: "dark" });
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
  return { app, demo, v };
}

/** A held checkout of two Standard for Neon Circuit, the names in. */
async function held(app: WaveApp, v: () => Promise<V>, name = "Neon Circuit") {
  const show = app.world()!.shows.find((s) => s.name === name)!;
  const type = show.types.find((t) => t.short === "Standard") ?? show.types[0]!;
  app.setState({ sel: { [`${String(show.id)}:${String(type.id)}`]: 2 } });
  app.startCheckout(show);
  await v();
  app.buyer.setBuyer({ name: "Mia Okada", email: "mia@example.com" });
  app.buyer.setCoField({ check: "ok" });
  await app.buyer.hold();
  await v();
  app.buyer.setTicket(0, { name: "Mia Okada" });
  app.buyer.setTicket(1, { name: "Kai Renner" });
}

describe("the legal band", () => {
  it("links each written page, in the band's order, and the footer's read-only links are the same", async () => {
    const { v } = await open();
    const out = await v();
    expect(out["band"]["on"]).toBe(true);
    expect(out["band"]["label"]).toBe("Legal");
    expect((out["band"]["links"] as V[]).map((l) => [l["label"], l["path"]])).toEqual([
      ["Legal notice", "legal/legal-notice"],
      ["Terms and conditions", "legal/terms"],
      ["Privacy", "legal/privacy"],
    ]);
    expect(out["slotFooter"]["legal"]).toEqual([
      { label: "Legal notice", to: "legal-notice" },
      { label: "Terms and conditions", to: "terms" },
      { label: "Privacy", to: "privacy" },
    ]);
  });

  it("never links a page not written; with nothing to link it is no band at all", async () => {
    const { app, v } = await open();
    const w = app.world()!;
    expect(bandLinks({ ...w, legal: { ...w.legal, texts: { privacy: "Ours." } } }).map((l) => l.to)).toEqual(["privacy"]);
    expect(bandLinks({ ...w, legal: NO_LEGAL })).toEqual([]);
    expect(bandLinks(null)).toEqual([]);
    void v;
  });

  it("adds the withdrawal information and Cancel a contract only for a venue that sells a course, while the EU's parts show", async () => {
    const plain = await open();
    expect(withdrawOn(plain.app.world())).toBe(false);
    const course = await open({ training: true });
    expect(withdrawOn(course.app.world())).toBe(true);
    const out = await course.v();
    expect((out["band"]["links"] as V[]).map((l) => l["label"]).slice(-2)).toEqual(["Withdrawal information", "Cancel a contract"]);
    // The owner said the venue sells to no consumers in the EU: neither; left unsaid, both (the legal kit's rule).
    expect(withdrawOn((await open({ training: true, sellsEu: false })).app.world())).toBe(false);
    expect(withdrawOn((await open({ training: true, sellsEu: null })).app.world())).toBe(true);
    // In German, the law's own words.
    const de = await open({ training: true, lang: "de-DE" });
    expect(((await de.v())["band"]["links"] as V[]).map((l) => l["label"])).toEqual(["Impressum", "Allgemeine Geschäftsbedingungen", "Datenschutz", "Widerrufsbelehrung", "Vertrag widerrufen"]);
  });
});

describe("a legal page", () => {
  it("is read from its address, a rules screen of its own, and an unknown page is the page nobody found", async () => {
    expect([legalPageOf("legal/terms"), legalPageOf("/legal/privacy/"), legalPageOf("legal/withdrawal"), legalPageOf("legal/other"), legalPageOf("legal/terms/x")]).toEqual(["terms", "privacy", "withdrawal", null, null]);
    const { app, v } = await open();
    await app.arrive("legal/terms", "");
    let out = await v();
    expect([out["view"], app.state.page]).toEqual(["legal", "terms"]);
    expect(out["lg"]["title"]).toBe("Terms and conditions");
    expect(JSON.stringify(out["lg"]["blocks"])).toContain("A ticket is for the show");
    // The terms page ends with how the contract is made, open.
    expect([out["lg"]["stepsOn"], out["lg"]["steps"]["title"]]).toEqual([true, "How your contract is made"]);
    expect(out["band"]["links"].find((l: V) => l["cur"])["path"]).toBe("legal/terms");
    app.setState({ page: "other" });
    out = await v();
    expect(out["view"]).toBe("404");
  });

  it("says a page not written is not written yet", async () => {
    const { app, demo, v } = await open();
    demo.legal.versions.at(-1)!.texts = { terms: "Ours." };
    await app.rereadLegal();
    app.openLegal("privacy");
    const out = await v();
    expect([out["lg"]["textOn"], out["lg"]["missingOn"], out["lg"]["missing"]]).toEqual([false, true, "Waveform has not written this page yet."]);
  });

  it("draws the law's withdrawal information with the venue in it, and the model form after it", async () => {
    const { app, v } = await open({ training: true });
    app.openLegal("withdrawal");
    const out = await v();
    expect(out["lg"]["title"]).toBe("Withdrawal information");
    const text = JSON.stringify(out["lg"]["sections"]);
    expect(text).toContain("You have the right to withdraw from this contract within 14 days");
    expect(text).toContain("Waveform");
    expect(out["lg"]["formTitle"]).toBe("Model withdrawal form");
    expect(out["lg"]["blocks"]).toEqual([]);
  });
});

describe("before a contract button", () => {
  it("says how the contract is made from the venue's facts, and names the pages to read", async () => {
    const steps = stepsFor({ page: { name: "My tickets", href: "https://tickets.example/my-tickets" } });
    expect(steps.missing).toEqual([]);
    expect(steps.markdown).toContain("Press “Order and pay”");
    expect(steps.markdown).toContain("[My tickets](https://tickets.example/my-tickets)");
    expect(stepsFor({ page: null }).missing).toEqual([]);
    const { app, v } = await open();
    await held(app, v);
    const out = await v();
    const before = out["co"]["before"];
    expect(before["steps"]["title"]).toBe("How your contract is made");
    expect([before["readOn"], (before["read"] as V[]).map((r) => r["label"])]).toEqual([true, ["Terms and conditions", "Privacy"]]);
    expect(before["movedOn"]).toBe(false);
  });

  it("sends the version shown with the hold and at Order and pay, and the order keeps it, accepted", async () => {
    const { app, demo, v } = await open();
    await held(app, v);
    const id = app.state.co!.orderId!;
    expect(demo.world.get("orders", id)!["legal_version"]).toBe("lgv_demo_1");
    expect(demo.world.get("orders", id)!["legal_assumed"]).toBe(false);
    await app.buyer.confirm();
    await v();
    expect(app.state.scr).toBe("going");
    expect(demo.world.get("orders", id)!["legal_version"]).toBe("lgv_demo_1");
  });

  it("says a moved version above the hold, holds nothing, reads the texts again, and the next press takes the new one", async () => {
    const { app, demo, v } = await open();
    const orders = demo.world.all("orders").length;
    // The venue published new texts three hours ago, past the two hours the version on the page is still taken.
    demo.legal.publish(demo.now - 3 * 3_600_000);
    const show = app.world()!.shows.find((s) => s.name === "Neon Circuit")!;
    const type = show.types.find((t) => t.short === "Standard")!;
    app.setState({ sel: { [`${String(show.id)}:${String(type.id)}`]: 2 } });
    app.startCheckout(show);
    await v();
    app.buyer.setBuyer({ name: "Mia Okada", email: "mia@example.com" });
    app.buyer.setCoField({ check: "ok" });
    await app.buyer.hold();
    let out = await v();
    expect([app.state.co!.phase, demo.world.all("orders").length]).toEqual(["details", orders]);
    expect(out["co"]["before"]["movedOn"]).toBe(true);
    expect(out["co"]["before"]["movedTxt"]).toBe("Our legal texts changed while you were ordering. Nothing is ordered yet: read them as they are now, then press “Hold my tickets — 2 × Standard” again.");
    expect(app.world()!.legal.version).toBe(2);
    await app.buyer.hold();
    out = await v();
    expect(app.state.co!.phase).toBe("held");
    expect(out["co"]["before"]["movedOn"]).toBe(false);
    expect(demo.world.get("orders", app.state.co!.orderId!)!["legal_version"]).toBe("lgv_demo_2");
  });

  it("accepts at Order and pay a newer version than the hold's, stamped again", async () => {
    const { app, demo, v } = await open();
    await held(app, v);
    const id = app.state.co!.orderId!;
    // Published a minute ago, and read by the page (as after a moved press): "Order and pay" sends it.
    demo.legal.publish(demo.now - 60_000);
    await app.rereadLegal();
    await app.buyer.confirm();
    await v();
    expect(app.state.scr).toBe("going");
    expect(demo.world.get("orders", id)!["legal_version"]).toBe("lgv_demo_2");
  });

  it("opens a page from the checkout and comes back to it as it was", async () => {
    const { app, v } = await open();
    await held(app, v);
    const before = (await v())["co"]["before"];
    (before["read"] as V[])[0]!["go"]();
    let out = await v();
    expect([app.state.scr, app.state.page, out["lg"]["backOn"], out["lg"]["backTxt"]]).toEqual(["legal", "terms", true, "Back to checkout"]);
    out["lg"]["back"]();
    out = await v();
    expect([app.state.scr, app.state.co?.phase]).toEqual(["checkout", "held"]);
  });
});

describe("Cancel a contract", () => {
  it("holds the declaration to the kit's rules, shows it back, then takes it with the locked press", async () => {
    const { app, v } = await open({ training: true });
    await app.arrive("cancel", "");
    let out = await v();
    expect([out["view"], out["cx"]["title"], out["cx"]["formOn"]]).toEqual(["cancel", "Cancel a contract", true]);
    app.withdraw.next();
    out = await v();
    expect(out["cx"]["errs"]).toEqual({ name: "Add your name", order_ref: "Add the order number from your e-mail", email: "Add the address for your receipt" });
    expect(out["cx"]["errSumTxt"]).toBe("3 things need fixing above.");
    app.withdraw.setValue("name", "Mia Okada");
    app.withdraw.setValue("order_ref", "WV-123456789");
    app.withdraw.setValue("scope", "some");
    app.withdraw.setValue("which", "www.example.com");
    app.withdraw.setValue("email", "mia@example.com");
    app.withdraw.next();
    out = await v();
    expect(out["cx"]["errs"]).toEqual({ order_ref: "An order number has at most 8 digits", which: "Use letters, digits and ordinary punctuation only: no web or e-mail address" });
    app.withdraw.setValue("order_ref", "WV-S8790");
    app.withdraw.setValue("which", "Kai's ticket");
    app.withdraw.next();
    out = await v();
    expect(out["cx"]["checkOn"]).toBe(true);
    expect((out["cx"]["rows"] as V[]).map((r) => r["value"])).toEqual(["Mia Okada", "WV-S8790", "Some tickets", "Kai's ticket", "mia@example.com"]);
    expect(out["cx"]["confirmTxt"]).toBe("Confirm the cancellation");
    await app.withdraw.send();
    out = await v();
    expect(out["cx"]["doneOn"]).toBe(true);
    expect(out["cx"]["doneTxt"]).toMatch(/^Reference WD-1001, received .+ A receipt is on its way to mia@example.com: it repeats what you sent\.$/);
  });
});

describe("the box office's Today", () => {
  it("tells the manager which legal texts are still needed, in the legal kit's words, and tickets sell all the same", async () => {
    const { app, demo, v } = await open();
    demo.legal.versions.at(-1)!.texts = { privacy: "Ours." };
    app.setPersona("box");
    let out: V = {};
    for (let i = 0; i < 6; i += 1) out = await v();
    const need = (out["td"]["needs"] as V[]).find((n) => n["id"] === "legal")!;
    expect(need["title"]).toBe("Legal texts this app still needs");
    expect((need["items"] as V[]).map((i) => i["txt"])).toEqual(["no legal notice", "no terms"]);
    expect(need["sub"]).toBe("Write them in Adminium: Studio › Legal texts.");
    // A venue that sells to no consumers in the EU is not told it lacks the terms.
    demo.world.all("settings")[0]!["sells_eu"] = false;
    app.refresh("box:legal");
    for (let i = 0; i < 6; i += 1) out = await v();
    expect(((out["td"]["needs"] as V[]).find((n) => n["id"] === "legal")!["items"] as V[]).map((i) => i["txt"])).toEqual(["no legal notice"]);
  });

  it("tells nothing to a box office role that may not write them, nor where every text is written", async () => {
    const written = await open();
    written.app.setPersona("box");
    let out: V = {};
    for (let i = 0; i < 6; i += 1) out = await written.v();
    expect((out["td"]["needs"] as V[]).map((n) => n["id"])).not.toContain("legal");
    const demo = new DemoAdminium();
    demo.legal.versions.at(-1)!.texts = {};
    const { DemoBoxOffice } = await import("../demo/sides.ts");
    const clerk = new DemoBoxOffice(demo.engine, { name: "Sam", roles: ["box-office"], email: null }, demo.legal);
    expect(await clerk.legalNeeds()).toBeNull();
    expect(await demo.boxOffice.legalNeeds()).toEqual({ missing: ["legal_notice", "privacy", "terms"], identityMissing: false, importFailed: false });
  });
});
