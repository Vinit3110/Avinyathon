import { problemStatementSchema } from "../../src/lib/submission";
import { z } from "zod";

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

export async function onRequestPost({request, env}) {
  if (Date.now() >= Date.parse("2027-02-16T00:00:00+05:30"))
    return fail("Industry submissions are closed.",403);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return fail("Please use the official registration form.",403);
  if (Number(request.headers.get("content-length")) > 32 * mb)
    return fail("Please reduce your combined attachments to under 31 MB.",413);
  const body = await request.formData().catch(() => null);
  const id = body?.get("id");
  if (!z.string().uuid().safeParse(id).success || body.get("website") !== "")
    return fail("Please check the submission form.");
  let payload;
  try { payload = JSON.parse(body.get("details")); }
  catch { return fail("Invalid registration details."); }
  const parsed = problemStatementSchema.safeParse(payload);
  if (!parsed.success) return fail("Please review the company and problem details.");
  const data = parsed.data;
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
      if (result.meta.changes === 1) return accepted(id);
    } catch {
      // An interrupted database response may still have committed the row.
      const row = await env.DB.prepare("SELECT files FROM registrations WHERE id=?").bind(id).first();
      if (row?.files === JSON.stringify(files)) return accepted(id);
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
