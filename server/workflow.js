import { z } from "zod";
import { identity, reply } from "./admin.js";
import { readRegistrations } from "./registrations.js";
import { documentIndex, readDocument } from "./documents.js";

const roles = ["Administrator", "Finance", "Reviewer", "Viewer"];
const paymentStates = ["Awaiting verification", "Verified", "Flagged", "Rejected"];
const paymentCodes = ["pending", "verified", "flagged", "rejected"];
const screening = ["Pending", "In review", "Shortlisted", "Clarification", "Rejected"];
const input = z
  .object({
    id: z.string().uuid(),
    subject: z.enum(["Payment", "PS 1", "PS 2"]),
    revision: z.number().int().nonnegative().max(2147483646),
    status: z.string().max(40),
    note: z.string().trim().max(500),
    confirmed: z.boolean(),
  })
  .strict();

export function roleFor(env, email, request, sandbox) {
  // An explicit map restricts any unassigned approved account to viewing.
  const assigned = env.ADMIN_ROLES
    ? (JSON.parse(env.ADMIN_ROLES)[email] ?? "Viewer")
    : sandbox
      ? "Administrator"
      : "Viewer";
  const preview = sandbox && assigned === "Administrator";
  const role = (preview && request.headers.get("X-Preview-Role")) || assigned;
  if (!roles.includes(role)) throw Error("Unknown role");
  const admin = role === "Administrator";
  return {
    role,
    preview,
    finance: admin || role === "Finance",
    screen: admin || role === "Reviewer",
    admin,
  };
}

function allowed(access, subject) {
  return subject === "Payment" ? access.finance : access.screen;
}

function event(row) {
  const {
    registration: id,
    subject,
    revision,
    previous,
    decision: status,
    note: detail,
    actor,
    role,
    changed: time,
    seq,
  } = row;
  const action =
    (subject === "Payment" ? "Payment verification" : subject) +
    " · " +
    (previous === status ? "Notes updated" : previous + " → " + status);
  return { id, subject, revision, status, detail, actor, role, time, seq, action };
}

async function list(db, url, access) {
  const page = await readRegistrations(db, url);
  const byId = new Map(page.registrations.map((r) => [r.id, r]));
  for (const r of page.registrations) {
    r.revision = 0;
    r.note = "";
    if (!access.finance) {
      r.utr = "";
      r.proof = false;
      r.amount = null;
    }
    if (!access.admin) {
      r.phone = "";
      r.contact = "";
      r.email = "";
      r.website = "";
    }
    for (const p of r.problems) {
      p.revision = 0;
      p.status = "Pending";
      p.note = "";
      if (!access.screen) {
        p.attachment = false;
        p.resources = "";
        p.brief = "";
        p.outcome = "";
        p.audience = "";
      }
    }
  }
  const activity = [];
  if (byId.size) {
    const { results } = await db
      .prepare(
        `SELECT seq,registration,subject,revision,previous,decision,note,actor,role,changed
      FROM registration_reviews WHERE registration IN (${Array(byId.size).fill("?").join(",")}) ORDER BY seq`,
      )
      .bind(...byId.keys())
      .all();
    for (const row of results) {
      const r = byId.get(row.registration);
      const payment = row.subject === "Payment";
      const item = payment ? r : r.problems.find((p) => p.id === row.subject);
      if (!item) continue;
      if (payment) r.payment = row.decision;
      else item.status = row.decision;
      if (!allowed(access, row.subject)) continue;
      item.revision = row.revision;
      item.note = row.note;
      activity.push({ ...event(row), company: r.company });
    }
  }
  return { ...page, activity, access };
}

async function save({ request, env }, user, access) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return reply(403, { error: "Invalid origin." });
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply(415, { error: "Expected JSON." });
  if (Number(request.headers.get("content-length")) > 8192)
    return reply(413, { error: "Review too large." });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return reply(400, { error: "Check your review and keep notes within 500 characters." });
  const { id, subject, revision, status, note, confirmed } = parsed.data;
  if (!allowed(access, subject)) return reply(403, { error: "Your role cannot save this review." });
  const payment = subject === "Payment";
  if (!(payment ? paymentStates : screening).includes(status))
    return reply(400, { error: "Invalid decision." });
  if (["Flagged", "Rejected", "Clarification"].includes(status) && !note)
    return reply(400, { error: "Add a reason for this decision." });
  const db = env.DB;
  const record = await db
    .prepare("SELECT status,details,files FROM registrations WHERE id=?")
    .bind(id)
    .first();
  if (!record) return reply(404, { error: "Registration unavailable." });
  const data = JSON.parse(record.details);
  if (!payment && !data?.problems?.[Number(subject.slice(-1)) - 1])
    return reply(404, { error: "Statement unavailable." });
  if (status === "Verified") {
    const count = data?.problems?.length;
    const proof = documentIndex(record.files).proof;
    if (!confirmed || ![1, 2].includes(count) || data.amountDueINR !== count * 5000 || !proof)
      return reply(400, { error: "Check the proof and confirm the UTR and full bank credit." });
    const stream = await env.FILES.get(proof.key, "stream");
    if (!stream)
      return reply(409, { error: "Payment proof unavailable. Check the uploaded file before verifying." });
    await stream.cancel();
  }
  const last = await db
    .prepare(
      "SELECT revision,decision,note FROM registration_reviews WHERE registration=? AND subject=? ORDER BY revision DESC LIMIT 1",
    )
    .bind(id, subject)
    .first();
  const conflict = () =>
    reply(409, {
      error:
        "Another review was saved. Copy your notes, close this panel and refresh before reviewing again.",
    });
  if ((last?.revision ?? 0) !== revision) return conflict();
  const previous =
    last?.decision ??
    (payment ? paymentStates[paymentCodes.indexOf(record.status.toLowerCase())] : "Pending");
  if (!previous)
    return reply(409, { error: "Unknown payment state. Check this registration before editing." });
  if (previous === status && (last?.note ?? "") === note)
    return reply(400, { error: "Change the decision or notes before saving." });
  const uid = crypto.randomUUID(),
    time = new Date().toISOString();
  // Recheck the revision inside the transaction. Only the winning event can update the payment.
  const statements = [
    db
      .prepare(
        `INSERT INTO registration_reviews
    (event_id,registration,subject,revision,previous,decision,note,actor,role,changed)
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT COALESCE(MAX(revision),0) FROM registration_reviews
    WHERE registration=? AND subject=?)=? RETURNING *`,
      )
      .bind(
        uid,
        id,
        subject,
        revision + 1,
        previous,
        status,
        note,
        user.email,
        access.role,
        time,
        id,
        subject,
        revision,
      ),
  ];
  if (payment)
    statements.push(
      db
        .prepare(
          "UPDATE registrations SET status=? WHERE id=? AND EXISTS (SELECT 1 FROM registration_reviews WHERE event_id=?)",
        )
        .bind(paymentCodes[paymentStates.indexOf(status)], id, uid),
    );
  const [insert] = await db.batch(statements);
  return insert.results.length ? reply(201, event(insert.results[0])) : conflict();
}

export async function workflow(context, sandbox = false, keys) {
  const { request, env } = context;
  const url = new URL(request.url);
  const route = url.pathname.split("/").pop();
  if (!["registrations", "document", "reviews"].includes(route))
    return reply(404, { error: "Unavailable" });
  const method = route === "reviews" ? "POST" : "GET";
  if (request.method !== method)
    return Response.json(
      { error: "Method unavailable" },
      { status: 405, headers: { Allow: method, "Cache-Control": "no-store" } },
    );
  const user = await identity(context, true, keys);
  if (user instanceof Response) return user;
  try {
    const access = roleFor(env, user.email, request, sandbox);
    if (route === "reviews") return await save(context, user, access);
    if (route === "document") {
      if (!allowed(access, url.searchParams.get("slot") === "proof" ? "Payment" : "Problem"))
        return reply(403, { error: "Document access denied." });
      return (await readDocument(env, url)) ?? reply(404, { error: "Document unavailable." });
    }
    return reply(200, {
      email: user.email,
      expires: user.expires,
      facultyPortal: access.admin && (sandbox || env.FACULTY_PORTAL === "enabled"),
      ...(await list(env.DB, url, access)),
    });
  } catch {
    return reply(503, { error: "Review service unavailable. Refresh before retrying." });
  }
}
