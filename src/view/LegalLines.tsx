// The legal lines above a contract button, from the values `../app/vals/legal.ts` gives: a priced ticket for an
// event on a set date says it carries no right of withdrawal; a course or training says it keeps the 14-day right,
// and its withdrawal information and the model form open in place. Nothing shows for a free order.
import { Fragment } from "react";

import { Icon, st } from "./dom.tsx";

const LINE = "margin:0; display:flex; gap:8px; align-items:flex-start; font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-semibold); line-height:1.55; color:var(--fg); text-wrap:pretty;";
const PARA = "margin:0; font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-medium); line-height:1.6; color:var(--fg-muted); text-wrap:pretty;";
const HEAD = "margin:6px 0 0; font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-heavy); line-height:1.4; color:var(--fg);";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function LegalLines({ l }: { l: any }) {
  if (l === undefined || l === null || l.on !== true) return null;
  return (
    <div data-legal="withdrawal" style={st("display:flex; flex-direction:column; gap:8px;")}>
      {l.noWdOn ? (
        <p style={st(LINE)}>
          <Icon name={"info"} style={st("width:15px;height:15px;flex-shrink:0;margin-block-start:3px;color:var(--fg-muted);")} />
          <span>{l.noWdTxt}</span>
        </p>
      ) : null}
      {l.wdOn ? (
        <>
          <p style={st(LINE)}>
            <Icon name={"info"} style={st("width:15px;height:15px;flex-shrink:0;margin-block-start:3px;color:var(--fg-muted);")} />
            <span>{l.wdLead}</span>
          </p>
          <details style={st("border-radius:var(--radius-control); border:1px solid var(--border); background:var(--surface); padding:10px 12px;")}>
            <summary className="wv-gi" style={st("cursor:pointer; font-size:calc(var(--text-sm) + 0.5px); font-weight:var(--weight-heavy); color:var(--accent);")}>
              {l.wdOpen}
            </summary>
            <div style={st("display:flex; flex-direction:column; gap:8px; padding-block-start:10px;")}>
              <p style={st(`${HEAD}margin:0; font-size:calc(var(--text-md) + 0.5px);`)}>{l.wdTitle}</p>
              {l.wdNoteOn ? <p style={st(PARA)}>{l.wdNote}</p> : null}
              {(l.sections ?? []).map((s: any) => (
                <Fragment key={s.k}>
                  <p style={st(HEAD)}>{s.heading}</p>
                  {(s.paras ?? []).map((p: any) => (
                    <p key={p.k} style={st(PARA)}>
                      {p.text}
                    </p>
                  ))}
                </Fragment>
              ))}
              <p style={st(HEAD)}>{l.formTitle}</p>
              {(l.formLines ?? []).map((f: any) => (
                <p key={f.k} style={st(PARA)}>
                  {f.text}
                </p>
              ))}
            </div>
          </details>
        </>
      ) : null}
    </div>
  );
}
