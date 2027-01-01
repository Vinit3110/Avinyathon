import { useEffect, useState } from "react";
import { Apply } from "./Requests";
import { Plus, History as Clock, LogOut, CheckCircle2 } from "lucide-react";
import { Login } from "../admin/Access";
import logo from "@/assets/avinyathon-2027.svg";
import { History } from "./Visits";
import { responses } from "./responses.js";
import { useVisits, type Data, type Visit } from "./useVisits";

const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const blank = {
  industry: "",
  location: "",
  address: "",
  sector: "",
  person: "",
  designation: "",
  phone: "",
  email: "",
  response: "",
  followUp: "",
  remarks: "",
};
function Entry({
  initial,
  data,
  save,
  busy,
  error,
}: {
  initial?: Visit;
  data: Data;
  save: (body: object) => Promise<boolean>;
  busy: boolean;
  error: string;
}) {
  const [v, set] = useState(() => {
    const value = { ...blank, date: today() };
    if (initial) for (const k of Object.keys(value) as (keyof typeof value)[]) value[k] = initial[k];
    return value;
  });
  const [id] = useState(() => crypto.randomUUID());
  const [suggest, show] = useState(false);
  const [invalid, warn] = useState("");
  const matches = data.sites
    .filter((s) => s.industry.toLowerCase().includes(v.industry.toLowerCase().trim()))
    .slice(0, 6);
  const last = data.visits.find((r) => r.industry === v.industry && r.location === v.location);
  function input(k: keyof typeof v, label: string, required = false, type = "text") {
    return (
      <label>
        {label}
        {required ? " *" : ""}
        <input
          name={k}
          type={type}
          autoComplete="off"
          value={v[k]}
          maxLength={k === "address" ? 500 : k === "phone" ? 30 : k === "email" ? 254 : 160}
          min={k === "followUp" ? v.date : undefined}
          max={k === "date" ? today() : undefined}
          required={required}
          onChange={(e) => {
            warn("");
            if (k === "industry") show(true);
            set({ ...v, [k]: e.target.value });
          }}
        />
      </label>
    );
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!v.phone.trim() && !v.email.trim()) {
          warn("Add a phone number or email so the committee can follow up.");
          return;
        }
        await save({ ...v, id: initial?.id || id, revision: initial?.revision });
      }}
    >
      <fieldset disabled={busy}>
        <div className="vCard">
          <h2>1 · Industry</h2>
          {input("industry", "Industry name", true)}
          {suggest && v.industry.trim() && matches.length > 0 && (
            <div className="vMatches">
              <small>Use a saved site</small>
              {matches.map((s) => (
                <button
                  key={s.site}
                  type="button"
                  onClick={() => {
                    set({
                      ...v,
                      industry: s.industry,
                      location: s.location,
                      address: s.address,
                      sector: s.sector,
                    });
                    show(false);
                  }}
                >
                  {s.industry} · {s.location}
                </button>
              ))}
              <button type="button" onClick={() => show(false)}>
                Keep typing a new site
              </button>
            </div>
          )}
          <div className="vGrid">
            {input("location", "Location / locality", true)}
            {input("sector", "Sector")}
          </div>
          {input("address", "Street address")}
        </div>
        <div className="vCard">
          <h2>2 · Person you met</h2>
          {last && (
            <button
              type="button"
              onClick={() => {
                const { person, designation, phone, email } = last;
                set({ ...v, person, designation, phone, email });
                warn("");
              }}
            >
              Reuse my last contact · {last.person}
            </button>
          )}
          <div className="vGrid">
            {input("person", "Full name", true)}
            {input("designation", "Designation")}
          </div>
          <p>Enter a phone number or email. You can include both.</p>
          <div className="vGrid">
            {input("phone", "Phone", false, "tel")}
            {input("email", "Email", false, "email")}
          </div>
        </div>
        <div className="vCard">
          <h2>3 · Visit</h2>
          <label>
            Industry response
            <select value={v.response} onChange={(e) => set({ ...v, response: e.target.value })}>
              <option value="">No response yet</option>
              {responses.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <div className="vGrid">
            {input("date", "Visit date", true, "date")}
            {input("followUp", "Follow-up date (optional)", false, "date")}
          </div>
          <label>
            Remarks
            <textarea
              rows={3}
              maxLength={2000}
              value={v.remarks}
              placeholder="Interest, questions or next steps"
              onChange={(e) => set({ ...v, remarks: e.target.value })}
            />
          </label>
        </div>
        <div className="vSave">
          {(invalid || error) && <p role="alert">{invalid || error}</p>}
          <button className="vAction">{busy ? "Saving…" : initial ? "Save changes" : "Save visit"}</button>
        </div>
      </fieldset>
    </form>
  );
}

function Portal({ token, logout }: { token: string; logout: () => void }) {
  const { data, save, error, busy, retry } = useVisits(token, false);
  const [tab, view] = useState("new");
  const [editing, edit] = useState<Visit>();
  const [saved, confirm] = useState("");
  const expires = data?.expires;
  useEffect(() => {
    const timer = expires ? window.setTimeout(logout, expires - Date.now()) : undefined;
    window.addEventListener("pagehide", logout);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", logout);
    };
  }, [expires, logout]);
  return (
    <div className="facultyPage visits">
      <header>
        <img src={logo} alt="Avinyathon" />
        <div>
          <strong>Faculty portal</strong>
          <small>{data?.name || "Industry visits"}</small>
        </div>
        <button aria-label="Sign out" onClick={logout}>
          <LogOut size={20} /> Sign out
        </button>
      </header>
      <main>
        {!data ? (
          <div className="vCard">
            <p role="status">{error || "Loading visits…"}</p>
            {error && <button onClick={retry}>Retry</button>}
          </div>
        ) : data.access ? (
          <Apply
            key={data.access.revision}
            access={data.access}
            email={data.email}
            save={save}
            retry={retry}
            busy={busy}
            error={error}
          />
        ) : (
          <>
            <div className="vTabs">
              <button
                disabled={busy}
                aria-pressed={tab === "new"}
                onClick={() => {
                  edit(undefined);
                  view("new");
                  confirm("");
                }}
              >
                <Plus />
                Log visit
              </button>
              <button disabled={busy} aria-pressed={tab === "history"} onClick={() => view("history")}>
                <Clock />
                My visits
              </button>
            </div>
            {saved && (
              <div className="vCard vSuccess" role="status">
                <CheckCircle2 /> {saved}
              </div>
            )}
            <div hidden={tab !== "new"}>
              <h1>{editing ? "Update visit" : "Log an industry visit"}</h1>
              {editing && (
                <button
                  onClick={() => {
                    edit(undefined);
                    view("history");
                  }}
                >
                  Cancel changes
                </button>
              )}
              <p>Fields marked * are required.</p>
              <Entry
                initial={editing}
                key={editing?.id || saved}
                data={data}
                busy={busy}
                error={error}
                save={async (body) => {
                  const ok = await save(body);
                  if (ok) {
                    edit(undefined);
                    confirm("Visit saved · " + (body as { industry: string }).industry);
                    view("history");
                    window.scrollTo(0, 0);
                  }
                  return ok;
                }}
              />
            </div>
            {tab === "history" && (
              <>
                <div className="vBar">
                  <h1>My visits</h1>
                  <button onClick={retry}>Refresh</button>
                </div>
                {error && <p role="alert">{error}</p>}
                <History
                  data={data}
                  rows={data.visits}
                  edit={(v) => {
                    edit(v);
                    confirm("");
                    view("new");
                    window.scrollTo(0, 0);
                  }}
                />
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function Faculty() {
  const [token, setToken] = useState("");
  return token ? (
    <Portal
      token={token}
      logout={() => {
        window.google?.accounts.id.disableAutoSelect();
        setToken("");
      }}
    />
  ) : (
    <div className="adminAccess">
      <section>
        <img src={logo} alt="Avinyathon 2027" />
        <h1>Faculty portal</h1>
        <p>Use your @kbtcoe.org Google Workspace account to request access or log industry visits.</p>
        <Login signIn={setToken} />
        <a href="/">Public website</a>
      </section>
    </div>
  );
}
