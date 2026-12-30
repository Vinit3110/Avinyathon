import { workflow } from "../../../server/workflow.js";
import { documentRequest } from "../../../server/admin.js";

export const onRequest = (context) =>
  context.env.ADMIN_WORKFLOW === "enabled" ? workflow(context) : documentRequest(context);
