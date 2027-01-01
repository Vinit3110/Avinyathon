import { useState } from "react";
import type { Member } from "./useVisits";

type Profile = Omit<Member, "active">;
type Props = { busy: boolean; save: (body: object) => Promise<boolean>; members: Member[] };
async function parseFile(file: File) {
  if (file.size > 2 * 1024 * 1024) throw Error("Choose a file under 2 MB.");
  let grid: unknown[][];
  if (file.name.toLowerCase().endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    grid = await readSheet(file);
  } else {
    const Papa = await import("papaparse");
    const parsed = Papa.default.parse<string[]>(await file.text(), {
      skipEmptyLines: "greedy",
      delimiter: ",",
    });
    if (parsed.errors.length) throw Error("Check the CSV format.");
    grid = parsed.data;
  }
  const [header, ...rows] = grid;
  const keys = header?.map((h) => String(h).trim().toLowerCase()) || [];
  if (!keys.includes("name") || !keys.includes("email"))
    throw Error("Include Name and Email column headings.");
  if (!rows.length || rows.length > 100) throw Error("Include 1 to 100 faculty members per file.");
  const seen = new Set<string>();
  return rows.map((r, i) => {
    const get = (key: string) => String(r[keys.indexOf(key)] ?? "").trim();
    const email = get("email").toLowerCase(),
      name = get("name");
    if (!name || !/^\S+@kbtcoe\.org$/.test(email) || seen.has(email))
      throw Error("Check the name, email or duplicate address in row " + (i + 2) + ".");
    seen.add(email);
    return { name, email, department: get("department"), designation: get("designation") };
  });
}
export default function Directory({ busy, save, members }: Props) {
  const [list, set] = useState<Profile[]>([]);
  const [message, notify] = useState("");
  const [reading, read] = useState(false);
  const [selected, select] = useState("");
  const current = members.find((m) => m.email === selected);
  const updates = list.filter((m) => members.some((x) => x.email === m.email)).length;
  return (
    <>
      <details className="vCard">
        <summary>Add or edit a faculty profile</summary>
        <label>
          Profile
          <select value={selected} onChange={(e) => select(e.target.value)}>
            <option value="">New faculty member</option>
            {members.map((m) => (
              <option key={m.email} value={m.email}>
                {m.facultyId} {m.name} · {m.email}
              </option>
            ))}
          </select>
        </label>
        <form
          key={selected}
          className="vGrid"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const profile = Object.fromEntries(new FormData(form));
            if (!current && members.some((m) => m.email === String(profile.email).trim().toLowerCase())) {
              notify("Select that email in Profile to update the existing member.");
              return;
            }
            if (await save({ ...profile, active: current ? !!current.active : true })) {
              form.reset();
              select("");
              notify("Profile saved.");
            }
          }}
        >
          <label>
            Faculty name
            <input name="name" required maxLength={160} defaultValue={current?.name} />
          </label>
          <label>
            Workspace email (@kbtcoe.org)
            <input type="email" name="email" required readOnly={!!current} defaultValue={current?.email} />
          </label>
          <label>
            Department
            <input name="department" maxLength={160} defaultValue={current?.department} />
          </label>
          <label>
            Designation
            <input name="designation" maxLength={160} defaultValue={current?.designation} />
          </label>
          <button className="vAction" disabled={busy}>
            Save profile
          </button>
        </form>
      </details>
      <details className="vCard">
        <summary>Import Excel or CSV</summary>
        <p>
          Use @kbtcoe.org addresses with Name and Email, with optional Department and Designation. Up to 100 rows. New members gain
          access immediately after you confirm. Existing access stays unchanged.
        </p>
        <a
          href="data:text/csv;charset=utf-8,Name%2CEmail%2CDepartment%2CDesignation%0A"
          download="faculty-template.csv"
        >
          Download CSV template
        </a>
        <input
          type="file"
          aria-label="Faculty file"
          accept=".csv,.xlsx"
          disabled={busy || reading}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            read(true);
            set([]);
            notify("");
            try {
              set(await parseFile(file));
            } catch (err) {
              notify(err instanceof Error ? err.message : "Cannot read file.");
            } finally {
              read(false);
            }
          }}
        />
        {reading && <p>Reading file…</p>}
        {list.length > 0 && (
          <>
            <div className="vPreview">
              {list.map((m) => (
                <p key={m.email}>
                  {m.name} · {m.email} · {m.department} {m.designation}
                </p>
              ))}
            </div>
            <button
              className="vAction"
              disabled={busy}
              onClick={async () => {
                if (await save({ action: "import", members: list })) {
                  notify("Imported " + list.length + " faculty profiles.");
                  set([]);
                }
              }}
            >
              Confirm import · {list.length - updates} new · {updates} updates
            </button>
            <button disabled={busy} onClick={() => set([])}>
              Cancel
            </button>
          </>
        )}
      </details>
      {message && <p role="status">{message}</p>}
    </>
  );
}
