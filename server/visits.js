import { z } from "zod";
import { identity, reply } from "./admin.js";

const field = z.string().trim().max(160);
const required = field.min(1);
const email = z.string().trim().toLowerCase().email().max(254);
const member = z.object({ name: required, email, active: z.boolean() }).strict();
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
    remarks: z.string().trim().max(2000),
    date: z
      .string()
      .date()
      .refine((v) => v <= new Date(Date.now() + 19800000).toISOString().slice(0, 10)),
  })
  .strict()
  .refine((v) => v.phone || v.email);
const denied = () => reply(403, { error: "This Google account has no active faculty access." });
const normalize = (s) => s.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");

export async function visitsRequest(ctx, admin, keys) {
  const {
    request,
    env: { DB },
  } = ctx;
  if (!["GET", "POST"].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  const user = await identity(ctx, admin, keys);
  if (user instanceof Response) return user;
  try {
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
      if (raw.length > 12000) return reply(413, { error: "Request too large" });
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return reply(400, { error: "Invalid request" });
      }
      if (admin) {
        const parsed = member.safeParse(body);
        if (!parsed.success) return reply(400, { error: "Enter a name and valid Google account email." });
        const m = parsed.data;
        await DB.prepare(
          "INSERT INTO faculty(email,name,active) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,active=excluded.active",
        )
          .bind(m.email, m.name, Number(m.active))
          .run();
      } else {
        const parsed = visit.safeParse(body);
        if (!parsed.success)
          return reply(400, {
            error: "Check the date, phone number and email. Provide at least one contact method.",
          });
        const v = parsed.data;
        const site = JSON.stringify([normalize(v.industry), normalize(v.location)]);
        await DB.batch([
          DB.prepare(
            "INSERT INTO industry_sites(site,industry,location,address,sector) VALUES(?,?,?,?,?) ON CONFLICT(site) DO UPDATE SET address=COALESCE(NULLIF(industry_sites.address,''),excluded.address),sector=COALESCE(NULLIF(industry_sites.sector,''),excluded.sector)",
          ).bind(site, v.industry, v.location, v.address, v.sector),
          DB.prepare(
            "INSERT INTO visits(id,faculty,site,industry,location,address,sector,person,designation,phone,email,date,remarks) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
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
    const sites = (await DB.prepare("SELECT * FROM industry_sites ORDER BY industry,location").all())
      .results;
    const faculty = admin
      ? (await DB.prepare("SELECT email,name,active FROM faculty ORDER BY name").all()).results
      : [];
    return reply(200, { name, email: user.email, expires: user.expires, visits, sites, faculty });
  } catch {
    return reply(503, { error: "Visit records unavailable. Please retry." });
  }
}
