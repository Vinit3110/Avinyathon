export const paymentStates = ["Awaiting verification", "Verified", "Flagged", "Rejected"] as const;
export const problemStates = ["Pending", "In review", "Shortlisted", "Clarification", "Rejected"] as const;
export type Payment = (typeof paymentStates)[number];
export type Review = (typeof problemStates)[number];
export type Problem = {
  id: string;
  domain: string;
  title: string;
  revision?: number;
  audience?: string;
  resources?: string;
  brief: string;
  outcome: string;
  status: Review;
  note: string;
  attachment: boolean;
};
export type Registration = {
  id: string;
  company: string;
  contact: string;
  email: string;
  proof?: boolean;
  revision?: number;
  phone?: string;
  website?: string;
  amount?: number | null;
  sector: string;
  date: string;
  utr: string;
  payment: Payment;
  note: string;
  confirmed: boolean;
  problems: Problem[];
};
export type AccessRights = {
  role: string;
  preview: boolean;
  finance: boolean;
  screen: boolean;
  admin: boolean;
};
export type Entry = {
  actor?: string;
  role?: string;
  subject?: string;
  revision?: number;
  seq?: number;
  status?: string;
  time: string;
  id: string;
  company: string;
  action: string;
  detail: string;
};
export type Workspace = { registrations: Registration[]; activity: Entry[] };

const briefs = [
  [
    "Automation",
    "Detect packaging line stoppages",
    "Operators record line stoppages by hand. Short interruptions go unreported between shifts.",
    "Build a sensor prototype to classify interruptions and produce a shift summary.",
  ],
  [
    "Software",
    "Plan last-mile delivery routes",
    "Routes are fixed even when order volumes vary by neighbourhood.",
    "Compare planned distance and delivery windows for a sample fleet.",
  ],
  [
    "Hardware",
    "Monitor cold storage doors",
    "Frequent door opening leads to temperature excursions in a cold room.",
    "Design a battery-powered sensor with a local warning and event log.",
  ],
  [
    "Maintenance",
    "Predict spindle wear",
    "Unexpected spindle wear causes dimensional errors during long production runs.",
    "Use sample vibration data to flag machines for inspection.",
  ],
  [
    "Software",
    "Trace component batches",
    "Quality engineers spend hours matching part labels to incoming batches.",
    "Create a searchable batch history with QR labels and a recall report.",
  ],
  [
    "Automation",
    "Automate fill-level inspection",
    "Bottles are inspected visually at the end of the filling line.",
    "Demonstrate camera-based inspection on sample images under changing light.",
  ],
  [
    "Hardware",
    "Track water use across workshops",
    "One shared water meter obscures leaks in individual workshop lines.",
    "Prototype a low-cost meter and identify unusual flow patterns.",
  ],
  [
    "Design",
    "Redesign a sorting workstation",
    "Operators reach across the conveyor to sort parts of different sizes.",
    "Model a compact workstation and compare reach distances for three operators.",
  ],
  [
    "Software",
    "Schedule shared testing equipment",
    "Lab reservations overlap when teams use independent calendars.",
    "Prototype a booking tool that prevents overlaps and tracks waiting lists.",
  ],
  [
    "Maintenance",
    "Prioritize field repairs",
    "Technicians visit pumps in request order without information about the severity of faults.",
    "Develop a priority queue using downtime, fault severity and travel time.",
  ],
  [
    "Design",
    "Simplify returnable packaging",
    "Reusable trays take up too much space on the return trip.",
    "Develop a stackable tray concept and document the storage footprint.",
  ],
  [
    "Automation",
    "Sort fruit by surface defects",
    "Manual sorting decisions vary between shifts and lighting conditions.",
    "Compare defect detection accuracy on a small labelled image set.",
  ],
  [
    "Software",
    "Reconcile warehouse stock",
    "Bin counts and dispatch slips are updated separately.",
    "Build an offline-first stock reconciliation tool with an exception report.",
  ],
  [
    "Hardware",
    "Log machine energy consumption",
    "Workshop staff cannot distinguish idle power from active use.",
    "Demonstrate a non-invasive logger using simulated power signals.",
  ],
  [
    "Software",
    "Improve service ticket routing",
    "Support teams forward requests several times before finding the right technician.",
    "Suggest a department based on equipment category and reported symptoms.",
  ],
];

const companies = [
  ["Aster Motion", "Industrial automation", "Nisha Shah"],
  ["Verdant Foods", "Food processing", "Sahil Nair"],
  ["Nova Precision", "Manufacturing", "Aarav Rao"],
  ["Orbit Logistics", "Supply chain", "Ira Singh"],
  ["Kaveri Pumps", "Engineering", "Ananya Kulkarni"],
  ["Helio Systems", "Energy", "Dev Joshi"],
  ["Cobalt Labs", "Testing services", "Arun Jain"],
  ["Terra Machines", "Agriculture", "Naina Iyer"],
  ["Prism Packaging", "Packaging", "Jay Desai"],
  ["Delta Controls", "Electronics", "Neha Patil"],
];

export function seed(): Workspace {
  let offset = 0;
  const registrations = companies.map(([company, sector, contact], i): Registration => {
    const payment: Payment = (
      [
        "Awaiting verification",
        "Verified",
        "Flagged",
        "Awaiting verification",
        "Verified",
        "Verified",
        "Awaiting verification",
        "Verified",
        "Verified",
        "Awaiting verification",
      ] as const
    )[i];
    const problems = briefs
      .slice(offset, offset + (i % 2 ? 1 : 2))
      .map(([domain, title, brief, outcome]): Problem => {
        const n = ++offset;
        return {
          id: "PS-" + (100 + n),
          domain,
          title,
          brief,
          outcome,
          status: payment === "Verified" ? (n % 2 ? "Shortlisted" : "In review") : "Pending",
          note: "",
          attachment: n % 3 !== 0,
        };
      });
    return {
      id: "IND-" + (110 - i),
      company,
      sector,
      contact,
      email: "contact" + i + "@example.org",
      date: "2026-12-" + String(27 - Math.floor(i / 2)).padStart(2, "0"),
      utr: "DEMO27" + (56031 - i),
      payment,
      note: payment === "Flagged" ? "Transfer reference needs clarification." : "",
      confirmed: payment === "Verified",
      problems,
    };
  });
  return {
    registrations,
    activity: registrations.map((r, i) => ({
      id: r.id,
      company: r.company,
      time: r.date + (i % 2 ? "T09:25:00+05:30" : "T14:10:00+05:30"),
      action: "Registration received",
      detail: r.problems.length + (r.problems.length === 1 ? " statement" : " statements"),
    })),
  };
}

export type Decision =
  | { kind: "payment"; status: Payment; confirmed: boolean; note: string }
  | { kind: "problem"; problemId: string; status: Review; note: string };

export function review(state: Workspace, id: string, decision: Decision, time: string): Workspace {
  const current = state.registrations.find((r) => r.id === id);
  if (!current) throw new Error("Registration unavailable.");
  const note = decision.note.trim();
  if (["Rejected", "Flagged", "Clarification"].includes(decision.status) && !note)
    throw new Error("Add a reason for this decision.");
  let updated: Registration;
  let before: string;
  let subject: string;
  if (decision.kind === "payment") {
    if (decision.status === "Verified" && !decision.confirmed)
      throw new Error("Confirm the bank credit and UTR before verifying.");
    before = current.payment;
    subject = "Payment verification";
    updated = { ...current, payment: decision.status, confirmed: decision.status === "Verified", note };
  } else {
    const problem = current.problems.find((p) => p.id === decision.problemId);
    if (!problem) throw new Error("Statement unavailable.");
    before = problem.status;
    subject = problem.id;
    updated = {
      ...current,
      problems: current.problems.map((p) => (p === problem ? { ...p, status: decision.status, note } : p)),
    };
  }
  const entry = {
    time,
    id,
    company: current.company,
    action:
      subject +
      (before === decision.status ? " · notes updated" : " · " + before + " → " + decision.status),
    detail: note,
  };
  return {
    registrations: state.registrations.map((r) => (r === current ? updated : r)),
    activity: [entry, ...state.activity],
  };
}

export function csv(rows: string[][]) {
  return (
    "\ufeff" +
    rows
      .map((row) =>
        row
          .map((value) => {
            const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
            return '"' + safe.replace(/"/g, '""') + '"';
          })
          .join(","),
      )
      .join("\r\n")
  );
}
