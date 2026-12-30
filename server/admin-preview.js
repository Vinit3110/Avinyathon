import { adminConfig, adminRequest } from "./admin.js";

// This local worker deliberately has no submission handler or file binding.
export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (!["localhost:8787", "127.0.0.1:8787"].includes(url.host))
      return new Response(null, { status: 403 });
    if (request.method !== "GET") return new Response(null, { status: 405 });
    if (url.pathname === "/api/admin/config") return adminConfig({ request, env });
    if (url.pathname === "/api/admin/registrations") return adminRequest({ request, env });
    if (url.pathname.startsWith("/api/")) return new Response(null, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
