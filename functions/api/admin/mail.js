import { mailStatus } from "../../../server/mail.js";
export const onRequest = context => mailStatus(context);
