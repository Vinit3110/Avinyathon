const types = { pdf: "application/pdf", jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const uuid = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
const idPattern = new RegExp("^" + uuid + "$", "i");
const keyPattern = new RegExp("^" + uuid + "/(proof|resource0|resource1)\\.(pdf|jpg|png|webp)$", "i");

export function documentIndex(raw) {
  let files;
  try {
    files = JSON.parse(raw);
  } catch {
    return {};
  }
  const result = {};
  for (const name of ["proof", "resource0", "resource1"]) {
    const key = files?.[name];
    const match = typeof key === "string" && keyPattern.exec(key);
    if (match && match[1] === name && types[match[2]]) result[name] = { key, type: types[match[2]] };
  }
  return result;
}

export async function readDocument(env, url) {
  const id = url.searchParams.get("id");
  const name = url.searchParams.get("slot");
  if (!idPattern.test(id) || !["proof", "resource0", "resource1"].includes(name)) return null;
  const row = await env.DB.prepare("SELECT files FROM registrations WHERE id = ?").bind(id).first();
  const file = documentIndex(row?.files)[name];
  if (!file) return null;
  const body = await env.FILES.get(file.key, "stream");
  if (!body) return null;
  return new Response(body, {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": "attachment",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
