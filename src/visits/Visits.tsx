import { useState } from "react";
import { ExportMenu } from "../admin/ExportMenu";
import "./visits.css";

import { Requests } from "./Requests";
import Directory from "./Directory";
import { responses } from "./responses.js";
import { useVisits, type Visit, type Data } from "./useVisits";
const labels = {
  industry: "Industry",
  location: "Location",
  address: "Address",
  sector: "Sector",
  date: "Visit date",
  person: "Person met",
  designation: "Designation",
  email: "Email",
  phone: "Phone",
  response: "Response",
  followUp: "Follow-up",
  remarks: "Remarks",
};
export function History({
  inspect,
  rows,
  names,
  data,
  edit,
  link,
  busy,
}: {
  inspect?: (id: string) => void;
  data: Data;
  edit?: (v: Visit) => void;
  link?: (id: string, registration: string) => void;
  busy?: boolean;
  rows: Visit[];
  names?: Map<string, string>;
}) {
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
              <small className="vResponse">
                {v.response || "No response yet"} {v.followUp && " / Follow-up " + v.followUp}
              </small>
              {names && data.links.some((l) => l.visit === v.id) && <small>Registration linked</small>}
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
            {edit && <button onClick={() => edit(v)}>Edit visit</button>}
            {inspect &&
              data.links
                .filter((l) => l.visit === v.id)
                .map((l) => (
                  <button key={l.registration} onClick={() => inspect(l.registration)}>
                    Open linked registration
                  </button>
                ))}
            {link && (
              <form
                key={data.links.find((l) => l.visit === v.id)?.registration || "none"}
                onSubmit={(e) => {
                  e.preventDefault();
                  const value = String(new FormData(e.currentTarget).get("registration") || "");
                  if (confirm(value ? "Link this registration to the visit?" : "Remove this link?"))
                    link(v.id, value);
                }}
              >
                <label>
                  Industry registration
                  <select
                    name="registration"
                    defaultValue={data.links.find((l) => l.visit === v.id)?.registration || ""}
                  >
                    <option value="">No link</option>
                    {data.registrations.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.company} / {r.created_at.slice(0, 10)} / {r.id}
                      </option>
                    ))}
                  </select>
                </label>
                {data.registrations.length ? (
                  <button disabled={busy}>Save link</button>
                ) : (
                  <p>No registrations in this local database.</p>
                )}
              </form>
            )}
            {v.revision > 0 && (
              <details>
                <summary>Change history ({v.revision})</summary>
                {data.changes
                  .filter((c) => c.visit === v.id)
                  .map((c) => (
                    <section key={c.revision}>
                      <strong>
                        {c.editor} / {c.changed} UTC
                      </strong>
                      {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => {
                        const after =
                          data.changes.find((x) => x.visit === v.id && x.revision === c.revision + 1)
                            ?.previous || v;
                        return after[k] !== c.previous[k] ? (
                          <p key={k}>
                            {labels[k]}: {c.previous[k] || "—"} → {after[k] || "—"}
                          </p>
                        ) : null;
                      })}
                    </section>
                  ))}
              </details>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}

export function Committee({ token, inspect }: { token: string; inspect: (id: string) => void }) {
  const { data, error, busy, save, retry } = useVisits(token, true);
  const [tab, view] = useState("Visits");
  const [faculty, choose] = useState(""),
    [site, pick] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [search, find] = useState("");
  const [response, respond] = useState(""),
    [department, dept] = useState(""),
    [due, setDue] = useState(""),
    [linked, setLinked] = useState("");
  if (!data)
    return (
      <p role="status">
        {error || "Loading visits…"} {error && <button onClick={retry}>Retry</button>}
      </p>
    );
  const names = new Map(data.faculty.map((m) => [m.email, m.name]));
  const profiles = data.faculty.filter((m) => !department || m.department === department);
  const ids = new Set(profiles.map((m) => m.email));
  const links = new Map(data.links.map((l) => [l.visit, l.registration]));
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const rows = data.visits.filter(
    (v) =>
      ids.has(v.faculty) &&
      (!response || (v.response || "No response yet") === response) &&
      (!due || (v.followUp && (due === "Scheduled" || v.followUp <= today))) &&
      (!linked || links.has(v.id) === (linked === "Linked")) &&
      (!faculty || faculty === v.faculty) &&
      (!site || site === v.site) &&
      (!from || from <= v.date) &&
      (!to || v.date <= to) &&
      [v.industry, v.location, v.person, v.faculty, names.get(v.faculty), v.email, v.phone]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const counts = profiles.map((m) => {
    const list = rows.filter((v) => v.faculty === m.email);
    return {
      ...m,
      total: list.length,
      sites: new Set(list.map((v) => v.site)).size,
      last: list[0]?.date || "",
    };
  });
  const summary = tab === "Faculty";
  const reviewing = tab === "Access requests";
  const pending = data.requests?.filter((r) => r.state === "Pending").length || 0;
  function report() {
    return summary
      ? [
          [
            "Faculty ID",
            "Email",
            "Name",
            "Department",
            "Designation",
            "Status",
            "Visits",
            "Distinct sites",
            "Last visit",
          ],
          ...counts.map((m) => [
            m.facultyId || "",
            m.email,
            m.name,
            m.department,
            m.designation,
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
            "Response",
            "Follow-up date",
            "Department",
            "Registration ID",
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
            v.response || "No response yet",
            v.followUp,
            data.faculty.find((m) => m.email === v.faculty)?.department || "",
            links.get(v.id) || "",
            v.remarks,
          ]),
        ];
  }
  function clear() {
    respond("");
    dept("");
    setDue("");
    setLinked("");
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
        <a className="portalLink" href="/faculty" target="_blank" rel="noopener noreferrer">
          Open faculty portal
        </a>
        <button type="button" disabled={busy} onClick={retry}>
          Refresh visits
        </button>
        {!reviewing && (
          <ExportMenu
            outreach
            title={summary ? "Faculty summary" : "Industry visits"}
            section={summary ? "faculty-summary" : "visits"}
            count={summary ? counts.length : rows.length}
            rows={report}
          />
        )}
      </div>
      <div className="vTabs">
        {["Visits", "Industries", "Faculty", "Access requests"].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              view(t);
              clear();
            }}
          >
            {t}
            {t === "Access requests" && pending > 0 && <span className="requestState">{pending}</span>}
          </button>
        ))}
      </div>
      {reviewing ? (
        <Requests data={data} busy={busy} save={save} error={error} retry={retry} />
      ) : (
        <>
          {summary && (
            <p>
              Only @kbtcoe.org Workspace accounts can log visits. IDs are assigned automatically and visible
              to administrators only.
            </p>
          )}
          {summary && <Directory save={save} busy={busy} members={data.faculty} />}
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
                        {m.facultyId} {m.name} · {m.email}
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
              Industry response
              <select value={response} onChange={(e) => respond(e.target.value)}>
                <option value="">All responses</option>
                {["No response yet", ...responses].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Follow-up
              <select value={due} onChange={(e) => setDue(e.target.value)}>
                <option value="">All dates</option>
                <option>Scheduled</option>
                <option>Due today or earlier</option>
              </select>
            </label>
            <label>
              Department
              <select value={department} onChange={(e) => dept(e.target.value)}>
                <option value="">All departments</option>
                {[...new Set(data.faculty.map((m) => m.department).filter(Boolean))].sort().map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Registration
              <select value={linked} onChange={(e) => setLinked(e.target.value)}>
                <option value="">All visits</option>
                <option>Linked</option>
                <option>Unlinked</option>
              </select>
            </label>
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
          </div>
          {summary ? (
            counts.map((m) => (
              <div key={m.email} className="vCard vBar">
                <div>
                  <strong>
                    {m.facultyId} · {m.name}
                  </strong>
                  <small>{m.email}</small>
                  <small>{[m.designation, m.department].filter(Boolean).join(" / ")}</small>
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
                  disabled={busy || !m.email.endsWith("@kbtcoe.org")}
                  onClick={() => {
                    if (confirm((m.active ? "Deactivate " : "Activate ") + m.email + "?"))
                      save({
                        email: m.email,
                        name: m.name,
                        department: m.department,
                        designation: m.designation,
                        active: !m.active,
                      });
                  }}
                >
                  {!m.email.endsWith("@kbtcoe.org") ? "Outside domain" : m.active ? "Deactivate" : "Activate"}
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
            <History
              inspect={inspect}
              data={data}
              rows={rows}
              names={names}
              busy={busy}
              link={(id, registration) => save({ action: "link", id, registration })}
            />
          )}
        </>
      )}
    </div>
  );
}
