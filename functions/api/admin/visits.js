import { visitsRequest } from "../../../server/visits.js";
import { reply } from "../../../server/admin.js";

export function onRequest(context) {
  return context.env.FACULTY_PORTAL === "enabled" && context.env.ADMIN_WORKFLOW === "enabled"
    ? visitsRequest(context, true)
    : reply(404, { error: "Unavailable" });
}
