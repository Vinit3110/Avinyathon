import { identity, reply } from "./admin.js";
import { roleFor } from "./workflow.js";

const host = "kbt-avinyathon-staging.pages.dev";
const allowed = ({ request, env }) =>
  new URL(request.url).origin === "https://" + host && env.ADMIN_WORKFLOW === "enabled";
const ready = (env) =>
  /^[a-f0-9]{64}$/.test(env.MAIL_SECRET || "") &&
  /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(env.GMAIL_SCRIPT_URL || "");

async function sendOne(env, id, kind, count, send) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(env.MAIL_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const payload = JSON.stringify({ id, kind, count, timestamp: Date.now() });
  const signature = btoa(
    String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)))),
  );
  const response = await send(env.GMAIL_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ payload, signature }),
    signal: AbortSignal.timeout(11500),
  });
  return response.ok && (await response.json()).status === "sent";
}

export async function deliver(ctx, id, send = fetch) {
  const { env } = ctx;
  if (!allowed(ctx) || !ready(env)) return;
  const db = env.DB;
  const row = await db
    .prepare("SELECT json_array_length(details,'$.problems') AS count FROM registrations WHERE id=?")
    .bind(id)
    .first();
  if (!row || ![1, 2].includes(row.count)) return;
  for (const kind of ["industry", "admin"]) {
    const claim = await db
      .prepare(
        `UPDATE registration_mail SET state='sending',attempts=attempts+1,updated=CURRENT_TIMESTAMP
      WHERE registration=? AND kind=? AND attempts<5 AND
      (state IN ('queued','failed') OR (state='sending' AND updated<datetime('now','-2 minutes')))`,
      )
      .bind(id, kind)
      .run();
    if (!claim.meta.changes) continue;
    let sent = false;
    try {
      sent = await sendOne(env, id, kind, row.count, send);
    } catch {
      /* Leave the accepted registration intact. */
    }
    await db
      .prepare(
        "UPDATE registration_mail SET state=?,updated=CURRENT_TIMESTAMP WHERE registration=? AND kind=? AND state='sending'",
      )
      .bind(sent ? "sent" : "failed", id, kind)
      .run();
  }
}

export function scheduleMail(ctx, id) {
  if (allowed(ctx) && ready(ctx.env) && ctx.waitUntil) ctx.waitUntil(deliver(ctx, id).catch(() => {}));
}

export async function mailStatus(ctx, keys) {
  if (!allowed(ctx)) return reply(404, { error: "Unavailable" });
  const user = await identity(ctx, true, keys);
  if (user instanceof Response) return user;
  try {
    const { request, env } = ctx;
    if (!roleFor(env, user.email, request, false).admin)
      return reply(403, { error: "Administrator access required." });
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!/^[a-f0-9-]{36}$/.test(id || "")) return reply(400, { error: "Invalid registration." });
    if (request.method === "POST") {
      if (
        request.headers.get("Origin") !== url.origin ||
        request.headers.get("Content-Type") !== "application/json"
      )
        return reply(403, { error: "Use the dashboard." });
      if (!ready(env)) return reply(503, { error: "Gmail setup incomplete." });
      await deliver(ctx, id);
    } else if (request.method !== "GET") return reply(405, { error: "Method unavailable." });
    const rows = await env.DB.prepare(
      "SELECT kind,state,attempts,updated FROM registration_mail WHERE registration=?",
    )
      .bind(id)
      .all();
    return reply(200, { configured: ready(env), messages: rows.results });
  } catch {
    return reply(503, { error: "Email status unavailable. Refresh before retrying." });
  }
}
