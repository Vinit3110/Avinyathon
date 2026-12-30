import { createRemoteJWKSet, jwtVerify, errors } from "jose";
import { readDocument } from "./documents.js";
import { readRegistrations } from "./registrations.js";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export function reply(status, body) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      ...(status === 405 ? { Allow: "GET" } : {}),
    },
  });
}

function settings(env) {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const allowed = (env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[a-z0-9.]+@gmail\.com$/.test(s));
  if (!clientId?.endsWith(".apps.googleusercontent.com") || !allowed.length || !env.DB) return null;
  return { clientId, allowed };
}

export function adminConfig({ request, env }) {
  if (request.method !== "GET") return reply(405, { error: "Read only" });
  const config = settings(env);
  return config
    ? reply(200, { clientId: config.clientId })
    : reply(503, { error: "Admin sign-in is not configured" });
}

export const adminRequest = (context, keys) => authorized(context, keys, false);
export const documentRequest = (context, keys) => authorized(context, keys, true);

async function authorized({ request, env }, keys = googleKeys, document) {
  if (request.method !== "GET") return reply(405, { error: "Read only" });
  const user = await identity({ request, env }, true, keys);
  if (user instanceof Response) return user;
  try {
    if (document)
      return (
        (await readDocument(env, new URL(request.url))) ?? reply(404, { error: "Document unavailable" })
      );
    return reply(200, {
      facultyPortal:env.facultyPilot===true,
      email: user.email,
      expires: user.expires,
      ...(await readRegistrations(env.DB, new URL(request.url))),
    });
  } catch {
    return reply(503, { error: "Registrations unavailable" });
  }
}

export async function identity({ request, env }, admin, keys = googleKeys) {
  const config = settings(env);
  if (!config) return reply(503, { error: "Admin sign-in is not configured" });
  const token = /^Bearer (\S+)$/i.exec(request.headers.get("Authorization") || "")?.[1];
  if (!token) return reply(401, { error: "Sign in required" });
  let user;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: config.clientId,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "email"],
      maxTokenAge: "1h",
    });
    if (
      !payload.sub ||
      payload.email_verified !== true ||
      typeof payload.email !== "string" ||
      (payload.azp && payload.azp !== config.clientId)
    )
      return reply(401, { error: "Invalid session" });
    const email = payload.email.trim().toLowerCase();
    if (admin && !config.allowed.includes(email)) return reply(403, { error: "Access denied" });
    user = {
      email,
      sub: payload.sub,
      hostedDomain: payload.hd,
      expires: Math.min(payload.exp, payload.iat + 3600) * 1000,
    };
  } catch (error) {
    if (error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout))
      return reply(401, { error: "Invalid session" });
    return reply(503, { error: "Identity service unavailable" });
  }
  return user;
}
