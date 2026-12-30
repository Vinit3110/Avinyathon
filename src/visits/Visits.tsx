import { useState } from "react";
import { ExportMenu } from "../admin/ExportMenu";
import "./visits.css";

import { useVisits, type Visit } from "./useVisits";
export function History({ rows, names }: { rows: Visit[]; names?: Map<string, string> }) {
  return (
    <div className="vList">
      {rows.length === 0 && <p>No visits to show.</p>}
      {rows.map((v) => (
        <details key={v.id}>
          <summary>
            <span>
              <strong>{v.industry}</strong>
              <small>
                {v.location} · {v.person}
              </small>
              {names && (
                <small>
                  {names.get(v.faculty)} · {v.faculty}
                </small>
              )}
            </span>
            <time>
              {new Date(v.date + "T12:00:00").toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </time>
          </summary>
          <div>
            <p>{[v.sector, v.address].filter(Boolean).join(" · ")}</p>
            <strong>{[v.person, v.designation].filter(Boolean).join(", ")}</strong>
            {v.phone && <a href={"tel:" + v.phone}>{v.phone}</a>}
            {v.email && <a href={"mailto:" + v.email}>{v.email}</a>}
            <p>{v.remarks}</p>
          </div>
        </details>
      ))}
    </div>
  );
}

export function Committee({ token }: { token: string }) {
  const { data, error, busy, save, retry } = useVisits(token, true);
  const [tab, view] = useState("Visits");
  const [faculty, choose] = useState(""),
    [site, pick] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [search, find] = useState("");
  if (!data)
    return (
      <p role="status">
        {error || "Loading visits…"} {error && <button onClick={retry}>Retry</button>}
      </p>
    );
  const names = new Map(data.faculty.map((m) => [m.email, m.name]));
  const rows = data.visits.filter(
    (v) =>
      (!faculty || faculty === v.faculty) &&
      (!site || site === v.site) &&
      (!from || from <= v.date) &&
      (!to || v.date <= to) &&
      [v.industry, v.location, v.person, v.faculty, names.get(v.faculty), v.email, v.phone]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const counts = data.faculty.map((m) => {
    const list = rows.filter((v) => v.faculty === m.email);
    return {
      ...m,
      total: list.length,
      sites: new Set(list.map((v) => v.site)).size,
      last: list[0]?.date || "",
    };
  });
  const summary = tab === "Faculty";
  function report() {
    return summary
      ? [
          ["Faculty", "Name", "Status", "Visits", "Distinct sites", "Last visit"],
          ...counts.map((m) => [
            m.email,
            m.name,
            m.active ? "Active" : "Inactive",
            String(m.total),
            String(m.sites),
            m.last,
          ]),
        ]
      : [
          [
            "Industry",
            "Location",
            "Date",
            "Faculty",
            "Faculty email",
            "Sector",
            "Address",
            "Person met",
            "Designation",
            "Phone",
            "Email",
            "Remarks",
          ],
          ...rows.map((v) => [
            v.industry,
            v.location,
            v.date,
            names.get(v.faculty) || "",
            v.faculty,
            v.sector,
            v.address,
            v.person,
            v.designation,
            v.phone,
            v.email,
            v.remarks,
          ]),
        ];
  }
  function clear() {
    choose("");
    pick("");
    start("");
    end("");
    find("");
  }
  return (
    <div className="visits">
      <div className="vBar">
        <h1>Faculty visits</h1>
        <ExportMenu
          outreach
          title={summary ? "Faculty summary" : "Industry visits"}
          section={summary ? "faculty-summary" : "visits"}
          count={summary ? counts.length : rows.length}
          rows={report}
        />
      </div>
      <div className="vTabs">
        {["Visits", "Industries", "Faculty"].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              view(t);
              clear();
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {summary && (
        <form
          className="vGrid vCard"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const m = Object.fromEntries(new FormData(form));
            if (await save({ ...m, active: true })) form.reset();
          }}
        >
          <label>
            Faculty name
            <input required name="name" maxLength={160} />
          </label>
          <label>
            Google account email
            <input type="email" name="email" required />
          </label>
          <button className="vAction" disabled={busy}>
            Add or update faculty
          </button>
        </form>
      )}
      <div className="vGrid vCard">
        {!summary && (
          <>
            <label>
              Search
              <input
                type="search"
                value={search}
                onChange={(e) => find(e.target.value)}
                placeholder="Industry, faculty or contact"
              />
            </label>
            <label>
              Faculty
              <select value={faculty} onChange={(e) => choose(e.target.value)}>
                <option value="">All faculty</option>
                {data.faculty.map((m) => (
                  <option key={m.email} value={m.email}>
                    {m.name} · {m.email}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Industry
              <select value={site} onChange={(e) => pick(e.target.value)}>
                <option value="">All industries</option>
                {data.sites.map((s) => (
                  <option key={s.site} value={s.site}>
                    {s.industry} · {s.location}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <label>
          From
          <input type="date" value={from} max={to} onChange={(e) => start(e.target.value)} />
        </label>
        <label>
          Through
          <input type="date" min={from} value={to} onChange={(e) => end(e.target.value)} />
        </label>
        <button onClick={clear}>Clear filters</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="vBar">
        <strong>
          {rows.length} visits · {new Set(rows.map((v) => v.site)).size} industry sites
        </strong>
        <button onClick={retry}>Refresh</button>
      </div>
      {summary ? (
        counts.map((m) => (
          <div key={m.email} className="vCard vBar">
            <div>
              <strong>{m.name}</strong>
              <small>{m.email}</small>
              <small>
                {m.total} visits · {m.sites} sites · Last visit {m.last || "—"}
              </small>
            </div>
            <button
              onClick={() => {
                view("Visits");
                choose(m.email);
              }}
            >
              View visits
            </button>
            <button
              disabled={busy}
              onClick={() => {
                if (confirm((m.active ? "Deactivate " : "Activate ") + m.email + "?"))
                  save({ email: m.email, name: m.name, active: !m.active });
              }}
            >
              {m.active ? "Deactivate" : "Activate"}
            </button>
          </div>
        ))
      ) : tab === "Industries" && !site ? (
        <>
          {!rows.length && <p>No matching sites.</p>}
          {data.sites.map((s) => {
            const list = rows.filter((v) => v.site === s.site);
            return list.length ? (
              <button className="vCard vBar" key={s.site} onClick={() => pick(s.site)}>
                <span>
                  {s.industry}
                  <small>
                    {s.location} · {s.sector}
                  </small>
                </span>
                <span>{list.length} visits →</span>
              </button>
            ) : null;
          })}
        </>
      ) : (
        <History rows={rows} names={names} />
      )}
    </div>
  );
}
