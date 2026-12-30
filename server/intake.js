const windowSeconds = 600;
const maxAttempts = 15;

export async function admit(db, ip, now = Date.now()) {
  const seconds = Math.floor(now / 1000);
  const expires = seconds - seconds % windowSeconds + windowSeconds;
  const input = new TextEncoder().encode(expires + ":" + ip);
  const digest = await crypto.subtle.digest("SHA-256", input);
  const bucket = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
  const [,result] = await db.batch([
    db.prepare("DELETE FROM intake_limits WHERE expires <= ?").bind(seconds),
    db.prepare(`INSERT INTO intake_limits VALUES (?, ?, 1)
      ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1
      WHERE attempts < ? RETURNING attempts`).bind(bucket, expires, maxAttempts)
  ]);
  return result.results.length ? 0 : expires - seconds;
}

export async function verifyChallenge(env, token, hostname, send = fetch) {
  if (!env.TURNSTILE_SITE_KEY) return !env.TURNSTILE_SECRET_KEY;
  if (!env.TURNSTILE_SECRET_KEY || typeof token !== "string" || !token || token.length > 2048)
    return false;
  const result = await send("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({secret: env.TURNSTILE_SECRET_KEY, response: token}),
    signal: AbortSignal.timeout(8000)
  });
  if (!result.ok) return false;
  const data = await result.json();
  return data.success === true && data.hostname === hostname && data.action === "industry";
}
