import { adminRequest } from "../../../server/admin.js";

export const onRequest = context => adminRequest(context);
