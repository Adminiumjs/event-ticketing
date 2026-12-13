// Drawn from the Waveform design (its template ported to JSX): the layout, as drawn.
// Every value comes from the screens' values bag `v` (../app/vals/*.ts).
import { Fragment } from "react";

import { tr } from "../i18n/tr.ts";
import { Icon, st } from "./dom.tsx";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function OverlaysView({ v }: { v: any }) {
  return (
    <>
    {v.acctOpen ? (
      <>
        <div onClick={v.closeAcct} style={st("position:absolute; inset:0; z-index:95;")}></div>
        {" "}
        <div role="menu" aria-label={tr("Your account")} className="wv-slide" style={st("position:absolute; inset-block-start:64px; inset-inline-end:16px; z-index:96; width:272px; padding:6px; border-radius:calc(var(--radius-card) - 2px); border:1px solid var(--border); background:var(--surface); box-shadow:var(--wv-menu-shadow); display:flex; flex-direction:column; gap:2px;")}>
          <div style={st("display:flex; flex-direction:column; gap:2px; padding:10px 10px 12px; border-block-end:1px solid var(--border); margin-block-end:4px;")}>
            <span style={st("font-size:calc(var(--text-md) + 0.5px); font-weight:var(--weight-heavy);")}>
              {v.acct.name}
            </span>
            <span style={st("font-family:var(--app-font-mono); font-size:var(--text-xs); color:var(--fg-muted);")}>
              {v.acct.email}
            </span>
          </div>
          {" "}
          {(v.acct.items ?? []).map((m: any, i_m: number) => (
            <Fragment key={m.id ?? i_m}>
              <button role="menuitem" className="wv-gi" onClick={m.go} style={st(m.style)}>
                <Icon name={m.icon} style={st("width:15px;height:15px;")} />
                {m.label}
              </button>
            </Fragment>
          ))}
        </div>
      </>
    ) : null}
    {" "}
    {v.panelScrim ? (
      <>
        <div className="wv-scrim" onClick={v.pn.close} style={st("position:absolute; inset:0; z-index:105; background:var(--wv-scrim); backdrop-filter:blur(3px);")}></div>
      </>
    ) : null}
    {" "}
    {v.sh.on ? (
      <>
        <div className="wv-scrim" onClick={v.sh.close} style={st(`position:absolute; inset:0; z-index:120; background:var(--wv-scrim); backdrop-filter:blur(3px); -webkit-backdrop-filter:blur(3px); display:flex; align-items:${v.sh.align}; justify-content:center; padding:${v.sh.pad};`)}>
          <div data-wv-sheet="1" className="wv-sheet" role="dialog" aria-modal="true" aria-labelledby="sh-h" onClick={v.stop} style={st(v.sh.box)}>
            <div style={st("display:flex; align-items:flex-start; gap:12px;")}>
              <span style={st(v.sh.iconWrap)}>
                <Icon name={v.sh.icon} style={st("width:18px;height:18px;")} />
              </span>
              {" "}
              <div style={st("flex:1; min-width:0; display:flex; flex-direction:column; gap:4px;")}>
                <h2 id="sh-h" style={st(`${v.s.h2}font-size:calc(var(--text-xl) - 1px);`)}>
                  {v.sh.title}
                </h2>
                {v.sh.subOn ? (
                  <>
                    <p style={st(`${v.s.p}font-size:calc(var(--text-sm) + 0.5px);`)}>
                      {v.sh.sub}
                    </p>
                  </>
                ) : null}
              </div>
              {" "}
              <button className="wv-gi" onClick={v.sh.close} aria-label={tr("Close")} style={st("width:34px; height:34px; flex-shrink:0; border-radius:calc(var(--radius-control) - 2px); border:0; background:var(--surface-2); display:flex; align-items:center; justify-content:center;")}>
                <Icon name={"x"} style={st("width:15px;height:15px;")} />
              </button>
            </div>
            {" "}
            {v.sh.fieldsOn ? (
              <>
                <form onSubmit={v.sh.submit} noValidate={true} style={st("display:flex; flex-direction:column; gap:12px;")}>
                  {v.sh.qtyOn ? (
                    <>
                      <div style={st("display:flex; align-items:center; gap:12px; flex-wrap:wrap;")}>
                        <span style={st(v.s.lbl)}>
                          {tr("How many?")}
                        </span>
                        <div role="radiogroup" aria-label={tr("How many")} style={st("display:flex; gap:3px; padding:3px; border-radius:calc(var(--radius-control) - 1px); background:var(--surface-2); border:1px solid var(--border);")}>
                          {(v.sh.qs ?? []).map((q: any, i_q: number) => (
                            <Fragment key={q.id ?? i_q}>
                              <button type="button" role="radio" aria-checked={q.on} onClick={q.go} style={st(q.style)}>
                                {q.id}
                              </button>
                            </Fragment>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : null}
                  {" "}
                  {(v.sh.groups ?? []).map((g: any, i_g: number) => (
                    <Fragment key={g.k ?? i_g}>
                      <div style={st("display:flex; flex-direction:column; gap:6px;")}>
                        <span style={st(v.s.lbl)}>
                          {g.k}
                        </span>
                        <div role={g.role} aria-label={g.k} style={st("display:flex; flex-wrap:wrap; gap:6px;")}>
                          {(g.opts ?? []).map((o: any, i_o: number) => (
                            <Fragment key={o.id ?? i_o}>
                              <button type="button" role={g.itemRole} aria-checked={o.on} aria-disabled={o.off ? true : undefined} onClick={o.go} style={st(o.style)}>
                                {o.label}
                              </button>
                            </Fragment>
                          ))}
                        </div>
                        {g.hintOn ? (
                          <span style={st(v.s.hint)}>
                            {g.hint}
                          </span>
                        ) : null}
                      </div>
                    </Fragment>
                  ))}
                  {" "}
                  {v.sh.stepsOn ? (
                    <>
                      <div role="group" aria-label={v.sh.stepsLabel} style={st("display:flex; flex-direction:column; gap:6px;")}>
                        <span style={st(v.s.lbl)}>
                          {v.sh.stepsLabel}
                        </span>
                        {(v.sh.steps ?? []).map((x: any, i_x: number) => (
                          <Fragment key={x.id ?? i_x}>
                            <div style={st("display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:var(--radius-control); border:1px solid var(--border);")}>
                              <span style={st("flex:1; min-width:0; display:flex; flex-direction:column; gap:2px;")}>
                                <span style={st("font-size:var(--text-md); font-weight:var(--weight-heavy);")}>
                                  {x.name}
                                </span>
                                <span style={st("font-family:var(--app-font-mono); font-size:var(--text-xs); font-weight:var(--weight-semibold); color:var(--fg-muted);")}>
                                  {x.sub}
                                </span>
                              </span>
                              <button type="button" className="wv-gi" onClick={x.dec} disabled={x.decOff} aria-label={x.decLabel} style={st(v.s.stepBtn)}>
                                <Icon name={"minus"} style={st("width:15px;height:15px;")} />
                              </button>
                              <span aria-live="polite" style={st("min-width:24px; text-align:center; font-family:var(--app-font-mono); font-size:var(--text-base); font-weight:var(--weight-bold);")}>
                                {x.q}
                              </span>
                              <button type="button" className="wv-gi" onClick={x.inc} disabled={x.incOff} aria-label={x.incLabel} style={st(v.s.stepBtn)}>
                                <Icon name={"plus"} style={st("width:15px;height:15px;")} />
                              </button>
                            </div>
                          </Fragment>
                        ))}
                        {v.sh.stepsErrOn ? (
                          <span role="alert" style={st(v.s.err)}>
                            <Icon name={"circle-alert"} style={st("width:14px;height:14px;flex-shrink:0;")} />
                            {v.sh.stepsErr}
                          </span>
                        ) : null}
                  {(v.sh.groupsAfter ?? []).map((g: any, i_g: number) => (
                    <Fragment key={g.k ?? i_g}>
                      <div style={st("display:flex; flex-direction:column; gap:6px;")}>
                        <span style={st(v.s.lbl)}>
                          {g.k}
                        </span>
                        <div role={g.role} aria-label={g.k} style={st("display:flex; flex-wrap:wrap; gap:6px;")}>
                          {(g.opts ?? []).map((o: any, i_o: number) => (
                            <Fragment key={o.id ?? i_o}>
                              <button type="button" role={g.itemRole} aria-checked={o.on} aria-disabled={o.off ? true : undefined} onClick={o.go} style={st(o.style)}>
                                {o.label}
                              </button>
                            </Fragment>
                          ))}
                        </div>
                        {g.hintOn ? (
                          <span style={st(v.s.hint)}>
                            {g.hint}
                          </span>
                        ) : null}
                      </div>
                    </Fragment>
                  ))}

                      </div>
                    </>
                  ) : null}
                  {" "}
                  {v.sh.areaOn ? (
                    <>
                      <label style={st("display:flex; flex-direction:column; gap:6px;")}>
                        <span style={st(v.s.lbl)}>
                          {v.sh.areaLabel}
                        </span>
                        <textarea id="sh-area" className="wv-fld" rows={7} value={v.sh.area} onChange={v.sh.onArea} placeholder={v.sh.areaPh} style={st(`${v.s.fld}padding-block:10px; min-height:140px; line-height:1.55; font-weight:var(--weight-medium); resize:vertical;`)}></textarea>
                      </label>
                    </>
                  ) : null}
                  {" "}
                  {v.sh.summaryOn ? (
                    <>
                      <div role="status" style={st(v.s.aInfo)}>
                        <Icon name={"info"} style={st("width:16px;height:16px;flex-shrink:0;margin-block-start:2px;color:var(--info);")} />
                        <span>
                          {v.sh.summary}
                        </span>
                      </div>
                    </>
                  ) : null}
                  {" "}
                  {(v.sh.fields ?? []).map((f: any, i_f: number) => (
                    <Fragment key={f.id ?? i_f}>
                      <label style={st("display:flex; flex-direction:column; gap:6px;")}>
                        <span style={st(v.s.lbl)}>
                          {f.label}
                        </span>
                        <input id={f.id} className="wv-fld" type={f.type} value={f.v ?? ""} onChange={f.on} aria-invalid={f.errOn} aria-describedby={f.eid} autoComplete={f.ac} inputMode={f.im} style={st(f.style)} />
                        {f.errOn ? (
                          <>
                            <span id={f.eid} role="alert" style={st(v.s.err)}>
                              <Icon name={"circle-alert"} style={st("width:14px;height:14px;flex-shrink:0;")} />
                              {f.err}
                            </span>
                          </>
                        ) : null}
                      </label>
                    </Fragment>
                  ))}
                  {" "}
                  {v.sh.tickOn ? (
                    <div style={st("display:flex; flex-direction:column; gap:6px;")}>
                      <span id="sh-tick-say" style={st(v.s.hint)}>
                        {v.sh.tick.say}
                      </span>
                      <button type="button" role="checkbox" aria-checked={v.sh.tick.on} aria-describedby="sh-tick-say" onClick={v.sh.tick.go} className="wv-gi" style={st("display:flex; align-items:center; gap:10px; padding:10px 12px; border-radius:var(--radius-control); border:1px solid var(--border); background:transparent; font-size:var(--text-md); font-weight:var(--weight-bold); text-align:start;")}>
                        <span style={st(`width:20px; height:20px; flex-shrink:0; border-radius:calc(var(--radius-control) - 6px); display:flex; align-items:center; justify-content:center; border:${v.sh.tick.on ? "0" : "2px solid var(--border-control)"}; background:${v.sh.tick.on ? "var(--accent)" : "transparent"}; color:var(--accent-fg);`)}>
                          {v.sh.tick.on ? <Icon name={"check"} style={st("width:13px;height:13px;")} /> : null}
                        </span>
                        {v.sh.tick.label}
                      </button>
                    </div>
                  ) : null}
                  {" "}
                  {v.sh.noteOn ? (
                    <>
                      <span style={st(v.s.hint)}>
                        {v.sh.note}
                      </span>
                    </>
                  ) : null}
                  {" "}
                  {v.sh.refusalOn ? (
                    <div role="alert" style={st(v.s.aDanger)}>
                      <Icon name={"circle-alert"} style={st("width:16px;height:16px;flex-shrink:0;margin-block-start:2px;color:var(--danger);")} />
                      <span>
                        {v.sh.refusal}
                      </span>
                    </div>
                  ) : null}
                  {" "}
                  <button type="submit" className="wv-btn" style={st(v.sh.submitStyle)}>
                    {v.sh.submitLabel}
                  </button>
                </form>
              </>
            ) : null}
            {" "}
            {v.sh.doneOn ? (
              <>
                <div role="status" style={st(v.s.aPos)}>
                  <Icon name={"circle-check"} style={st("width:17px;height:17px;flex-shrink:0;margin-block-start:2px;color:var(--pos);")} />
                  <span>
                    {v.sh.done}
                  </span>
                </div>
              </>
            ) : null}
            {" "}
            {v.sh.bodyOn ? (
              <>
                <p style={st(`${v.s.p}font-size:calc(var(--text-md) + 0.5px); color:var(--fg);`)}>
                  {v.sh.body}
                </p>
              </>
            ) : null}
            {" "}
            {v.sh.listOn ? (
              <>
                <div style={st("display:flex; flex-direction:column; gap:2px;")}>
                  {(v.sh.list ?? []).map((m: any, i_m: number) => (
                    <Fragment key={m.id ?? i_m}>
                      <button className="wv-gi" onClick={m.go} style={st("display:flex; align-items:center; gap:12px; min-height:48px; padding:0 12px; border-radius:var(--radius-control); border:0; background:transparent; color:var(--fg); font-size:calc(var(--text-md) + 0.5px); font-weight:var(--weight-bold); text-align:start;")}>
                        <Icon name={m.icon} style={st("width:17px;height:17px;color:var(--fg-muted);")} />
                        <span style={st("flex:1;")}>
                          {m.label}
                        </span>
                        <Icon name={"chevron-right"} style={st("width:15px;height:15px;color:var(--fg-subtle);")} />
                      </button>
                    </Fragment>
                  ))}
                </div>
              </>
            ) : null}
            {" "}
            {v.sh.rowsOn ? (
              <>
                <dl style={st("margin:0; display:flex; flex-direction:column;")}>
                  {(v.sh.rows ?? []).map((r: any, i_r: number) => (
                    <Fragment key={r.k ?? i_r}>
                      <div style={st("display:flex; justify-content:space-between; gap:14px; padding-block:9px; border-block-end:1px solid var(--border);")}>
                        <dt style={st("font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-bold); color:var(--fg-muted);")}>
                          {r.k}
                        </dt>
                        <dd style={st("margin:0; font-family:var(--app-font-mono); font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-bold); text-align:end;")}>
                          {r.v}
                        </dd>
                      </div>
                    </Fragment>
                  ))}
                </dl>
              </>
            ) : null}
            {" "}
            {v.sh.secsOn ? (
              <>
                <div style={st("display:flex; flex-direction:column; gap:14px;")}>
                  {(v.sh.secs ?? []).map((x: any, i_x: number) => (
                    <Fragment key={x.k ?? i_x}>
                      <div style={st("display:flex; flex-direction:column; gap:6px;")}>
                        <span style={st("font-size:calc(var(--text-md) + 0.5px); font-weight:var(--weight-heavy);")}>
                          {x.k}
                        </span>
                        {(x.lines ?? []).map((l: any, i_l: number) => (
                          <Fragment key={l ?? i_l}>
                            <span style={st("font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-medium); line-height:1.55; color:var(--fg-muted);")}>
                              {l}
                            </span>
                          </Fragment>
                        ))}
                      </div>
                    </Fragment>
                  ))}
                </div>
              </>
            ) : null}
            {" "}
            {v.sh.mailOn ? (
              <>
                <div style={st("display:flex; flex-direction:column; gap:12px; padding:18px; border-radius:calc(var(--radius-control) + 2px); background:var(--wv-paper); color:var(--wv-paper-fg); border:1px solid var(--wv-paper-edge);")}>
                  <span style={st("font-size:var(--text-xs); font-weight:var(--weight-bold); color:var(--wv-paper-subtle);")}>
                    {tr("From Waveform · to")}{" "}{v.sh.mailTo}
                  </span>
                  {" "}
                  <span style={st("font-size:var(--text-lg); font-weight:var(--weight-heavy);")}>
                    {tr("Sign in to Waveform")}
                  </span>
                  {" "}
                  <span style={st("font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-medium); color:var(--wv-paper-muted); line-height:1.5;")}>
                    {tr("Open the link to sign in on this phone, or type this code:")}
                  </span>
                  {" "}
                  <span style={st("font-family:var(--app-font-mono); font-size:calc(var(--text-3xl) + 2px); font-weight:var(--weight-bold); letter-spacing:.24em;")}>
                    {"482913"}
                  </span>
                  {" "}
                  <span style={st("font-size:var(--text-sm); font-weight:var(--weight-medium); color:var(--wv-paper-muted);")}>
                    {tr("The link and the code both work for 20 minutes, once. If you didn't ask for this, ignore it.")}
                  </span>
                </div>
              </>
            ) : null}
            {" "}
            {v.sh.refusalOn && !v.sh.fieldsOn ? (
              <div role="alert" style={st(v.s.aDanger)}>
                <Icon name={"circle-alert"} style={st("width:16px;height:16px;flex-shrink:0;margin-block-start:2px;color:var(--danger);")} />
                <span>
                  {v.sh.refusal}
                </span>
              </div>
            ) : null}
            {" "}
            {v.sh.btnsOn ? (
              <>
                <div style={st("display:flex; gap:8px; flex-wrap:wrap;")}>
                  {(v.sh.btns ?? []).map((b: any, i_b: number) => (
                    <Fragment key={b.id ?? i_b}>
                      <button className="wv-btn" onClick={b.go} style={st(b.style)}>
                        {b.label}
                      </button>
                    </Fragment>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </>
    ) : null}
    {" "}
    {v.dm.on ? (
      <>
        <div role="dialog" aria-modal="true" aria-label={tr("Your ticket")} style={st("position:absolute; inset:0; z-index:130; background:var(--bg); display:flex; flex-direction:column;")}>
          <div style={st("display:flex; align-items:center; gap:10px; padding:12px 16px; border-block-end:1px solid var(--border);")}>
            <button className="wv-gi" onClick={v.dm.close} style={st(v.s.btnS)}>
              <Icon name={"x"} style={st("width:15px;height:15px;")} />
              {tr("Done")}
            </button>
            {" "}
            <span style={st("flex:1; text-align:center; font-family:var(--app-font-mono); font-size:var(--text-sm); font-weight:var(--weight-bold);")}>
              {v.dm.pos}
            </span>
            {" "}
            <span style={st("display:inline-flex; align-items:center; gap:5px; font-size:var(--text-xs); font-weight:var(--weight-bold); color:var(--fg-muted);")}>
              <Icon name={"sun"} style={st("width:14px;height:14px;")} />
              {tr("Brightness up")}
            </span>
          </div>
          {" "}
          <div ref={v.dmRef} className="wv-snap wv-hide" onScroll={v.dm.onScroll} tabIndex={0} role="region" aria-label={tr("Tickets")} style={st("flex:1; display:flex; overflow-x:auto; overflow-y:auto;")}>
            {(v.dm.tickets ?? []).map((t: any, i_t: number) => (
              <Fragment key={t.code ?? i_t}>
                <div style={st("flex:0 0 100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; padding:20px;")}>
                  <div style={st("width:min(340px,100%); display:flex; flex-direction:column; align-items:center; gap:12px; padding:22px; border-radius:calc(var(--radius-card) + 8px); background:var(--wv-paper); color:var(--wv-paper-fg); box-shadow:var(--wv-door-shadow);")}>
                    <span style={st("font-family:var(--app-font-mono); font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-bold); color:var(--wv-paper-subtle);")}>
                      {t.when}
                    </span>
                    {" "}
                    <span style={st("font-size:calc(var(--text-xl) + 2px); font-weight:var(--weight-heavy); letter-spacing:-.04em; text-align:center;")}>
                      {t.show}
                    </span>
                    {" "}
                    <img src={t.qr} alt={t.qrAlt} style={st("width:min(100%, 40vh); aspect-ratio:1; display:block;")} />
                    {" "}
                    <span style={st("font-family:var(--app-font-mono); font-size:calc(var(--text-xl) + 2px); font-weight:var(--weight-bold); letter-spacing:.1em;")}>
                      {t.code}
                    </span>
                    {" "}
                    <span style={st("font-size:var(--text-base); font-weight:var(--weight-heavy);")}>
                      {t.holder}
                    </span>
                    {" "}
                    <span style={st("font-size:var(--text-sm); font-weight:var(--weight-bold); color:var(--wv-paper-muted);")}>
                      {t.type}{" · "}{t.room}
                    </span>
                    {" "}
                    {t.payOn ? (
                      <>
                        <span style={st("display:inline-flex; align-items:center; min-height:28px; padding:0 11px; border-radius:var(--radius-chip); background:var(--wv-paper-info-soft); color:var(--wv-paper-info); font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-heavy);")}>
                          {t.payTxt}
                        </span>
                      </>
                    ) : null}
                  </div>
                  {" "}
                  <span style={st("font-size:var(--text-sm); font-weight:var(--weight-bold); color:var(--fg-muted);")}>
                    {tr("Turn your brightness up")}
                  </span>
                </div>
              </Fragment>
            ))}
          </div>
          {" "}
          <div style={st("display:flex; flex-direction:column; align-items:center; gap:10px; padding:12px 16px 20px; border-block-start:1px solid var(--border);")}>
            {v.dm.multi ? (
              <>
                <div style={st("display:flex; align-items:center; gap:14px;")}>
                  <button className="wv-gi" onClick={v.dm.prev} disabled={v.dm.prevOff} aria-label={tr("Previous ticket")} style={st("width:44px; height:44px; border-radius:var(--radius-control); border:1px solid var(--border-control); background:var(--surface); display:flex; align-items:center; justify-content:center;")}>
                    <Icon name={"chevron-left"} style={st("width:18px;height:18px;")} />
                  </button>
                  <div style={st("display:flex; gap:6px;")}>
                    {(v.dm.dots ?? []).map((d: any, i_d: number) => (
                      <Fragment key={d.k ?? i_d}>
                        <span style={st(d.style)}></span>
                      </Fragment>
                    ))}
                  </div>
                  <button className="wv-gi" onClick={v.dm.next} disabled={v.dm.nextOff} aria-label={tr("Next ticket")} style={st("width:44px; height:44px; border-radius:var(--radius-control); border:1px solid var(--border-control); background:var(--surface); display:flex; align-items:center; justify-content:center;")}>
                    <Icon name={"chevron-right"} style={st("width:18px;height:18px;")} />
                  </button>
                </div>
              </>
            ) : null}
            {" "}
            <span style={st("display:flex; align-items:center; gap:6px; font-size:calc(var(--text-xs) + 0.5px); font-weight:var(--weight-bold); color:var(--fg-subtle);")}>
              <Icon name={"wifi-off"} style={st("width:14px;height:14px;flex-shrink:0;")} />
              {tr("Save it: download the PDF, or keep this page open — it then works without signal.")}
            </span>
          </div>
        </div>
      </>
    ) : null}
    {" "}
    <div aria-live="polite" role="status" style={st(`position:absolute; inset-inline:0; inset-block-end:${v.toastBottom}; z-index:150; display:flex; justify-content:center; pointer-events:none; padding-inline:16px;`)}>
      {v.toastOn ? (
        <>
          <div className="wv-sheet" style={st("display:inline-flex; align-items:center; gap:9px; min-height:42px; padding:0 18px; border-radius:var(--radius-pill); background:var(--fg); color:var(--bg); font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-bold); box-shadow:var(--wv-toast-shadow);")}>
            <Icon name={v.toastIcon} style={st("width:16px;height:16px;")} />
            {v.toastMsg}
          </div>
        </>
      ) : null}
    </div>
    </>
  );
}
