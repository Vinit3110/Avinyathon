import { useState } from "react";
import { CheckCircle2, Clock, FilePenLine, ShieldX } from "lucide-react";
import type { Application, Data, Review } from "./useVisits";

type Controls = {
  save: (body: object) => Promise<boolean>;
  busy: boolean;
  retry: () => void;
  error: string;
};
const when = (date: string) =>
  new Date(date.replace(" ", "T") + "Z").toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }) + " IST";

export function Apply({
  access: a,
  email,
  save,
  retry,
  busy,
  error,
}: Controls & { access: Application; email: string }) {
  const edit = a.state === "Changes requested";
  const pending = a.state === "Pending";
  const form = edit || a.state === "New";
  const Icon = pending ? Clock : form ? FilePenLine : ShieldX;
  return (
    <section className="vCard accessCard">
      <div className="accessTitle">
        <Icon size={26} />
        <strong>Faculty access</strong>
      </div>
      <h1>
        {pending
          ? "Request received"
          : edit
            ? "Changes requested"
            : form
              ? "Request access"
              : "Request rejected"}
      </h1>
      <p>{email} · Verified Workspace account</p>
      {a.updated && <small>Updated {when(a.updated)}</small>}
      {a.note && (
        <div className="accessNote">
          <strong>Committee feedback</strong>
          <p>{a.note}</p>
        </div>
      )}
      {form ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await save({
              ...Object.fromEntries(new FormData(e.currentTarget)),
              action: "apply",
              revision: a.revision,
            });
          }}
        >
          <fieldset disabled={busy}>
            <p>
              One approval covers all your industry visits. The organizing committee will review these
              details.
            </p>
            <label>
              Full name
              <input
                name="name"
                required
                minLength={2}
                maxLength={160}
                autoComplete="name"
                defaultValue={a.name}
              />
            </label>
            <div className="vGrid">
              <label>
                Department
                <input
                  required
                  name="department"
                  minLength={2}
                  maxLength={160}
                  defaultValue={a.department}
                  placeholder="Mechanical Engineering"
                />
              </label>
              <label>
                Designation
                <input
                  required
                  name="designation"
                  minLength={2}
                  maxLength={160}
                  defaultValue={a.designation}
                  placeholder="Assistant Professor"
                />
              </label>
            </div>
            <label>
              Mobile number (optional)
              <input
                type="tel"
                name="phone"
                pattern="[+]?[0-9]{10,15}"
                maxLength={16}
                autoComplete="tel"
                defaultValue={a.phone}
                placeholder="10–15 digits"
              />
            </label>
            <button className="vAction">
              {busy ? "Saving…" : edit ? "Resubmit request" : "Request access"}
            </button>
          </fieldset>
        </form>
      ) : (
        <div className="accessNote" role="status">
          <strong>{a.name}</strong>
          <p>
            {a.designation} · {a.department}
          </p>
          <p>
            {pending
              ? "Your request is awaiting committee approval. Refresh here or sign in again later to check the decision."
              : "Contact the organizing committee if you think this decision needs review."}
          </p>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {(!form || error) && (
        <button type="button" onClick={retry} disabled={busy}>
          Refresh status
        </button>
      )}
    </section>
  );
}

function ReviewCard({
  item,
  data,
  busy,
  save,
  announce,
}: Pick<Controls, "busy" | "save"> & {
  item: Review;
  data: Data;
  announce: (text: string) => void;
}) {
  const [note, set] = useState("");
  const [warning, warn] = useState("");
  async function decide(state: string) {
    if (state !== "Approved" && !note.trim()) {
      warn("Enter a reason for the applicant.");
      return;
    }
    if (!window.confirm(state + " · " + item.name + " (" + item.email + ")?")) return;
    warn("");
    if (await save({ action: "review", email: item.email, revision: item.revision, state, note }))
      announce(item.name + " · " + state);
  }
  const id = data.faculty.find((m) => m.email === item.email)?.facultyId;
  return (
    <article className="vCard accessReview">
      <div className="vBar">
        <strong>
          {item.name} {id && "· " + id}
        </strong>
        <span className="requestState">{item.state}</span>
      </div>
      <p>
        {item.designation} · {item.department}
      </p>
      <p>
        {item.email} {item.phone && " · " + item.phone}
      </p>
      <small>{when(item.updated)}</small>
      <details>
        <summary>Request history</summary>
        {data.events
          ?.filter((e) => e.email === item.email)
          .map((e) => (
            <div className="accessNote" key={e.id}>
              <strong>
                {e.state === "Pending" ? (e.revision === 1 ? "Submitted" : "Resubmitted") : e.state}
              </strong>
              <small>
                {e.actor} · {when(e.updated)}
              </small>
              <p>{e.note}</p>
            </div>
          ))}
      </details>
      {item.state === "Pending" && (
        <fieldset disabled={busy}>
          <label>
            Feedback visible to applicant
            <textarea
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => set(e.target.value)}
              placeholder="Required for changes or rejection"
            />
          </label>
          {warning && <p role="alert">{warning}</p>}
          <div className="vBar">
            <button type="button" className="vAction" onClick={() => decide("Approved")}>
              <CheckCircle2 size={18} /> Approve access
            </button>
            <button type="button" onClick={() => decide("Changes requested")}>
              Request changes
            </button>
            <button type="button" className="rejectRequest" onClick={() => decide("Rejected")}>
              Reject
            </button>
          </div>
        </fieldset>
      )}
    </article>
  );
}

export function Requests({ data, busy, save, error, retry }: Controls & { data: Data }) {
  const [filter, set] = useState("All");
  const [message, announce] = useState("");
  const items = data.requests?.filter((r) => filter === "All" || r.state === filter) || [];
  return (
    <section>
      <div className="vBar">
        <h2>Access requests</h2>
        <label>
          Show
          <select value={filter} onChange={(e) => set(e.target.value)}>
            {["All", "Pending", "Changes requested", "Approved", "Rejected"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <div role="alert">
          {error}
          <button onClick={retry}>Refresh requests</button>
        </div>
      ) : (
        message && <p role="status">{message}</p>
      )}
      {items.map((item) => (
        <ReviewCard
          key={item.email + item.revision}
          item={item}
          data={data}
          busy={busy}
          save={save}
          announce={announce}
        />
      ))}
      {!items.length && (
        <div className="vCard">No {filter === "All" ? "" : filter.toLowerCase()} requests to show.</div>
      )}
    </section>
  );
}
