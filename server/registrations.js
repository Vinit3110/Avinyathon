import { documentIndex } from "./documents.js";
const text = (value) => (typeof value === "string" ? value : "");

function registration(row) {
  const files = documentIndex(row.files);
  let data;
  try {
    data = JSON.parse(row.details);
  } catch {
    data = null;
  }
  const items = Array.isArray(data?.problems) ? data.problems : [];
  const problems = items.map((item, index) => ({
    id: "PS " + (index + 1),
    attachment: !!files["resource" + index],
    domain: text(item?.domain),
    title: text(item?.problemTitle) || "Untitled statement",
    brief: text(item?.problemDescription),
    outcome: text(item?.expectedOutcome),
    audience: text(item?.targetedAudience),
    resources: text(item?.resources),
  }));
  const payment =
    new Map([
      ["pending", "Awaiting verification"],
      ["verified", "Verified"],
      ["flagged", "Flagged"],
      ["rejected", "Rejected"],
    ]).get(row.status.toLowerCase()) ?? "Unknown";
  return {
    proof: !!files.proof,
    id: row.id,
    company: row.company,
    email: row.email,
    utr: row.utr,
    payment,
    date: row.created_at.replace(" ", "T") + "Z",
    contact: text(data?.contactName),
    phone: text(data?.phone),
    website: text(data?.companyWebsite),
    amount: Number.isSafeInteger(data?.amountDueINR) ? data.amountDueINR : null,
    problems,
  };
}

// Use a stable cursor so new arrivals do not shift later pages.
export async function readRegistrations(db, url) {
  const before = url.searchParams.get("before");
  const id = url.searchParams.get("id");
  const query = db.prepare(`SELECT id, created_at, company, email, utr, status, details, files
    FROM registrations
    WHERE (?1 IS NULL OR (created_at, id) < (?1, ?2))
    ORDER BY created_at DESC, id DESC LIMIT 51`);
  const { results } = await query.bind(before, id).all();
  const last = results[49];
  return {
    registrations: results.slice(0, 50).map(registration),
    next:
      results.length > 50 ? new URLSearchParams({ before: last.created_at, id: last.id }).toString() : null,
  };
}
