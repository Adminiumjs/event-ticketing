/**
 * The audience's door into a real Adminium: the public API through the
 * venue's four browser keys, as `surface-config.json` serves them.
 *
 *   customer  the site's own key: the venue and its shows, what is left,
 *             buying, joining a waitlist or a reminder, signing in by an
 *             emailed link, and the signed-in person's own orders and tickets;
 *   link      the key an order's own link opens it by (`…/o#<code>`);
 *   confirm   a transfer checkout's emailed confirm link (`…/confirm#<code>`);
 *   ticket    a ticket sent to a friend (`…/t#<code>`).
 *
 * A session belongs to the key that opened it, so each key has its own
 * client, and the tab keeps each one's session across a reload (the client
 * hands it over; `sessionStorage` holds it). Every figure is Adminium's: a
 * price from its dry run, an order's number and total from its reply. A
 * refusal reaches the screens as an `ApiError` with the public API's code.
 */
import { browserKey, KEYS } from "../browser-keys.ts";
import { createPublicClient, pictureUrl, PublicApiError, type HeldSession, type PublicClient, type Row as ClientRow } from "@adminiumjs/public-client";

import { EARS, isSurfaceRefusal, listenForSurface, type SurfaceEars } from "../app/gate.ts";
import { readPages, type PageEntry, type PagesAt, type ServedPage } from "../app/pages.ts";
import type { AudiencePort, BankDoor, OrderChange, OrderWithTickets, Person, Venue } from "./ports.ts";
import { publicRefs, REVIEW_REFS, type Refs } from "./publicRefs.ts";
import { reviewsSource, takenOf, type RvOpen, type RvSent, type RvSource, type RvTaken } from "../reviews-module/index.ts";
import { ApiError, NO_LEGAL, type ClaimReply, type Config, type Id, type LegalKind, type LegalTexts, type OrderBody, type OrderReply, type QuoteReply, type Row, type TypeLeft, ticketRows, type WithdrawalBody, type WithdrawalReply } from "./wire.ts";

export interface AudienceConfig {
  /** Where the public API is: `""` for this same origin. */
  baseUrl: string;
  /** The `customer` key. */
  publishableKey: string;
  /** The app's other browser keys, by what they open: `link`, `confirm`, `ticket`. */
  publicKeys?: Readonly<Record<string, string>>;
  /** The app's tables' real names by their short ones. */
  tables?: Readonly<Record<string, string>>;
  /** Whether an add-on that draws receipts is attached to the app (the hosted page's configuration says). */
  receipts?: boolean;
  /** Someone who manages payments rehearsing the checkout: their staff session's token, carried on every write. */
  rehearsal?: { csrfToken: string };
  /** Where this install's live Landing pages are read, while it serves any (the served config's `pages`). */
  pages?: PagesAt;
}

export interface AudienceOptions {
  fetch?: typeof fetch;
  storage?: Storage | null;
  /** What hears the customer surface's refusals (tests); the site's own gate by default (`../app/gate.ts`). */
  ears?: SurfaceEars;
}

type Key = "customer" | "link" | "confirm" | "ticket";

const PAGE = 200;
/** How many shows one availability ask names. */
const SHOWS_PER_ASK = 20;
/** The order states a person's own list shows (a checkout still open or let go is not an order yet). */
const LIVE_OR_PAST = ["door", "awaiting_transfer", "overdue", "no_charge", "paid", "offered", "released", "cancelled", "not_collected"];
/** The columns the public door answers as decimal strings, read as numbers here. */
const MONEY = new Set(["price", "subtotal", "discount", "adjusted", "total", "collected", "paid_in", "online_in", "refunded", "balance", "due", "code_value", "live_price", "live_discount", "received", "owed_door", "owed_transfer", "owed_overdue"]);

/** A row as the screens read one: ids and money as numbers. */
export function rowOf(row: ClientRow): Row {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if ((k === "id" || k.endsWith("_id")) && typeof v === "string" && /^\d+$/.test(v)) out[k] = Number(v);
    // Money by its name, when it is a number: a message's `due` is a moment, a ticket's is money.
    else if (MONEY.has(k) && typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v)) out[k] = Number(v);
    else out[k] = v;
  }
  return out as Row;
}

/**
 * The public client's refusal as the screens read one. A moved legal version (`LEGAL_VERSION_MOVED`) carries the
 * newest number as `params.latest`, read through the client's own reading of it.
 */
export function asApiError(error: unknown): unknown {
  if (error instanceof PublicApiError) {
    const moved = error.legalVersionMoved;
    // A sign-in link (or its code) for another customer surface: where it opens, as the client reads it (`home`).
    const elsewhere = error.code === "SURFACE_ELSEWHERE" ? error.elsewhere : null;
    return new ApiError(error.status, error.code, { ...(error.params ?? {}), ...(moved === null ? {} : { latest: moved.latest }), ...(elsewhere === null ? {} : { home: elsewhere.home }) }, error.message);
  }
  return error;
}

/** The order's column for the version of the legal texts the buyer was shown. */
const LEGAL_COLUMN = "legal_version";

/**
 * The version to send through a door: the number the page showed, only where this install's own config names the
 * order's column for that door's ref (`config().legal.legalVersion`), else nothing. One customer build serves every
 * install of the app: an install on 0.2.7 names none, and takes none.
 */
export async function versionToSend(client: Pick<PublicClient, "config">, ref: string, shown: number | null | undefined): Promise<Record<string, string>> {
  if (shown === null || shown === undefined) return {};
  try {
    const column = (await client.config()).legal?.legalVersion?.[ref];
    return column === LEGAL_COLUMN ? { [LEGAL_COLUMN]: String(shown) } : {};
  } catch {
    return {};
  }
}

const LEGAL_KINDS: readonly LegalKind[] = ["legal_notice", "privacy", "terms"];

/** The venue's legal texts through a key: the kinds with words, the business; any refusal (an older install) reads as none. */
export async function legalOf(client: Pick<PublicClient, "legal">): Promise<LegalTexts> {
  try {
    const got = await client.legal();
    const texts: LegalTexts["texts"] = {};
    for (const kind of LEGAL_KINDS) {
      const body = got.texts[kind]?.body ?? "";
      if (body.trim() !== "") texts[kind] = body;
    }
    const id = got.identity;
    return {
      version: got.version,
      texts,
      business: id === null ? null : { ...(id.name === undefined ? {} : { name: id.name }), ...(id.address === undefined ? {} : { address: id.address }), ...(id.email === undefined ? {} : { email: id.email }), ...(id.phone === undefined ? {} : { phone: id.phone }) },
    };
  } catch {
    return NO_LEGAL;
  }
}

async function answer<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw asApiError(error);
  }
}

/**
 * A list the customer surface keeps from this visitor (`SURFACE_*`), read as none: behind its gate the site still draws
 * the venue's name and address (the settings are open on every surface) and the gate's own screen.
 */
async function gated(rows: Promise<Row[]>): Promise<Row[]> {
  try {
    return await rows;
  } catch (error) {
    if (isSurfaceRefusal(error)) return [];
    throw error;
  }
}

/** Every row of a list, a page at a time. */
async function all(client: PublicClient, ref: string, options: { code?: string } = {}): Promise<Row[]> {
  const rows: Row[] = [];
  for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
    const got = await client.list(ref, { limit: PAGE, offset, ...options });
    rows.push(...got.data.map(rowOf));
    if (got.data.length < PAGE) break;
  }
  return rows;
}

/** The tab's storage, or none (a private window, a test). */
/**
 * Whether this install's own config lists `column` as writable on `ref`: false when it does not say, or cannot be
 * read. One customer bundle serves every install of the app, so a field a newer version added is sent only where
 * the install says it takes it.
 */
export async function takes(client: Pick<PublicClient, "config">, ref: string, column: string): Promise<boolean> {
  try {
    return ((await client.config()).refs[ref]?.writable ?? []).includes(column);
  } catch {
    return false;
  }
}

function tabStorage(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** A door's kept session, per install (`../browser-keys.ts`). */
const sessionKey = (key: Key): string => browserKey(`${KEYS.session}.${key}`);

function keptSession(storage: Storage | null, key: Key): HeldSession | undefined {
  try {
    const raw = storage?.getItem(sessionKey(key));
    if (raw === null || raw === undefined) return undefined;
    const s = JSON.parse(raw) as Partial<HeldSession>;
    return typeof s.token === "string" && typeof s.expiresAt === "number" && s.expiresAt > Date.now() ? (s as HeldSession) : undefined;
  } catch {
    return undefined;
  }
}
function keepSession(storage: Storage | null, key: Key, session: HeldSession | null): void {
  try {
    if (session === null) storage?.removeItem(sessionKey(key));
    else storage?.setItem(sessionKey(key), JSON.stringify(session));
  } catch {
    // storage refused: the session lasts as long as the page
  }
}

export class AdminiumAudience implements AudiencePort {
  private readonly clients: Partial<Record<Key, PublicClient>> = {};
  private readonly refs: Refs;
  /** Adminium's address, for the address of a picture a row serves (the venue's logo). */
  private readonly baseUrl: string;
  /** The order this tab's own link (or a checkout it made) opened. */
  private openedId: Id | null = null;
  /** Each ticket's order, as last read: which door a change to it goes through. */
  private orderOfTicket = new Map<Id, Id>();
  /** The codes a show's page unlocked types with: sent when asking what is left. */
  private codes = new Map<Id, string>();
  private endedListeners: ((reason: string) => void)[] = [];
  /** Each key's browser key, for a download the page makes itself. */
  private readonly keys: Partial<Record<Key, string>> = {};
  private readonly fetchImpl: typeof fetch;
  private readonly receiptsOn: boolean;
  /** The venue's Landing pages, read where the config says; none while it names no place. */
  private readonly pages: ReturnType<typeof readPages> | null;

  constructor(config: AudienceConfig, options: AudienceOptions = {}) {
    this.refs = publicRefs(config.tables);
    // Every answer heard for the customer surface's own reasons (`../app/gate.ts`): a refusal moves the gate. The
    // answer reaches the client untouched.
    this.fetchImpl = listenForSurface(options.fetch ?? ((input, init) => fetch(input, init)), options.ears ?? EARS);
    this.receiptsOn = config.receipts === true;
    this.baseUrl = config.baseUrl;
    this.pages = config.pages === undefined ? null : readPages(config.pages, this.fetchImpl);
    const storage = options.storage === undefined ? tabStorage() : options.storage;
    const keys: Record<Key, string | undefined> = {
      customer: config.publishableKey,
      link: config.publicKeys?.["link"],
      confirm: config.publicKeys?.["confirm"],
      ticket: config.publicKeys?.["ticket"],
    };
    for (const key of Object.keys(keys) as Key[]) {
      const publishableKey = keys[key];
      if (publishableKey === undefined || publishableKey === "") continue;
      const kept = keptSession(storage, key);
      const client = createPublicClient({
        baseUrl: config.baseUrl,
        publishableKey,
        fetch: this.fetchImpl,
        ...(kept === undefined ? {} : { session: kept }),
        // A rehearsal's writes are the staff member's own, on the staff address: they carry their session's token.
        ...(config.rehearsal === undefined ? {} : { csrfToken: config.rehearsal.csrfToken }),
        onSessionChange: (session) => keepSession(storage, key, session),
        onSessionEnded: (reason) => {
          for (const listener of this.endedListeners) listener(String(reason));
        },
        // The customer key's writes ask a person check: solved before sending rather than after a refusal.
        ...(key === "customer" ? { humanCheck: { refs: [this.refs.buy, this.refs.join, this.refs.remind, this.refs.withdraw], claim: true } } : {}),
      });
      if (client !== null) {
        this.clients[key] = client;
        this.keys[key] = publishableKey;
      }
    }
    if (this.clients.customer === undefined) throw new Error("the audience's pages need Adminium's address and the venue's browser key");
  }

  /** Called when a session this tab held was ended elsewhere (signed out everywhere, details deleted). */
  onSessionEnded(listener: (reason: string) => void): void {
    this.endedListeners.push(listener);
  }

  private get customer(): PublicClient {
    return this.clients.customer!;
  }
  private client(key: Key): PublicClient {
    const c = this.clients[key];
    if (c === undefined) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", {}, `This venue opens nothing by a ${key} link.`);
    return c;
  }
  /** Whether a change to this order goes through its own link (the link this tab opened it by). */
  private byLink(orderId: Id | undefined): boolean {
    return this.clients.link !== undefined && this.openedId !== null && (orderId === undefined || String(orderId) === String(this.openedId));
  }
  private remember(tickets: Row[]): Row[] {
    for (const t of tickets) this.orderOfTicket.set(t.id, t["order_id"] as Id);
    return tickets;
  }

  // ── the venue ─────────────────────────────────────────────────────────────

  config(): Promise<Config> {
    return answer(async () => {
      // Behind a closed surface's gate the config may be refused: the site then draws the gate, in the zone-free defaults.
      const c = await this.customer.config().catch((error: unknown) => {
        if (isSurfaceRefusal(error)) return { timezone: "UTC", currency: null } as Partial<Awaited<ReturnType<PublicClient["config"]>>> as Awaited<ReturnType<PublicClient["config"]>>;
        throw error;
      });
      return { timezone: c.timezone, currency: c.currency ?? "", ...(c.now === undefined ? {} : { now: c.now }), receipts: this.receiptsOn };
    });
  }

  venue(): Promise<Venue> {
    return answer(async () => {
      const r = this.refs;
      const c = this.customer;
      // The legal texts with the venue: the band is drawn with the first paint, never after it.
      // The settings are open on every surface; the rest is the surface's to give: behind its gate a list it keeps from
      // this visitor is none, and the site draws the gate in the venue's name.
      const [settings, rooms, events, days, acts, times, types, questions, legal] = await Promise.all([
        // (An install whose manifest predates that, behind a gate: none, and the site says the app's own name.)
        gated(all(c, r.settings)),
        gated(all(c, r.rooms)),
        gated(all(c, r.events)),
        gated(all(c, r.days)),
        gated(all(c, r.acts)),
        gated(all(c, r.actTimes)),
        gated(all(c, r.types)),
        gated(all(c, r.questions)),
        legalOf(c),
      ]);
      const timed = new Map(times.map((a) => [a.id, a]));
      const row = settings[0] ?? ({ id: 0 } as Row);
      // The logo is a picture served with the row: its address, from the key's own config (an install that serves no
      // logo has none, and the site draws its waveform).
      const logo = row["logo"];
      const logoUrl = logo === null || logo === undefined || logo === "" ? null : await c.config().then((config) => pictureUrl(this.baseUrl, config, r.settings, String(row.id), "logo", logo), () => null);
      return {
        settings: row,
        logoUrl,
        rooms,
        events,
        days,
        // The acts by name, with their times once the show's set times are up.
        acts: acts.map((a) => ({ ...a, starts_at: timed.get(a.id)?.["starts_at"] ?? null, ends_at: timed.get(a.id)?.["ends_at"] ?? null, sets_published: timed.has(a.id) })),
        types,
        questions,
        legal,
      };
    });
  }

  /** The legal texts as published now (never cached: a publish shows on the next read). */
  /** The venue's live Landing pages (none while the install serves none). */
  landingPages(): Promise<PageEntry[]> {
    return this.pages?.list() ?? Promise.resolve([]);
  }
  /** One live Landing page by its address; null for a draft, a page switched off, a page nobody made, or no pages at all. */
  landingPage(address: string): Promise<ServedPage | null> {
    return this.pages?.page(address) ?? Promise.resolve(null);
  }

  legal(): Promise<LegalTexts> {
    return legalOf(this.customer);
  }

  /** "Cancel a contract": the declaration as typed, through the customer key on every surface. */
  withdraw(body: WithdrawalBody, clientKey: string): Promise<WithdrawalReply> {
    return answer(async () => {
      const row = await this.customer.create(this.refs.withdraw, { ...body, client_key: clientKey } as unknown as ClientRow);
      return { number: String(row["number"] ?? ""), receivedAt: typeof row["received_at"] === "string" ? row["received_at"] : null };
    });
  }

  // ── reviews ────────────────────────────────────────────────────────────────

  /**
   * A call on the site's own key with the page's own fetch, its JSON answered. Never the client's `list()` for a
   * counted list (its rows come back lost); the review link's two calls are no entry of the client's either.
   */
  private async raw<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = { authorization: `Bearer ${this.keys.customer ?? ""}`, ...(init.body === undefined ? {} : { "content-type": "application/json" }) };
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, { ...init, headers });
    } catch (cause) {
      throw new ApiError(0, "PUBLIC_NETWORK_UNAVAILABLE", {}, `could not reach ${this.baseUrl}: ${String(cause)}`);
    }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; params?: Record<string, unknown>; details?: Record<string, unknown> } } | null;
    if (!res.ok) {
      const err = body?.error ?? {};
      throw new ApiError(res.status, err.code ?? "PUBLIC_QUERY_REFUSED", err.params ?? err.details ?? {}, err.message ?? "refused");
    }
    return body as T;
  }

  private reviewSource$: RvSource | null = null;

  reviewSource(): RvSource {
    this.reviewSource$ ??= reviewsSource((path) => this.raw(path), REVIEW_REFS, "events");
    return this.reviewSource$;
  }

  async readReviewLink(token: string): Promise<RvOpen> {
    return (await this.raw<{ data: RvOpen }>("/api/v1/public/review-link", { method: "POST", body: JSON.stringify({ token }) })).data;
  }

  async sendReviewLink(token: string, review: RvSent): Promise<RvTaken> {
    return takenOf(await this.raw("/api/v1/public/review-link/take", { method: "POST", body: JSON.stringify({ token, stars: review.stars, ...(review.title === null ? {} : { title: review.title }), body: review.body }) }));
  }

  left(eventId: Id): Promise<TypeLeft[]> {
    return answer(async () => {
      const code = this.codes.get(eventId);
      const got = await this.customer.parentAvailability(this.refs.left, { under: String(eventId), ...(code === undefined ? {} : { code }) });
      return got.map((p) => ({
        ticket_type_id: Number(p.id),
        state: p.state === "on" ? "open" : p.state === "soldout" ? "sold_out" : "not_on_sale",
        ...(p.left === undefined ? {} : { left: p.left }),
      }));
    });
  }

  leftAll(eventIds: readonly Id[]): Promise<TypeLeft[]> {
    return answer(async () => {
      const out: TypeLeft[] = [];
      // Twenty shows an ask: an answer holds two hundred rows at most.
      for (let i = 0; i < eventIds.length; i += SHOWS_PER_ASK) {
        const got = await this.customer.parentAvailability(this.refs.left, { under: eventIds.slice(i, i + SHOWS_PER_ASK).map(String).join(",") });
        for (const p of got) {
          out.push({
            ticket_type_id: Number(p.id),
            state: p.state === "on" ? "open" : p.state === "soldout" ? "sold_out" : "not_on_sale",
            ...(p.left === undefined ? {} : { left: p.left }),
          });
        }
      }
      return out;
    });
  }

  unlock(eventId: Id, code: string): Promise<Row[]> {
    return answer(async () => {
      const rows = (await all(this.customer, this.refs.codeTypes, { code })).filter((t) => t["event_id"] === eventId);
      if (rows.length > 0) this.codes.set(eventId, code);
      return rows;
    });
  }

  /** The person check is Adminium's, solved with each write that asks one: nothing to prove ahead. */
  async prove(): Promise<boolean> {
    return true;
  }

  // ── buying ────────────────────────────────────────────────────────────────

  private tree(body: OrderBody) {
    return { values: body.values as ClientRow, children: { tickets: ticketRows(body).map((t) => ({ values: t as unknown as ClientRow })) } };
  }

  quote(body: OrderBody): Promise<QuoteReply> {
    return answer(async () => {
      const got = await this.customer.quote(this.refs.buy, this.tree(body));
      return { data: rowOf(got.data), tickets: (got.children["tickets"] ?? []).map((c) => rowOf(c.data)) };
    });
  }

  buy(body: OrderBody, clientKey: string): Promise<OrderReply> {
    return answer(async () => {
      const write = this.tree(body);
      // The version of the legal texts the page showed, where this install takes it.
      const legal = await versionToSend(this.customer, this.refs.buy, body.legalVersion);
      const got = await this.customer.createTree(this.refs.buy, {
        values: { ...write.values, ...legal, client_key: clientKey },
        children: write.children,
        ...(body.expect === undefined ? {} : { expect: { total: String(body.expect.total) } }),
      });
      const data = rowOf(got.data);
      const tickets = this.remember((got.children["tickets"] ?? []).map((c) => rowOf(c.data)));
      // The order's own link: its session is open already on the link key, so its page needs no claim.
      if (got.link !== null && got.link.session !== null) {
        this.clients.link?.adoptSession({ token: got.link.session, expiresAt: got.link.expiresAt ?? Date.now() + 30 * 60_000 });
        this.openedId = data.id;
      }
      return {
        data,
        tickets,
        ...(got.replayed ? { replayed: true as const } : {}),
        ...(got.link === null || got.replayed ? {} : { link: { key: got.link.key, token: got.link.token } }),
      };
    });
  }

  // ── the order's own link, the confirm link ──────────────────────────────

  private async open(key: Key, token: string): Promise<void> {
    const opened = await this.client(key).openShared(token);
    if (opened === "unknown") throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", {}, "Nothing opens with that link.");
    if (opened === "closed") throw new ApiError(410, "LINK_EXPIRED", {}, "That link no longer opens anything.");
  }

  openOrder(token: string): Promise<ClaimReply> {
    return answer(async () => {
      await this.open("link", token);
      const order = (await all(this.client("link"), this.refs.linkOrder))[0];
      if (order === undefined) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      this.openedId = order.id;
      const held = this.client("link").session();
      return { session: "kept", expiresAt: held?.expiresAt ?? Date.now() + 30 * 60_000, name: (order["buyer_name"] as string | null) ?? null };
    });
  }

  order(): Promise<OrderWithTickets> {
    return answer(async () => {
      const link = this.client("link");
      if (!link.isClaimed()) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      const order = (await all(link, this.refs.linkOrder))[0];
      if (order === undefined) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      this.openedId = order.id;
      const tickets = this.remember((await all(link, this.refs.linkTickets)).filter((t) => t["order_id"] === order.id));
      return { order, tickets };
    });
  }

  payments(): Promise<{ online: boolean; test: boolean }> {
    return answer(async () => {
      const said = await this.customer.payments.available();
      return { online: said.online, test: said.test === true };
    });
  }

  payLink(orderId?: Id): Promise<string> {
    return answer(async () => {
      // Through the door the order is read by: its own link, or the signed-in person's orders.
      const viaLink = this.byLink(orderId);
      const id = orderId ?? this.openedId;
      if (id === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      const client = viaLink ? this.client("link") : this.customer;
      return (await client.payments.start(viaLink ? this.refs.linkOrder : this.refs.myOrders, String(id))).payUrl;
    });
  }

  payState(orderId?: Id): Promise<{ state: "none" | "open" | "confirming" | "paid" | "failed" | "expired"; test: boolean }> {
    return answer(async () => {
      const viaLink = this.byLink(orderId);
      const id = orderId ?? this.openedId;
      if (id === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      const client = viaLink ? this.client("link") : this.customer;
      const said = await client.payments.state(viaLink ? this.refs.linkOrder : this.refs.myOrders, String(id));
      return { state: said.state, test: said.test === true };
    });
  }

  choose(status: "paying" | "door" | "confirming" | "no_charge" | "let_go", keep?: number, orderId?: Id): Promise<Row> {
    return answer(async () => {
      const viaLink = this.byLink(orderId);
      const client = viaLink ? this.client("link") : this.customer;
      const id = orderId ?? this.openedId;
      if (id === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      // Claiming part of a waitlist offer: the places not wanted go back first, for the next in line.
      if (keep !== undefined) {
        const tickets = (await all(client, viaLink ? this.refs.linkTickets : this.refs.myTickets)).filter((t) => String(t["order_id"]) === String(id) && t["status"] === "valid");
        for (const t of tickets.slice(keep)) await client.update(viaLink ? this.refs.linkReturns : this.refs.myReturns, String(t.id), { status: "returned" });
      }
      return rowOf(await client.update(viaLink ? this.refs.linkOrder : this.refs.myOrders, String(id), { status }));
    });
  }

  confirmTransfer(token: string, legalVersion?: number | null): Promise<Row> {
    return answer(async () => {
      const confirm = this.client("confirm");
      await this.open("confirm", token);
      const order = (await all(confirm, this.refs.confirmOrder))[0];
      if (order === undefined || order["status"] !== "confirming") throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      // The confirm page's "Order and pay" makes the duty to pay: it carries the version the page showed, where taken.
      const legal = await versionToSend(confirm, this.refs.confirmOrder, legalVersion);
      return rowOf(await confirm.update(this.refs.confirmOrder, String(order.id), { status: "awaiting_transfer", ...legal }));
    });
  }

  confirmAgain(): Promise<void> {
    return answer(async () => {
      const link = this.client("link");
      if (!link.isClaimed() || this.openedId === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      // Through the order's own link, which keeps working: only the confirm link is made again.
      await link.newLink(this.refs.linkOrder, String(this.openedId));
    });
  }

  openConfirm(token: string): Promise<Row> {
    return answer(async () => {
      await this.open("confirm", token);
      const order = (await all(this.client("confirm"), this.refs.confirmOrder))[0];
      if (order === undefined) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      return order;
    });
  }

  bank(door: BankDoor): Promise<Row> {
    return answer(async () => {
      const [client, ref] = door === "link" ? [this.client("link"), this.refs.linkBank] : door === "confirm" ? [this.client("confirm"), this.refs.confirmBank] : [this.customer, this.refs.bank];
      if (!client.isClaimed()) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      return (await all(client, ref))[0] ?? ({ id: 0 } as Row);
    });
  }

  // ── a ticket's changes ──────────────────────────────────────────────────

  /** The door a change to a ticket goes through: its order's own link, or the signed-in person. */
  private ticketDoor(ticketId: Id): { client: PublicClient; viaLink: boolean } {
    const orderId = this.orderOfTicket.get(ticketId);
    const viaLink = this.clients.link?.isClaimed() === true && this.openedId !== null && (orderId === undefined ? !this.customer.isClaimed() : String(orderId) === String(this.openedId));
    return { client: viaLink ? this.client("link") : this.customer, viaLink };
  }
  private changeTicket(ticketId: Id, values: ClientRow, refs: { link: string; mine: string }): Promise<Row> {
    return answer(async () => {
      const { client, viaLink } = this.ticketDoor(ticketId);
      return rowOf(await client.update(viaLink ? refs.link : refs.mine, String(ticketId), values));
    });
  }
  private get statusRefs() {
    return { link: this.refs.linkTickets, mine: this.refs.myTickets };
  }

  sendTicket(ticketId: Id, email: string, name: string): Promise<Row> {
    return this.changeTicket(ticketId, { status: "offered", pending_email: email.trim().toLowerCase(), pending_name: name }, this.statusRefs);
  }
  takeBack(ticketId: Id): Promise<Row> {
    return this.changeTicket(ticketId, { status: "valid", pending_email: null, pending_name: null }, this.statusRefs);
  }
  askRefund(ticketId: Id): Promise<Row> {
    return this.changeTicket(ticketId, { status: "refund_asked" }, this.statusRefs);
  }
  withdrawRefund(ticketId: Id): Promise<Row> {
    return this.changeTicket(ticketId, { status: "valid" }, this.statusRefs);
  }
  cancelTicket(ticketId: Id, toWaitlist = false): Promise<Row> {
    // On a show that keeps a waitlist the place goes to the next in line, never straight back on sale.
    if (toWaitlist) return this.changeTicket(ticketId, { status: "returned", cancel_cause: "buyer" }, { link: this.refs.linkReturns, mine: this.refs.myReturns });
    return this.changeTicket(ticketId, { status: "cancelled" }, { link: this.refs.linkCancels, mine: this.refs.myCancels });
  }
  nameTicket(ticketId: Id, name: string, answers?: Record<string, string> | null): Promise<Row> {
    return this.changeTicket(ticketId, { holder_name: name, ...(answers === undefined ? {} : { answers }) }, { link: this.refs.linkNames, mine: this.refs.myNames });
  }

  updateOrder(values: OrderChange, orderId?: Id): Promise<Row> {
    return answer(async () => {
      const viaLink = this.byLink(orderId);
      const id = orderId ?? this.openedId;
      if (id === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      const client = viaLink ? this.client("link") : this.customer;
      const ref = viaLink ? this.refs.linkOrder : this.refs.myOrders;
      const { legalVersion, ...send } = values;
      // The early-start ask goes only to an install whose own order entry takes it: one built before the column
      // existed refuses an unknown column, and its checkout must not break on a newer page.
      if (send.early_start !== undefined && !(await takes(client, ref, "early_start"))) delete send.early_start;
      // So does the buyer's "Don't ask me to review this order" (an install from before the review requests takes none).
      if (send.no_review_request !== undefined && !(await takes(client, ref, "no_review_request"))) delete send.no_review_request;
      // "Order and pay" carries the version of the legal texts the page showed, where this install takes it on this door.
      const legal = await versionToSend(client, ref, legalVersion);
      return rowOf(await client.update(ref, String(id), { ...send, ...legal } as ClientRow));
    });
  }

  keep(orderId: Id): Promise<Row> {
    return answer(async () => {
      const viaLink = this.byLink(orderId);
      const now = await this.customer.now();
      return rowOf(await (viaLink ? this.client("link") : this.customer).update(viaLink ? this.refs.linkOrder : this.refs.myOrders, String(orderId), { kept_at: now.toISOString() }));
    });
  }

  // ── a ticket sent to a friend ───────────────────────────────────────────

  openTicket(token: string): Promise<Row> {
    return answer(async () => {
      await this.open("ticket", token);
      const row = (await all(this.client("ticket"), this.refs.ticket))[0];
      if (row === undefined) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      return row;
    });
  }

  acceptTicket(token: string, name: string): Promise<Row> {
    return answer(async () => {
      const t = this.client("ticket");
      if (!t.isClaimed()) await this.open("ticket", token);
      const row = (await all(t, this.refs.ticket))[0];
      if (row === undefined || row["status"] !== "offered") throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      await t.update(this.refs.ticket, String(row.id), { status: "valid", holder_name: name });
      // The reply hides what the accept renewed (the code): read the ticket again.
      return (await all(t, this.refs.ticket))[0] ?? row;
    });
  }

  // ── waitlists and reminders ─────────────────────────────────────────────

  joinWaitlist(eventId: Id, email: string, qty: number): Promise<Row> {
    return answer(async () => rowOf(await this.customer.create(this.refs.join, { event_id: eventId, email, qty })));
  }
  remindMe(eventId: Id, email: string, ticketTypeId: Id | null): Promise<Row> {
    return answer(async () => rowOf(await this.customer.create(this.refs.remind, { event_id: eventId, email, ticket_type_id: ticketTypeId, target: ticketTypeId === null ? "sale" : String(ticketTypeId) })));
  }
  myWaitlist(): Promise<Row[]> {
    return answer(() => all(this.customer, this.refs.myWaitlist));
  }
  leaveWaitlist(waitlistId: Id): Promise<Row> {
    return answer(async () => rowOf(await this.customer.update(this.refs.myWaitlist, String(waitlistId), { status: "left" })));
  }

  // ── signing in ──────────────────────────────────────────────────────────

  signIn(email: string): Promise<void> {
    return answer(async () => {
      await this.customer.requestLink({ email: email.trim() });
    });
  }

  verify(email: string, code: string): Promise<Person> {
    return answer(async () => {
      const got = await this.customer.verifyLinkCode({ email: email.trim(), code: code.replace(/\s/g, "") });
      if (!got.ok) throw new ApiError(403, "PUBLIC_CODE_WRONG", { tries: (got as { triesLeft?: number }).triesLeft ?? null });
      // Who the code signed in: their own account row, as Adminium reads it.
      const me = await this.me();
      if (me === null) throw new ApiError(410, "PUBLIC_CODE_EXPIRED");
      return me;
    });
  }

  openSignIn(token: string): Promise<Person> {
    return answer(async () => {
      const opened = await this.customer.openLink(token);
      if (!opened) throw new ApiError(410, "PUBLIC_CODE_EXPIRED");
      const me = await this.me();
      if (me === null) throw new ApiError(410, "PUBLIC_CODE_EXPIRED");
      return me;
    });
  }

  me(): Promise<Person | null> {
    return answer(async () => {
      if (!this.customer.isClaimed()) return null;
      try {
        const row = (await all(this.customer, this.refs.account))[0];
        if (row === undefined || row["email"] === null || row["email"] === undefined || row["email"] === "") return null;
        return { email: String(row["email"]), name: (row["name"] as string | null) ?? null };
      } catch (error) {
        // A session that has ended reads as signed out.
        if (error instanceof PublicApiError && (error.code === "PUBLIC_REF_NOT_FOUND" || error.status === 404)) return null;
        throw error;
      }
    });
  }

  signOut(): Promise<void> {
    return answer(async () => {
      for (const client of Object.values(this.clients)) if (client.isClaimed()) await client.signOut().catch(() => undefined);
      this.openedId = null;
    });
  }

  /**
   * Signs out on every device. When Adminium does not take it (offline, too many requests, a fault), this
   * device is signed out all the same — the session dropped here whatever the server says — and the refusal
   * reaches the page, which says the other devices are still signed in.
   */
  signOutEverywhere(): Promise<void> {
    return answer(async () => {
      try {
        await this.customer.signOutEverywhere();
      } catch (error) {
        await this.customer.signOut().catch(() => undefined);
        throw error;
      } finally {
        for (const [key, client] of Object.entries(this.clients)) if (key !== "customer" && client.isClaimed()) await client.signOut().catch(() => undefined);
          this.openedId = null;
      }
    });
  }

  // ── visit counting (Adminium 0.3.98) ──────────────────────────────────────

  seen(screen: string): void {
    this.customer.pageSeen(screen);
  }

  looked(eventId: string): void {
    // The event's one row, read by its key: Adminium counts that as a look at it. What it answers is not needed.
    void this.customer.get(this.refs.events, eventId).catch(() => undefined);
  }

  /** The site's own public client: the visit banner asks and answers through it. */
  get visits(): PublicClient {
    return this.customer;
  }

  forget(): Promise<void> {
    return answer(async () => {
      await this.customer.forgetMe();
      for (const [key, client] of Object.entries(this.clients)) if (key !== "customer" && client.isClaimed()) await client.signOut().catch(() => undefined);
      this.openedId = null;
    });
  }

  myOrders(): Promise<{ orders: OrderWithTickets[]; held: Row[] }> {
    return answer(async () => {
      if (!this.customer.isClaimed()) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND");
      const c = this.customer;
      const [orders, tickets, held] = await Promise.all([all(c, this.refs.myOrders), all(c, this.refs.myTickets), all(c, this.refs.heldTickets)]);
      this.remember(tickets);
      const mine = new Set(tickets.map((t) => t.id));
      return {
        orders: orders.filter((o) => LIVE_OR_PAST.includes(String(o["status"]))).map((order) => ({ order, tickets: tickets.filter((t) => t["order_id"] === order.id) })),
        // Tickets a friend sent them: those not of their own orders.
        held: held.filter((t) => !mine.has(t.id)),
      };
    });
  }

  receipt(orderId: Id): Promise<Blob> {
    return answer(async () => {
      const viaLink = this.byLink(orderId);
      const key: Key = viaLink ? "link" : "customer";
      const client = viaLink ? this.client("link") : this.customer;
      const drawn = await client.documents.render({ kind: "receipt", ref: viaLink ? this.refs.linkOrder : this.refs.myOrders, id: String(orderId) });
      // The bytes answer the session, which a plain link does not send: fetched here, saved by the page.
      const session = client.session()?.token;
      const res = await this.fetchImpl(client.documents.contentUrl(drawn.id), {
        headers: { authorization: `Bearer ${this.keys[key]!}`, ...(session === undefined ? {} : { "x-adminium-public-session": session }) },
      });
      if (!res.ok) throw new ApiError(res.status, "PUBLIC_DOCUMENT_UNAVAILABLE");
      return res.blob();
    });
  }

  myOrder(orderId: Id): Promise<OrderWithTickets> {
    return answer(async () => {
      const order = rowOf(await this.customer.get(this.refs.myOrders, String(orderId)));
      const tickets = this.remember((await all(this.customer, this.refs.myTickets)).filter((t) => t["order_id"] === order.id));
      return { order, tickets };
    });
  }
}
