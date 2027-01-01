import { Committee } from "../visits/Visits";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, NavLink, useParams, useSearchParams } from "react-router-dom";
import {
  LayoutGrid,
  Building2,
  Files,
  WalletCards,
  FolderOpen,
  History,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Menu,
  RotateCcw,
  Search,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
  CalendarDays,
  FileCheck2,
  Clock3,
  X,
  FlaskConical,
  ArrowRight,
  ClipboardList,
  Check,
  ShieldCheck,
  LogOut,
  RefreshCw,
} from "lucide-react";
import logo from "@/assets/avinyathon-2027.svg";
import { seed, review, paymentStates, problemStates, type Registration, type Workspace } from "./model";
import { ExportMenu } from "./ExportMenu";
import { ReviewPanel, type Selection } from "./ReviewPanel";
import "./admin.css";
import type { Session } from "./Access";

const pages = [
  ["overview", "Overview", LayoutGrid],
  ["industries", "Industries", Building2],
  ["problems", "Problem statements", Files],
  ["payments", "Payments", WalletCards],
  ["documents", "Documents", FolderOpen],
  ["activity", "Activity log", History],
] as const;
const descriptions = [
  "Review industry registrations and follow up on pending decisions.",
  "Open a registration to see its contact, statements and payment.",
  "Review each submission independently and record screening decisions.",
  "Proof received for every registration. Check each transfer against the bank statement.",
  "Open sample payment proofs and supporting briefs for review.",
  "Review changes saved in this browser.",
];
const key = "avinyathon.demo.2027.v1";
function initial() {
  try {
    const previous = JSON.parse(localStorage.getItem(key));
    if (!previous) return seed();
    for (const registration of previous.registrations) {
      if (registration.payment === "Pending") registration.payment = "Awaiting verification";
    }
    for (const entry of previous.activity) {
      if (entry.action.startsWith("Payment ·"))
        entry.action = entry.action
          .replace("Payment ·", "Payment verification ·")
          .replaceAll("Pending", "Awaiting verification");
    }
    return previous as Workspace;
  } catch {
    return seed();
  }
}
function date(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}
const path = (id: string, live: boolean) =>
  (live ? "/admin" : "/admin-demo") + (id === "overview" ? "" : "/" + id);
type Row = {
  r: Registration;
  tab: string;
  title: string;
  sub: string;
  status: string;
  date: string;
  detail: string;
  actor?: string;
  role?: string;
};
function statusClass(status: string) {
  if (["Verified", "Shortlisted"].includes(status)) return "green";
  if (["Rejected", "Flagged", "Clarification"].includes(status)) return "red";
  return ["Pending", "Awaiting verification"].includes(status) ? "amber" : "indigo";
}
function usePreference(name: string) {
  const preference = key + "." + name;
  const [value, set] = useState(() => {
    try {
      return localStorage.getItem(preference) === "true";
    } catch {
      return false;
    }
  });
  return [
    value,
    () => {
      try {
        localStorage.setItem(preference, String(!value));
      } catch {
        /* Keep in memory */
      }
      set(!value);
    },
  ] as const;
}
function Sidebar({
  pending,
  reset,
  close,
  live,
  rights,
  facultyPortal,
}: {
  facultyPortal?: boolean;
  rights?: Session["access"];
  live: boolean;
  pending: number;
  reset: () => void;
  close?: () => void;
}) {
  return (
    <div className="sideInner">
      <div className="brand">
        <img src={logo} alt="" />
        <div>
          Avinyathon<span>KBTCOE · 2027</span>
        </div>
        {close && (
          <button aria-label="Close menu" onClick={close}>
            <X />
          </button>
        )}
      </div>
      <div className="navTitle">Workspace</div>
      {pages
        .filter(([id]) => {
          if (!live) return true;
          if (id === "activity") return rights?.screen || rights?.finance;
          if (id === "documents") return !rights || rights.screen || rights.finance;
          if (id === "payments") return !rights || rights.finance;
          return true;
        })
        .map(([id, label, Icon]) => (
          <NavLink aria-label={label} title={label} end key={id} to={path(id, live)} onClick={close}>
            <Icon />
            <span>{label}</span>
            {id === "payments" && pending > 0 && <b>{pending}</b>}
          </NavLink>
        ))}
      {facultyPortal && (
        <NavLink to="/admin/visits" onClick={close} title="Faculty visits" aria-label="Faculty visits">
          <ClipboardList />
          <span>Faculty visits</span>
        </NavLink>
      )}
      <div className="push" />
      {!live && (
        <div className="demo">
          <strong>
            <FlaskConical /> Demo workspace
          </strong>
          <p>Sample records only. Changes stay in this browser.</p>
          <button
            title="Reset sample data"
            aria-label="Reset sample data"
            onClick={() => {
              close?.();
              reset();
            }}
          >
            <RotateCcw /> <span>Reset sample data</span>
          </button>
        </div>
      )}
      <Link to="/" className="site" title="Public website" aria-label="Public website">
        <span>Public website</span> <ArrowUpRight />
      </Link>
    </div>
  );
}

export default function Admin({ session }: { session?: Session }) {
  const live = !!session;
  const rights = session?.access;
  const canReview = !!rights?.screen;
  const canVerify = !!rights?.finance;
  const [search, setSearch] = useState("");
  const { section = "overview" } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Workspace>(() =>
    session ? { registrations: session.registrations, activity: session.activity ?? [] } : initial(),
  );
  const [dark, toggleDark] = usePreference("dark");
  const [compact, toggleCompact] = usePreference("compact");
  const [storageError, setStorageError] = useState(false);
  const [selection, open] = useState<Selection | null>(null);
  const [message, notify] = useState("");
  const mobile = useRef<HTMLDialogElement>(null);
  const index = pages.findIndex(([id]) => id === section);
  const overview = section === "overview",
    activity = section === "activity",
    problems = section === "problems",
    docs = section === "documents",
    payments = section === "payments";
  const regs = data.registrations;
  const selected = regs.find((r) => r.id === selection?.id);
  useEffect(() => {
    open(null);
    setSearch("");
  }, [section]);
  useEffect(() => {
    const old = document.title;
    document.title = live ? "Avinyathon 2027 · Administration" : "Avinyathon 2027 · Admin preview";
    return () => {
      document.title = old;
    };
  }, [live]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => notify(""), 3000);
    return () => clearTimeout(timer);
  }, [message]);
  function commit(value: Workspace, text: string) {
    if (live) return;
    setData(value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
    notify(text);
  }
  function reset() {
    if (!confirm("Restore the original sample registrations and clear demo decisions?")) return;
    commit(seed(), "Sample data restored");
    setParams({});
  }
  const outreach = !!session?.facultyPortal && section === "visits";
  if (
    (!outreach && index < 0) ||
    (live && activity && !canReview && !canVerify) ||
    (rights && ((payments && !canVerify) || (docs && !canVerify && !canReview)))
  )
    return <Navigate replace to={path("overview", live)} />;
  const title = outreach ? "Faculty visits" : pages[index][1];
  const all = regs.flatMap((r) => r.problems);
  const pending = regs.filter((r) => r.payment === "Awaiting verification").length;
  const cards = [
    ["Industries", regs.length, Building2, "industries", "indigo"],
    ["Statements", all.length, ClipboardList, "problems", "blue"],
    ["Awaiting verification", pending, Clock3, "payments?status=Awaiting%20verification", "amber"],
    [
      live ? "Verified payments" : "Shortlisted",
      live
        ? regs.filter((r) => r.payment === "Verified").length
        : all.filter((p) => p.status === "Shortlisted").length,
      FileCheck2,
      live ? "payments?status=Verified" : "problems?status=Shortlisted",
      "green",
    ],
  ] as const;
  const rows: Row[] = activity
    ? data.activity.map((e) => ({
        r: regs.find((r) => r.id === e.id)!,
        tab: e.subject ?? "Details",
        title: e.action,
        sub: e.actor ? e.actor + " / " + e.role : e.id,
        status: "",
        date: e.time,
        detail: e.detail,
        actor: e.actor,
        role: e.role,
      }))
    : regs.flatMap((r) => {
        const base = { r, date: r.date, detail: "" };
        const proofs = {
          ...base,
          title: "Payment proof",
          sub: r.id,
          tab: "Payment",
          status: live ? "Payment" : r.payment,
        };
        const items = r.problems
          .filter((p) => !docs || p.attachment)
          .map((p) => ({
            ...base,
            title: docs ? "Brief · " + p.title : p.title,
            sub: p.id + " · " + p.domain,
            tab: p.id,
            status: live && docs ? "Statement" : p.status || p.domain,
            detail: p.note,
          }));
        if (docs) return live && !r.proof ? items : [proofs, ...items];
        if (problems) return items;
        return [
          {
            ...base,
            title: r.company,
            sub: live ? r.contact : r.sector,
            status: r.payment,
            detail: r.note,
            tab: payments ? "Payment" : "Details",
          },
        ];
      });
  const query = live ? search : params.get("q") || "",
    status = params.get("status") || "",
    domain = params.get("domain") || "";
  const filter = payments && status === "Pending" ? "Awaiting verification" : status;
  const order = params.get("sort") || "Newest";
  function change(k: string, v: string) {
    if (live && k === "q") {
      setSearch(v);
      v = "";
    }
    const next = new URLSearchParams(params);
    next.delete("page");
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  }
  const filtered = rows.filter(
    ({ r, title, sub, status: s, detail }) =>
      overview ||
      ((!filter || s === filter) &&
        (!domain || sub.endsWith(" · " + domain)) &&
        [r.company, r.contact, r.id, r.utr, r.email, title, sub, detail]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())),
  );
  if (!overview && order === "Oldest") filtered.reverse();
  if (!overview && order === "Company A–Z") filtered.sort((a, b) => a.r.company.localeCompare(b.r.company));
  const limit = overview ? 5 : 8;
  const count = Math.max(1, Math.ceil(filtered.length / limit));
  const page = overview ? 1 : Math.max(1, Math.min(count, parseInt(params.get("page") || "1") || 1));
  const visible = filtered.slice((page - 1) * limit, page * limit);
  const companyFirst = !problems && !docs && !activity;
  const headings = companyFirst
    ? ["Industry", "Reference", payments ? "UTR" : "Statements", "Registered", "Verification"]
    : [
        activity ? "Event" : docs ? "Document" : "Problem statement",
        "Industry",
        activity ? "Note" : live && docs ? "Type" : live && !rights ? "Domain" : "Status",
        activity ? "Time (IST)" : "Registered",
      ];
  function cells(row: Row) {
    const { r, title, detail, status } = row;
    return companyFirst
      ? [title, r.id, payments ? r.utr : String(r.problems.length), date(r.date), status]
      : [
          title,
          r.company,
          activity ? detail : status,
          activity
            ? date(row.date) +
              " · " +
              new Date(row.date).toLocaleTimeString("en-GB", {
                timeZone: "Asia/Kolkata",
                hour: "2-digit",
                minute: "2-digit",
              })
            : date(row.date),
        ];
  }
  function reportRows() {
    if (rights) {
      if (activity)
        return [
          ["Industry", "Registration", "Event", "Reviewer", "Role", "Notes", "Time (IST)"],
          ...filtered.map((row) => [
            row.r.company,
            row.r.id,
            row.title,
            row.actor ?? "",
            row.role ?? "",
            row.detail,
            cells(row)[3],
          ]),
        ];
      if (problems)
        return [
          [
            "Industry",
            "Reference",
            "Statement",
            "Title",
            "Domain",
            "Screening",
            "Description",
            "Audience",
            "Expected outcome",
            "Resources",
            "Attachment",
            "Notes",
          ],
          ...filtered.map((row) => {
            const p = row.r.problems.find((p) => p.id === row.tab)!;
            return [
              row.r.company,
              row.r.id,
              p.id,
              p.title,
              p.domain,
              p.status,
              p.brief,
              p.audience || "",
              p.outcome,
              p.resources || "",
              p.attachment ? "Yes" : "No",
              p.note,
            ];
          }),
        ];
      if (payments)
        return [
          [
            "Industry",
            "Reference",
            "UTR",
            "Statements",
            "Fee (INR)",
            "Verification",
            "Notes",
            "Registered",
          ],
          ...filtered.map(({ r }) => [
            r.company,
            r.id,
            r.utr,
            String(r.problems.length),
            String(r.amount ?? ""),
            r.payment,
            r.note,
            date(r.date),
          ]),
        ];
      if (!docs)
        return [
          [
            "Industry",
            "Reference",
            "Contact",
            "Email",
            "Phone",
            "Website",
            "Statements",
            "Registered",
            "Verification",
          ],
          ...filtered.map(({ r }) => [
            r.company,
            r.id,
            r.contact,
            r.email,
            r.phone || "",
            r.website || "",
            String(r.problems.length),
            date(r.date),
            r.payment,
          ]),
        ];
    }
    if (problems)
      return [
        [
          "Problem ID",
          "Problem statement",
          "Industry",
          "Domain",
          "Screening",
          "Description",
          "Expected outcome",
        ],
        ...filtered.map((row) => {
          const p = row.r.problems.find((item) => item.id === row.tab)!;
          return [p.id, p.title, row.r.company, p.domain, p.status, p.brief, p.outcome];
        }),
      ];
    if (companyFirst) return [[...headings, "Sector"], ...filtered.map((row) => [...cells(row), row.sub])];
    return [["Registration", ...headings], ...filtered.map((row) => [row.r.id, ...cells(row)])];
  }
  return (
    <div className={"desk" + (dark ? " night" : "") + (compact ? " compact" : "")}>
      <aside id="desktop-nav">
        <Sidebar
          facultyPortal={session?.facultyPortal}
          rights={rights}
          live={live}
          pending={pending}
          reset={reset}
        />
      </aside>
      <dialog ref={mobile} className="mobileSide" aria-label="Navigation">
        <Sidebar
          facultyPortal={session?.facultyPortal}
          rights={rights}
          live={live}
          pending={pending}
          reset={reset}
          close={() => mobile.current?.close()}
        />
      </dialog>
      <div className="work">
        <header>
          <button
            className="square collapseNav"
            aria-controls="desktop-nav"
            aria-expanded={!compact}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            title={compact ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleCompact}
          >
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <button
            className="hamburger square"
            aria-label="Open menu"
            onClick={() => mobile.current?.showModal()}
          >
            <Menu />
          </button>
          <div className="crumb">
            Administration <ChevronRight /> <strong>{title}</strong>
          </div>
          <span className="tag">
            {live ? (
              <>
                <ShieldCheck />{" "}
                {rights?.preview ? (
                  <select
                    className="rolePicker"
                    aria-label="Preview as role"
                    value={rights.role}
                    onChange={(e) => session.previewAs(e.target.value)}
                  >
                    {["Administrator", "Finance", "Reviewer", "Viewer"].map((role) => (
                      <option key={role}>{role}</option>
                    ))}
                  </select>
                ) : (
                  (rights?.role ?? (outreach ? "Committee" : "Read only"))
                )}
              </>
            ) : (
              <>
                <FlaskConical /> Demo
              </>
            )}
          </span>
          <div className="push" />
          <button className="square" aria-label={dark ? "Light mode" : "Dark mode"} onClick={toggleDark}>
            {dark ? <Sun /> : <Moon />}
          </button>
          {session && (
            <>
              <button
                className="square"
                title="Refresh registrations"
                aria-label="Refresh registrations"
                onClick={session.refresh}
              >
                <RefreshCw />
              </button>
              <button className="square" title="Sign out" aria-label="Sign out" onClick={session.logout}>
                <LogOut />
              </button>
            </>
          )}
          <div className="profile">
            <b>AD</b>
            <div>
              {session?.email || "Demo admin"}
              <span>{rights?.role ?? (live ? "Read only" : "Administrator")}</span>
            </div>
          </div>
        </header>
        <main>
          {outreach ? (
            <Committee
              token={session.token}
              inspect={(id) => {
                if (!regs.some((r) => r.id === id)) {
                  notify("Refresh registrations to load this new industry.");
                  return;
                }
                open({ id, tab: "Details" });
              }}
            />
          ) : (
            <>
              <div className="intro">
                <div>
                  <h1>{title}</h1>
                  <p>
                    {live
                      ? [
                          "Industry registrations and payment verification status.",
                          rights && !rights.admin
                            ? "View registration summaries and status. Contact details are restricted."
                            : "Open a registration to see its contact, statements and payment.",
                          canReview
                            ? "Screen each statement independently and record the reason for your decision."
                            : "Browse submitted problem statements by domain.",
                          canVerify
                            ? "Match the UTR and full amount against the bank credit before verifying."
                            : "View transfer references and verification status.",
                          "Open a registration to view its private payment proof or statement attachment.",
                          "Review decisions, notes and timestamps for your role. Open an event for its history.",
                        ][index]
                      : descriptions[index]}
                  </p>
                </div>
                {overview ? (
                  <Link
                    className="primary"
                    to={path(
                      rights && !canVerify ? "problems" : "payments?status=Awaiting%20verification",
                      live,
                    )}
                  >
                    {rights && !canVerify ? "View statements" : live ? "View payments" : "Review payments"}{" "}
                    <ArrowRight />
                  </Link>
                ) : (
                  (!live || rights?.admin) && (
                    <ExportMenu
                      report={!!rights}
                      key={section}
                      title={title}
                      section={section}
                      count={filtered.length}
                      rows={reportRows}
                    />
                  )
                )}
              </div>
              {storageError && (
                <p role="alert">Browser storage unavailable. Changes will be lost on reload.</p>
              )}
              {overview && (
                <section className="stats">
                  {cards.map(([label, n, Icon, url, tone]) => (
                    <Link
                      to={path(
                        rights && !canVerify && url.startsWith("payments")
                          ? "industries" + url.slice(8)
                          : url,
                        live,
                      )}
                      className="panel"
                      key={label}
                    >
                      <span className={"tile " + tone}>
                        <Icon />
                      </span>
                      <ArrowUpRight className="go" />
                      <strong>{n}</strong>
                      <span>{label}</span>
                    </Link>
                  ))}
                </section>
              )}
              <section className="panel tablePanel">
                {overview ? (
                  <div className="line">
                    <h2>Recent registrations</h2>
                    <Link to={path("industries", live)}>
                      View all <ArrowRight />
                    </Link>
                  </div>
                ) : (
                  <div className="tools">
                    <label className="search">
                      <Search />
                      <input
                        type="search"
                        aria-label="Search records"
                        placeholder="Search records…"
                        value={query}
                        onChange={(e) => change("q", e.target.value)}
                      />
                    </label>
                    {problems && (
                      <select
                        aria-label="Domain"
                        value={domain}
                        onChange={(e) => change("domain", e.target.value)}
                      >
                        <option value="">All domains</option>
                        {[...new Set(all.map((p) => p.domain))].map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    )}
                    {!activity && !(live && ((!rights && problems) || docs)) && (
                      <select
                        aria-label="Status"
                        value={status}
                        onChange={(e) => change("status", e.target.value)}
                      >
                        <option value="">All statuses</option>
                        {[
                          ...new Set(
                            docs
                              ? [...paymentStates, ...problemStates]
                              : problems
                                ? problemStates
                                : paymentStates,
                          ),
                        ].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    )}
                    <select
                      aria-label="Sort"
                      value={order}
                      onChange={(e) => change("sort", e.target.value)}
                    >
                      {["Newest", "Oldest", "Company A–Z"].map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                )}
                <table>
                  <thead>
                    <tr>
                      {headings.map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                      <th aria-label="Open record" />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row, i) => {
                      const r = row.r;
                      const show = () => open({ id: r.id, tab: row.tab });
                      return (
                        <tr key={i} onClick={show}>
                          {cells(row).map((v, j) => (
                            <td key={j} data-label={headings[j]}>
                              {!j ? (
                                <button
                                  className="record"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    show();
                                  }}
                                >
                                  {companyFirst && (
                                    <b className={"monogram shade" + (regs.indexOf(r) % 5)}>
                                      {r.company
                                        .split(" ")
                                        .map((w) => w[0])
                                        .join("")}
                                    </b>
                                  )}
                                  <span>
                                    {v}
                                    <small>{row.sub}</small>
                                  </span>
                                </button>
                              ) : headings[j] === "Verification" || headings[j] === "Status" ? (
                                <span className={"pill " + statusClass(v)}>{v}</span>
                              ) : (
                                v || "—"
                              )}
                            </td>
                          ))}
                          <td>
                            <ChevronRight />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!visible.length && (
                  <div className="empty">
                    {activity && !rows.length ? (
                      <h3>No decisions recorded yet</h3>
                    ) : live && !regs.length ? (
                      <h3>No registrations yet</h3>
                    ) : (
                      <>
                        <h3>No matching records</h3>
                        <button
                          onClick={() => {
                            setSearch("");
                            setParams({});
                          }}
                        >
                          Clear filters
                        </button>
                      </>
                    )}
                  </div>
                )}
                {!overview && (
                  <div className="pager">
                    {filtered.length} records <div className="push" />
                    <button
                      className="square"
                      aria-label="Previous page"
                      disabled={page === 1}
                      onClick={() => change("page", String(page - 1))}
                    >
                      <ChevronLeft />
                    </button>
                    {page} / {count}
                    <button
                      className="square"
                      aria-label="Next page"
                      disabled={page >= count}
                      onClick={() => change("page", String(page + 1))}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                )}
              </section>
              {overview && (
                <div className="panel dates">
                  <CalendarDays />
                  <strong>Key dates</strong>
                  <span>
                    Industry deadline <b>20 Jan 2027</b>
                  </span>
                  <span>
                    Screening <b>21–23 Jan 2027</b>
                  </span>
                  <span>
                    Notify industries <b>24 Jan 2027</b>
                  </span>
                </div>
              )}
            </>
          )}
        </main>
      </div>
      {message && (
        <div className="notice" role="status">
          <Check />
          {message}
        </div>
      )}
      {selected && (
        <ReviewPanel
          mailToken={import.meta.env.MODE === "staging" && rights?.admin ? session?.token : undefined}
          readOnly={live && !(selection.tab === "Payment" ? canVerify : canReview)}
          history={
            rights
              ? data.activity.filter((e) => e.id === selected.id && e.subject === selection.tab)
              : undefined
          }
          loadDocument={session?.loadDocument}
          key={selection.tab}
          r={selected}
          tab={selection.tab}
          close={() => open(null)}
          select={(tab) => open({ id: selected.id, tab })}
          save={async (decision) => {
            if (session) {
              const subject = selection.tab;
              const item =
                subject === "Payment" ? selected : selected.problems.find((p) => p.id === subject)!;
              const entry = await session.save(selected.id, subject, item.revision ?? 0, decision);
              const updated = review(data, selected.id, decision, entry.time);
              const record = updated.registrations.find((r) => r.id === selected.id)!;
              if (subject === "Payment") record.revision = entry.revision;
              else record.problems.find((p) => p.id === subject)!.revision = entry.revision;
              setData({ ...updated, activity: [{ ...entry, company: record.company }, ...data.activity] });
              notify("Review saved");
              open(null);
              return;
            }
            commit(
              review(data, selected.id, decision, new Date().toISOString()),
              "Review saved in this browser",
            );
            open(null);
          }}
        />
      )}
    </div>
  );
}
