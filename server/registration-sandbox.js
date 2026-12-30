import { workflow } from "./workflow.js";
import { visitsRequest } from "./visits.js";
import admin from "./admin-preview.js";
import { onRequestGet, submitRegistration } from "../functions/api/submit.js";

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (!["localhost:8787", "127.0.0.1:8787"].includes(url.host))
      return new Response(null, { status: 403 });
    if (["/api/admin/registrations", "/api/admin/document", "/api/admin/reviews"].includes(url.pathname))
      return workflow({ request, env }, true);
    if (url.pathname === "/api/admin/visits" || url.pathname === "/api/visits")
      return visitsRequest({ request, env }, url.pathname === "/api/admin/visits", undefined, true);
    if (url.pathname !== "/api/submit") return admin.fetch(request, env);
    // No remote verification keys or external services for fictional submissions.
    const context = { request, env: { DB: env.DB, FILES: env.FILES } };
    if (request.method === "GET") return onRequestGet(context);
    if (request.method !== "POST") return new Response(null, { status: 405 });
    return submitRegistration(context, Date.parse("2027-01-05T12:00:00+05:30"));
  },
};
