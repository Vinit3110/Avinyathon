import { z } from "zod";
import { reply } from "./admin.js";

export const campusEmail = z.string().trim().toLowerCase().email().max(254).endsWith("@kbtcoe.org");
const text = z
  .string()
  .trim()
  .min(2)
  .max(160)
  .regex(/^[^\r\n]+$/);
const revision = z.number().int().min(0).max(2147483646);
const application = z
  .object({
    action: z.literal("apply"),
    revision,
    name: text,
    department: text,
    designation: text,
    phone: z
      .string()
      .trim()
      .regex(/^(?:\+?[0-9]{10,15})?$/),
  })
  .strict();
const decision = z
  .object({
    action: z.literal("review"),
    email: campusEmail,
    revision,
    state: z.enum(["Approved", "Changes requested", "Rejected"]),
    note: z.string().trim().max(500),
  })
  .strict();
const conflict = () =>
  reply(409, { error: "This request has changed or is already recorded. Refresh to see its status." });

export async function applicant(ctx, user) {
  const {
    request,
    env: { DB },
  } = ctx;
  const { email, sub, expires } = user;
  const record = await DB.prepare(
    "SELECT email,google_id,name,department,designation,phone,state,revision,note,updated FROM faculty_access_requests WHERE email=? OR google_id=?",
  )
    .bind(email, sub)
    .first();
  if (record && (record.google_id !== sub || record.email !== email || record.state === "Approved"))
    return reply(403, { error: "Contact the committee to check your account." });
  if (request.method === "GET") {
    const access = record
      ? {
          name: record.name,
          department: record.department,
          designation: record.designation,
          phone: record.phone,
          state: record.state,
          revision: record.revision,
          note: record.note,
          updated: record.updated,
        }
      : { state: "New", revision: 0 };
    return reply(200, { email, expires, access });
  }
  if (
    request.headers.get("Origin") !== new URL(request.url).origin ||
    request.headers.get("Content-Type")?.split(";")[0] !== "application/json"
  )
    return reply(403, { error: "Use the faculty portal." });
  const raw = await request.text();
  if (raw.length > 4000) return reply(413, { error: "Request too large." });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400, { error: "Invalid request." });
  }
  if (body?.action !== "apply") return reply(403, { error: "Approval is required before logging visits." });
  const parsed = application.safeParse(body);
  if (!parsed.success)
    return reply(400, { error: "Check your name, department, designation and optional phone number." });
  const m = parsed.data;
  if (record && (record.state !== "Changes requested" || record.revision !== m.revision)) return conflict();
  const result =
    m.revision === 0
      ? await DB.prepare(
          `INSERT INTO faculty_access_requests(email,google_id,name,department,designation,phone,state,actor)
        SELECT ?,?,?,?,?,?,'Pending',? WHERE NOT EXISTS(SELECT 1 FROM faculty WHERE email=? OR google_id=?)
        ON CONFLICT DO NOTHING`,
        )
          .bind(email, sub, m.name, m.department, m.designation, m.phone, email, email, sub)
          .run()
      : await DB.prepare(
          `UPDATE faculty_access_requests SET name=?,department=?,designation=?,phone=?,state='Pending',
        revision=revision+1,note='',actor=email,updated=CURRENT_TIMESTAMP
        WHERE email=? AND google_id=? AND revision=? AND state='Changes requested'
        AND (SELECT count(*) FROM faculty_access_history WHERE email=? AND state='Pending' AND updated>=datetime('now','-1 hour'))<5`,
        )
          .bind(m.name, m.department, m.designation, m.phone, email, sub, m.revision, email)
          .run();
  if (!result.meta.changes) return conflict();
  return reply(200, { saved: true });
}

export async function review(ctx, user, body) {
  const parsed = decision.safeParse(body);
  if (!parsed.success) return reply(400, { error: "Choose a valid request and decision." });
  const { state, email, note, revision } = parsed.data;
  if (state !== "Approved" && !note)
    return reply(400, { error: "Explain what needs changing or why access was rejected." });
  if (user.email === email) return reply(403, { error: "Another administrator must review your request." });
  const result = await ctx.env.DB.prepare(
    `UPDATE faculty_access_requests SET state=?,actor=?,note=?,revision=revision+1,updated=CURRENT_TIMESTAMP
    WHERE email=? AND state='Pending' AND revision=? AND google_id<>?
    AND NOT EXISTS(SELECT 1 FROM faculty f WHERE f.email=faculty_access_requests.email OR f.google_id=faculty_access_requests.google_id)`,
  )
    .bind(state, user.email, note, email, revision, user.sub)
    .run();
  if (!result.meta.changes) return conflict();
  return reply(200, { saved: true });
}

export async function requestList(DB) {
  const requests = (
    await DB.prepare(
      `SELECT email,name,department,designation,phone,state,revision,note,updated
    FROM faculty_access_requests ORDER BY state='Pending' DESC,updated DESC`,
    ).all()
  ).results;
  const events = (await DB.prepare("SELECT * FROM faculty_access_history ORDER BY id DESC").all()).results;
  return { requests, events };
}
