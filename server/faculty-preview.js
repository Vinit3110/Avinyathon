import { adminConfig, adminRequest } from "./admin.js";
import { visitsRequest } from "./visits.js";

export default {
  fetch(request, env) {
    const { host, pathname } = new URL(request.url);
    if (!["localhost:8787", "127.0.0.1:8787"].includes(host)) return new Response(null, { status: 403 });
    const ctx = { request, env };
    if (pathname === "/api/admin/config") return adminConfig(ctx);
    if (pathname === "/api/admin/registrations")
      return adminRequest({ request, env: { ...env, facultyPilot: true } });
    if (pathname === "/api/visits") return visitsRequest(ctx, false);
    if (pathname === "/api/admin/visits") return visitsRequest(ctx, true, undefined, true);
    if (pathname.startsWith("/api/")) return new Response(null, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
