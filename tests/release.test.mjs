import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as registrations } from "../functions/api/admin/registrations.js";
import { onRequest as document } from "../functions/api/admin/document.js";
import { onRequest as gate } from "../staging/gate.js";
import { verifyChallenge } from "../server/intake.js";

test("hosted private reads require workflow permissions even if the flag is missing", async () => {
  for (const handler of [registrations,document]) {
    for (const ADMIN_WORKFLOW of [undefined,"disabled"]) {
      assert.equal((await handler({env:{ADMIN_WORKFLOW}})).status,404);
    }
  }
});
test("partial challenge settings cannot silently disable verification", async () => {
  assert.equal(await verifyChallenge({TURNSTILE_SECRET_KEY:"example"}),false);
  assert.equal(await verifyChallenge({TURNSTILE_SITE_KEY:"example"}),false);
});
test("staging requires a signed session and keeps the underlying API status", async () => {
  const origin="https://example.org";
  const env={STAGE_PASSWORD:crypto.randomUUID()};
  const call=(path,options)=>gate({env,request:new Request(origin+path,options),
    next:()=>new Response("signed out",{status:403})});
  const login=await call("/unlock",{method:"POST",body:"password="+env.STAGE_PASSWORD,
    headers:{origin,"Content-Type":"application/x-www-form-urlencoded","Content-Length":"45"}});
  assert.equal(login.status,303);
  const cookie=login.headers.get("Set-Cookie").split(";")[0];
  assert.ok(!cookie.includes(env.STAGE_PASSWORD));
  for(const value of ["",cookie+"x","__Host-stage="+env.STAGE_PASSWORD]){
    assert.equal((await call("/api/visits",{headers:{cookie:value}})).status,401);
  }
  const result=await call("/api/visits",{headers:{cookie}});
  assert.equal(result.status,403);
  assert.equal(await result.text(),"signed out");
  assert.match(result.headers.get("Cache-Control"),/no-store/);
});
