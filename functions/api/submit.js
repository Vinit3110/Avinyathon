import { feeINR, intakeOpen, problemStatementSchema } from "../../src/lib/submission";
import { z } from "zod";
import { scheduleMail } from "../../server/mail.js";
import { admit, verifyChallenge } from "../../server/intake";

export function onRequestGet({env}) {
  return Response.json({siteKey: env.TURNSTILE_SITE_KEY || ""}, {
    headers: {"Cache-Control": "no-store"}
  });
}

const fail = (error, status = 400) => Response.json({error}, {status});
const accepted = id => Response.json({id}, {status:201});
const mb = 1024 * 1024;
const formats = {
  "application/pdf": ["pdf", "%PDF-"],
  "image/jpeg": ["jpg", "\xff\xd8\xff"],
  "image/png": ["png", "\x89PNG\r\n\x1a\n"],
  "image/webp": ["webp", "RIFF"]
};

async function extension(file, max) {
  if (!(file instanceof File) || !file.size || file.size > max * mb ||
      !Object.hasOwn(formats, file.type)) return null;
  const [ext, signature] = formats[file.type];
  const head = String.fromCharCode(...new Uint8Array(await file.slice(0,12).arrayBuffer()));
  if (!head.startsWith(signature) || (ext === "webp" && head.slice(8) !== "WEBP")) return null;
  return ext;
}

export const onRequestPost = context => submitRegistration(context, Date.now());

export async function submitRegistration(context, now) {
  const {request, env} = context;
  if (!intakeOpen(now))
    return fail("Industry submissions are closed.",403);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return fail("Please use the official registration form.",403);
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data;"))
    return fail("Use the registration form.",415);
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length <= 0 || length > 26 * mb)
    return fail("Check your files and retry. The total upload limit is 25 MB.",413);
  const ip = request.headers.get("CF-Connecting-IP");
  const hostname = new URL(request.url).hostname;
  try {
    if (!ip && !["localhost", "127.0.0.1"].includes(hostname)) throw new Error("Missing client address");
    const retryAfter = await admit(env.DB, ip || "local");
    if (retryAfter) return Response.json({error:"Too many attempts. Please wait " + Math.ceil(retryAfter/60) + " minutes and retry without paying again."},
      {status:429, headers:{"Retry-After":String(retryAfter)}});
    if (!await verifyChallenge(env, request.headers.get("X-Registration-Token"), hostname))
      return fail("Verification expired or failed. Complete the check again without paying again.",403);
  } catch {
    return fail("Verification unavailable. Retry later without paying again.",503);
  }
  const body = await request.formData().catch(() => null);
  const id = body?.get("id");
  if (!z.string().uuid().safeParse(id).success || body.get("website") !== "")
    return fail("Please check the submission form.");
  let payload;
  try { payload = JSON.parse(body.get("details")); }
  catch { return fail("Invalid registration details."); }
  const parsed = problemStatementSchema.safeParse(payload);
  if (!parsed.success) return fail("Please review the company and problem details.");
  const amountDueINR = feeINR(parsed.data.problems.length);
  if (body.get("amountDueINR") !== String(amountDueINR))
    return fail("The fee schedule changed. Refresh and check the total. If you already paid, contact the organizers before paying again.",409);
  const data = {...parsed.data, amountDueINR};
  const allowed = new Set(["id","details","website","proof","amountDueINR",
    ...data.problems.map((_,i) => "resource" + i)]);
  for (const key of body.keys()) {
    if (!allowed.delete(key)) return fail("Unexpected or duplicate field.");
  }
  const pending = [["proof",body.get("proof"),5]];
  data.problems.forEach((_, i) => {
    const name = "resource" + i;
    if (body.has(name)) pending.push([name,body.get(name),10]);
  });
  const files = {};
  const prefix = crypto.randomUUID();
  for (const [name,file,max] of pending) {
    const ext = await extension(file,max);
    if (!ext) return fail("Please provide a valid JPG, PNG, WebP or PDF. Proof limit 5 MB. Resource limit 10 MB.");
    files[name] = prefix + "/" + name + "." + ext;
  }
  const retry = () => env.DB.prepare("SELECT id FROM registrations WHERE id=? AND utr=?")
    .bind(id,data.transactionId).first();
  try {
    if (await retry()) return accepted(id);
    const saved = [];
    try {
      for (const [name,file] of pending) {
        await env.FILES.put(files[name],await file.arrayBuffer());
        saved.push(files[name]);
      }
      const result = await env.DB.prepare(
        "INSERT INTO registrations (id,company,email,utr,details,files) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING"
      ).bind(id,data.companyName,data.email,data.transactionId,JSON.stringify(data),JSON.stringify(files)).run();
      if (result.meta.changes === 1) { scheduleMail(context,id); return accepted(id); }
    } catch {
      // An interrupted database response may still have committed the row.
      const row = await env.DB.prepare("SELECT files FROM registrations WHERE id=?").bind(id).first();
      if (row?.files === JSON.stringify(files)) { scheduleMail(context,id); return accepted(id); }
      await Promise.allSettled(saved.map(key => env.FILES.delete(key)));
      return fail("Unable to confirm storage. Retry here or contact the organizers. Do not pay again.",503);
    }
    await Promise.allSettled(saved.map(key => env.FILES.delete(key)));
    if (await retry()) return accepted(id);
    return fail("This registration or UTR is already recorded. Please contact the organizers. Do not pay again.",409);
  } catch {
    return fail("Submission unconfirmed. Retry in this tab. Do not pay again.",503);
  }
}
