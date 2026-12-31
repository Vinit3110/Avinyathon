import { workflow } from "../../../server/workflow.js";
import { reply } from "../../../server/admin.js";

export const onRequest = (context) =>
  context.env.ADMIN_WORKFLOW === "enabled" ? workflow(context) : reply(404, { error: "Unavailable" });
