import { MailStatus } from "./MailStatus";
import { useEffect, useRef, useState } from "react";
import { PrivateDocument, type LoadDocument } from "./PrivateDocument";
import { Download, FileText, X } from "lucide-react";
import { download } from "./download";
import { feeLabel } from "@/lib/submission";
import { paymentStates, problemStates, type Decision, type Registration, type Problem } from "./model";

export type Selection = { id: string; tab: string };
function Document({ r, p }: { r: Registration; p?: Problem }) {
  const body = p
    ? [p.id, p.title, p.brief, "Expected outcome", p.outcome]
    : [
        "Transfer acknowledgement",
        r.utr,
        feeLabel(r.problems.length),
        "For demonstration only. No funds transferred.",
      ];
  return (
    <section className="sheet">
      <div className="line">
        <span>
          <FileText size={17} /> Sample {p ? "brief" : "payment proof"}
        </span>
        <button
          className="square"
          aria-label="Download sample document"
          onClick={() => download((p?.id || r.id) + ".txt", ["SAMPLE", r.company, ...body].join("\n\n"))}
        >
          <Download />
        </button>
      </div>
      <div className="paper">
        <small>AVINYATHON 2027 &nbsp; / &nbsp; SAMPLE</small>
        <h3>{r.company}</h3>
        {body.map((s, i) => (
          <p key={i}>{s}</p>
        ))}
      </div>
    </section>
  );
}

type Props = {
  mailToken?: string;
  loadDocument?: LoadDocument;
  readOnly: boolean;
  history?: import("./model").Entry[];
  r: Registration;
  tab: string;
  close: () => void;
  select: (tab: string) => void;
  save: (decision: Decision) => void | Promise<void>;
};
export function ReviewPanel({ mailToken, history, loadDocument, readOnly, r, tab, close, select, save }: Props) {
  const [saving, setSaving] = useState(false);
  const live = !!loadDocument;
  const dialog = useRef<HTMLDialogElement>(null);
  const problem = r.problems.find((p) => p.id === tab);
  const [status, setStatus] = useState<string>(problem?.status || r.payment);
  const [note, setNote] = useState(problem?.note ?? r.note ?? "");
  const [confirmed, setConfirmed] = useState(live ? false : r.confirmed);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  const payment = tab === "Payment";
  const needsNote = ["Rejected", "Flagged", "Clarification"].includes(status);
  const original = problem?.status || r.payment;
  const dirty = status !== original || note !== (problem?.note ?? r.note ?? "");
  function leave(next?: string) {
    if (saving) return;
    if (dirty && !window.confirm("Discard unsaved review changes?")) return;
    if (next) select(next);
    else close();
  }
  return (
    <dialog
      className="drawer"
      aria-labelledby="review-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
      onClick={(e) => {
        if (e.target === dialog.current && e.clientX < dialog.current.getBoundingClientRect().left) leave();
      }}
    >
      <div className="drawerHead">
        <div className="line">
          <small>
            {r.id} · {readOnly ? "Read only" : live ? "Committee review" : "Demo record"}
          </small>
          <button className="square" aria-label="Close details" onClick={() => leave()}>
            <X />
          </button>
        </div>
        <h2 id="review-title">{r.company}</h2>
        <div className="switches">
          {["Details", ...r.problems.map((p) => p.id), ...(live && !r.utr ? [] : ["Payment"])].map((t) => (
            <button
              key={t}
              aria-pressed={t === tab}
              onClick={() => {
                if (t !== tab) leave(t);
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {tab === "Details" ? (
        <div className="drawerBody">
          <h3>Industry details</h3>
          <dl>
            {Object.entries({
              ...(live
                ? r.phone
                  ? { Phone: r.phone, Website: r.website || "-", Contact: r.contact, Email: r.email }
                  : {}
                : { Sector: r.sector, Contact: r.contact, Email: r.email }),
              Registered: live
                ? new Date(r.date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST"
                : r.date,
              "Payment verification": r.payment,
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h3>Problem statements ({r.problems.length})</h3>
          {!r.problems.length && <p>Statement details unavailable.</p>}
          {r.problems.map((p) => (
            <button key={p.id} className="brief" onClick={() => select(p.id)}>
              <small>
                {p.id} · {p.status || p.domain}
              </small>
              {p.title}
            </button>
          ))}
          {mailToken && <MailStatus key={r.id} token={mailToken} id={r.id}/>}
          {(!live || r.utr) && (
            <button className="primary" onClick={() => select("Payment")}>
              {readOnly ? "View payment" : "Review payment"}
            </button>
          )}
        </div>
      ) : (
        <div className="drawerBody">
          {live ? (
            <>
              {problem ? (
                <>
                  <small>{problem.domain}</small>
                  <h3>{problem.title}</h3>
                  {!problem.brief ? (
                    <p>Statement details are unavailable for this role.</p>
                  ) : (
                    <>
                      <p>{problem.brief}</p>
                      <h4>Target audience</h4>
                      <p>{problem.audience}</p>
                      <h4>Expected outcome</h4>
                      <p>{problem.outcome}</p>
                      {loadDocument && problem.attachment ? (
                        <PrivateDocument
                          id={r.id}
                          slot={"resource" + r.problems.indexOf(problem)}
                          load={loadDocument}
                        />
                      ) : (
                        <p>No attachment supplied.</p>
                      )}
                      {problem.resources && (
                        <>
                          <h4>Resources</h4>
                          <p>{problem.resources}</p>
                        </>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <dl>
                    {Object.entries({
                      Verification: r.payment,
                      UTR: r.utr,
                      Statements: r.problems.length,
                      "Registration fee":
                        r.amount == null
                          ? "Unavailable"
                          : r.amount.toLocaleString("en-IN", {
                              style: "currency",
                              currency: "INR",
                              maximumFractionDigits: 0,
                            }),
                    }).map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {loadDocument && r.proof ? (
                    <PrivateDocument id={r.id} slot="proof" load={loadDocument} />
                  ) : (
                    <p>Payment proof unavailable.</p>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              {problem ? (
                <>
                  <small>{problem.domain}</small>
                  <h3>{problem.title}</h3>
                  <p>{problem.brief}</p>
                  <h4>Expected outcome</h4>
                  <p>{problem.outcome}</p>
                  {problem.attachment ? (
                    <Document r={r} p={problem} />
                  ) : (
                    <p>No supporting file supplied.</p>
                  )}
                </>
              ) : (
                <>
                  <dl>
                    <div>
                      <dt>Statements</dt>
                      <dd>{r.problems.length}</dd>
                    </div>
                    <div>
                      <dt>Registration fee</dt>
                      <dd>{feeLabel(r.problems.length)}</dd>
                    </div>
                    <div>
                      <dt>UTR</dt>
                      <dd>{r.utr}</dd>
                    </div>
                  </dl>
                  <p>
                    Proof received. Confirm the UTR and full amount against the bank statement before
                    marking this transfer verified.
                  </p>
                  <Document r={r} />
                </>
              )}
            </>
          )}
          {readOnly && history && (
            <>
              <h4>{original}</h4>
              {note && <p>{note}</p>}
            </>
          )}
          {!readOnly && (
            <form
              className="decisionForm"
              onSubmit={async (e) => {
                e.preventDefault();
                if (saving || !dirty) return;
                setSaving(true);
                setError("");
                try {
                  if (needsNote && !note.trim()) throw Error("Add a reason for this decision.");
                  if (problem)
                    await save({
                      kind: "problem",
                      problemId: problem.id,
                      status: status as Problem["status"],
                      note,
                    });
                  else
                    await save({
                      kind: "payment",
                      status: status as Registration["payment"],
                      confirmed,
                      note,
                    });
                } catch (err) {
                  setError(
                    err instanceof TypeError || err instanceof DOMException
                      ? "Save unconfirmed. Refresh to check the latest decision before retrying."
                      : (err as Error).message,
                  );
                } finally {
                  setSaving(false);
                }
              }}
            >
              <fieldset disabled={saving}>
                <label>
                  {payment ? "Verification decision" : "Review decision"}
                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setError("");
                      setConfirmed(false);
                    }}
                  >
                    {(payment ? paymentStates : problemStates).map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                {payment && status === "Verified" && (
                  <label className="confirm">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => {
                        setConfirmed(e.target.checked);
                        setError("");
                      }}
                    />
                    I matched the UTR and full fee to the bank credit for this registration.
                  </label>
                )}
                <label>
                  Internal notes {needsNote ? "(required)" : "(optional)"}
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      setError("");
                    }}
                  />
                </label>
                {error && <p role="alert">{error}</p>}
                <button
                  type="submit"
                  className="primary"
                  disabled={!dirty || saving || (payment && status === "Verified" && !confirmed)}
                >
                  {saving ? "Saving..." : "Save review"}
                </button>
              </fieldset>
            </form>
          )}
          {history && history.length > 0 && (
            <section className="auditTrail">
              <h4>Decision history</h4>
              {history.map((event) => (
                <article key={event.seq}>
                  <strong>{event.action}</strong>
                  <small>
                    {event.actor} / {event.role}
                  </small>
                  <small>
                    {new Date(event.time).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
                  </small>
                  {event.detail && <p>{event.detail}</p>}
                </article>
              ))}
            </section>
          )}
        </div>
      )}
    </dialog>
  );
}
