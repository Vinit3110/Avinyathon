import { responses } from "../src/visits/responses.js";
import { z } from "zod";
import { roleFor } from "./workflow.js";
import { identity, reply } from "./admin.js";

const field = z.string().trim().max(160);
const required = field.min(1);
const email = z.string().trim().toLowerCase().email().max(254);
const member = z
  .object({
    name: required,
    email,
    department: field.default(""),
    designation: field.default(""),
    active: z.boolean(),
  })
  .strict();
const visit = z
  .object({
    id: z.string().uuid(),
    industry: required,
    location: required,
    address: z.string().trim().max(500),
    sector: field,
    person: required,
    designation: field,
    phone: z
      .string()
      .trim()
      .max(30)
      .refine((v) => !v || /^\+?\d{7,15}$/.test(v.replace(/[ ()-]/g, ""))),
    email: z.union([email, z.literal("")]),
    response: z.enum(["", ...responses]).default(""),
    followUp: z.union([z.string().date(), z.literal("")]).default(""),
    revision: z.number().int().nonnegative().optional(),
    remarks: z.string().trim().max(2000),
    date: z
      .string()
      .date()
      .refine((v) => v <= new Date(Date.now() + 19800000).toISOString().slice(0, 10)),
  })
  .strict()
  .refine((v) => !v.followUp || v.followUp >= v.date)
  .refine((v) => v.phone || v.email);
const denied = () => reply(403, { error: "This Google account has no active faculty access." });
const normalize = (s) => s.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");

export async function visitsRequest(ctx, admin, keys, sandbox = false) {
  const {
    request,
    env: { DB },
  } = ctx;
  if (!["GET", "POST"].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  const user = await identity(ctx, admin, keys);
  if (user instanceof Response) return user;
  try {
    if (admin && !roleFor(ctx.env, user.email, request, sandbox).admin)
      return reply(403, { error: "Administrator access required." });
    let name;
    if (!admin) {
      if (!user.email.endsWith("@gmail.com") && !user.hostedDomain) return denied();
      const row = await DB.prepare("SELECT name,google_id FROM faculty WHERE email=? AND active=1")
        .bind(user.email)
        .first();
      if (!row || (row.google_id && row.google_id !== user.sub)) return denied();
      if (!row.google_id) {
        const linked = await DB.prepare(
          "UPDATE OR IGNORE faculty SET google_id=? WHERE email=? AND active=1 AND google_id IS NULL",
        )
          .bind(user.sub, user.email)
          .run();
        if (!linked.meta.changes) return denied();
      }
      name = row.name;
    }
    if (request.method === "POST") {
      if (
        request.headers.get("Origin") !== new URL(request.url).origin ||
        !request.headers.get("Content-Type")?.startsWith("application/json")
      )
        return reply(403, { error: "Invalid request" });
      const raw = await request.text();
      if (raw.length > (admin ? 100000 : 12000)) return reply(413, { error: "Request too large" });
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return reply(400, { error: "Invalid request" });
      }
      if (admin && body?.action === "link") {
        const parsed = z
          .object({ action: z.literal("link"), id: z.string().uuid(), registration: z.string().max(100) })
          .strict()
          .safeParse(body);
        if (!parsed.success) return reply(400, { error: "Invalid link." });
        const { id, registration } = parsed.data;
        if (!registration) await DB.prepare("DELETE FROM visit_links WHERE visit=?").bind(id).run();
        else {
          const result = await DB.prepare(
            "INSERT INTO visit_links(visit,registration,linked_by) SELECT v.id,r.id,? FROM visits v JOIN registrations r ON r.id=? WHERE v.id=? ON CONFLICT(visit) DO UPDATE SET registration=excluded.registration,linked_by=excluded.linked_by,linked_at=CURRENT_TIMESTAMP",
          )
            .bind(user.email, registration, id)
            .run();
          if (!result.meta.changes) return reply(404, { error: "Visit or registration unavailable." });
        }
      } else if (admin && body?.action === "import") {
        const list = z
          .array(member.omit({ active: true }))
          .min(1)
          .max(100)
          .safeParse(body.members);
        if (!list.success || new Set(list.data.map((m) => m.email)).size !== list.data.length)
          return reply(400, {
            error: "Check names, duplicate addresses and email formats. Maximum 100 rows.",
          });
        await DB.batch(
          list.data.map((m) =>
            DB.prepare(
              "INSERT INTO faculty(email,name,department,designation) VALUES(?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,department=COALESCE(NULLIF(excluded.department,''),faculty.department),designation=COALESCE(NULLIF(excluded.designation,''),faculty.designation)",
            ).bind(m.email, m.name, m.department, m.designation),
          ),
        );
      } else if (admin) {
        const parsed = member.safeParse(body);
        if (!parsed.success) return reply(400, { error: "Enter a name and valid Google account email." });
        const m = parsed.data;
        await DB.prepare(
          "INSERT INTO faculty(email,name,active,department,designation) VALUES(?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,active=excluded.active,department=excluded.department,designation=excluded.designation",
        )
          .bind(m.email, m.name, Number(m.active), m.department, m.designation)
          .run();
      } else {
        const parsed = visit.safeParse(body);
        if (!parsed.success)
          return reply(400, {
            error:
              "Check the response, dates and contact details. Follow-up cannot precede the visit. Provide at least one contact method.",
          });
        const v = parsed.data;
        const site = JSON.stringify([normalize(v.industry), normalize(v.location)]);
        const siteInsert = DB.prepare(
          "INSERT INTO industry_sites(site,industry,location,address,sector) VALUES(?,?,?,?,?) ON CONFLICT(site) DO UPDATE SET address=COALESCE(NULLIF(industry_sites.address,''),excluded.address),sector=COALESCE(NULLIF(industry_sites.sector,''),excluded.sector)",
        ).bind(site, v.industry, v.location, v.address, v.sector);
        if (v.revision !== undefined) {
          const old = await DB.prepare("SELECT * FROM visits WHERE id=? AND faculty=?")
            .bind(v.id, user.email)
            .first();
          if (!old) return reply(404, { error: "Visit unavailable." });
          const conflict = () =>
            reply(409, { error: "This visit changed. Refresh your history and reopen it." });
          if (old.revision !== v.revision) return conflict();
          const result = await DB.batch([
            siteInsert,
            DB.prepare(
              "INSERT INTO visit_changes(visit,revision,editor,previous) SELECT id,revision,?,? FROM visits WHERE id=? AND faculty=? AND revision=?",
            ).bind(user.email, JSON.stringify(old), v.id, user.email, v.revision),
            DB.prepare(
              "UPDATE visits SET site=?, industry=?,location=?,address=?,sector=?,person=?,designation=?,phone=?,email=?,date=?,remarks=?,response=?,followUp=?,revision=revision+1 WHERE id=? AND faculty=? AND revision=?",
            ).bind(
              site,
              v.industry,
              v.location,
              v.address,
              v.sector,
              v.person,
              v.designation,
              v.phone,
              v.email,
              v.date,
              v.remarks,
              v.response,
              v.followUp,
              v.id,
              user.email,
              v.revision,
            ),
          ]);
          if (!result[2].meta.changes) return conflict();
        } else
          await DB.batch([
            siteInsert,
            DB.prepare(
              "INSERT INTO visits(id,faculty,site,industry,location,address,sector,person,designation,phone,email,date,remarks,response,followUp) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
            ).bind(
              v.id,
              user.email,
              site,
              v.industry,
              v.location,
              v.address,
              v.sector,
              v.person,
              v.designation,
              v.phone,
              v.email,
              v.date,
              v.remarks,
              v.response,
              v.followUp,
            ),
          ]);
      }
      return reply(200, { saved: true });
    }
    const query =
      "SELECT * FROM visits" +
      (admin ? "" : " WHERE faculty=?") +
      " ORDER BY date DESC,created_at DESC,id DESC";
    const rows = DB.prepare(query);
    const visits = (await (admin ? rows : rows.bind(user.email)).all()).results;
    const sites = (
      await DB.prepare(
        "SELECT * FROM industry_sites WHERE EXISTS(SELECT 1 FROM visits WHERE visits.site=industry_sites.site) ORDER BY industry,location",
      ).all()
    ).results;
    const faculty = admin
      ? (
          await DB.prepare(
            "SELECT email,name,active,department,designation FROM faculty ORDER BY name",
          ).all()
        ).results
      : [];
    const history = DB.prepare(
      "SELECT c.* FROM visit_changes c JOIN visits v ON c.visit=v.id" +
        (admin ? "" : " WHERE v.faculty=?") +
        " ORDER BY c.revision DESC",
    );
    const changes = (await (admin ? history : history.bind(user.email)).all()).results.map((c) => ({
      ...c,
      previous: JSON.parse(c.previous),
    }));
    const registrations = admin
      ? (await DB.prepare("SELECT id,company,created_at FROM registrations ORDER BY created_at DESC").all())
          .results
      : [];
    const links = admin
      ? (await DB.prepare("SELECT visit,registration FROM visit_links").all()).results
      : [];
    return reply(200, {
      changes,
      registrations,
      links,
      name,
      email: user.email,
      expires: user.expires,
      visits,
      sites,
      faculty,
    });
  } catch {
    return reply(503, { error: "Visit records unavailable. Please retry." });
  }
}
