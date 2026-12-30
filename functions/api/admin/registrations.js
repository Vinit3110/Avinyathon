import { workflow } from "../../../server/workflow.js";
import { adminRequest } from "../../../server/admin.js";

export const onRequest = (context) =>
  context.env.ADMIN_WORKFLOW === "enabled" ? workflow(context) : adminRequest(context);
