import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { generateKeyPair, SignJWT } from "jose";
import { onRequest as facultyEndpoint } from "../functions/api/visits.js";
import { onRequest as committeeEndpoint } from "../functions/api/admin/visits.js";
import { workflow } from "../server/workflow.js";
import { onRequest as pagesReview } from "../functions/api/admin/reviews.js";

const { privateKey, publicKey } = await generateKeyPair("RS256");
const email = "test@gmail.com";
const client = "sandbox.apps.googleusercontent.com";
const origin = "http://localhost:8787";
const sign = (address) =>
  new SignJWT({
    email: address,
    email_verified: true,
    sub: "sample",
    iss: "https://accounts.google.com",
    aud: client,
  })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
const token = await sign(email);
const id = crypto.randomUUID();
const payment = {
  id,
  subject: "Payment",
  revision: 0,
  status: "Verified",
  confirmed: true,
  note: "Matched",
};
const problem = { ...payment, subject: "PS 1", status: "Shortlisted", confirmed: false, note: "Feasible" };

function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  for (const file of ["schema.sql", "reviews.sql", "reviews.sql"])
    db.exec(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
  const files = {
    proof: crypto.randomUUID() + "/proof.png",
    resource1: crypto.randomUUID() + "/resource1.pdf",
  };
  db.prepare("INSERT INTO registrations(id,company,email,utr,details,files) VALUES(?,?,?,?,?,?)").run(
    id,
    "Sample",
    "contact@example.org",
    "TEST-001",
    JSON.stringify({
      contactName: "Private contact",
      amountDueINR: 10000,
      problems: [
        { problemTitle: "First", problemDescription: "Restricted statement" },
        { problemTitle: "Second" },
      ],
    }),
    JSON.stringify(files),
  );
  const env = {
    ADMIN_EMAILS: email,
    GOOGLE_CLIENT_ID: client,
    FILES: { get: () => new Blob(["File"]).stream() },
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql);
        return {
          bind(...args) {
            if (sql.includes("?1")) args = [{ "?1": args[0], "?2": args[1] }];
            return { first: () => stmt.get(...args), all: () => ({ results: stmt.all(...args) }) };
          },
        };
      },
      batch(stmts) {
        db.exec("BEGIN");
        try {
          const result = stmts.map((stmt) => stmt.all());
          db.exec("COMMIT");
          return result;
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    },
  };
  function call(body, options = {}) {
    const {
      role = "Administrator",
      route = body ? "reviews" : "registrations",
      credential = token,
      site = origin,
      preview = true,
    } = options;
    const request = new Request(origin + "/api/admin/" + route, {
      method: body ? "POST" : "GET",
      headers: {
        authorization: "Bearer " + credential,
        "Content-Type": "application/json",
        origin: site,
        "X-Preview-Role": role,
      },
      body: JSON.stringify(body),
    });
    return workflow({ env, request }, preview, publicKey);
  }
  return { env, db, call, read: async (role) => await (await call(undefined, { role })).json() };
}

test("approval requires a matched transfer, exception notes and the correct role", async (t) => {
  const { call, db } = setup(t);
  for (const body of [
    { ...payment, confirmed: false },
    { ...payment, status: "Flagged", note: " " },
    { ...payment, actor: "fake" },
    { ...problem, status: "Clarification", note: "" },
    { ...problem, status: "Verified" },
    { ...payment, note: "x".repeat(501) },
  ])
    assert.equal((await call(body)).status, 400);
  assert.equal((await call(payment, { site: "https://elsewhere.example" })).status, 403);
  assert.equal((await call(payment, { credential: await sign("denied@gmail.com") })).status, 403);
  assert.equal((await call(payment, { credential: "invalid" })).status, 401);
  assert.equal((await call(payment, { role: "Reviewer" })).status, 403);
  assert.equal((await call(problem, { role: "Finance" })).status, 403);
  assert.equal((await call(problem, { role: "Viewer" })).status, 403);
  assert.equal(db.prepare("SELECT count(*) n FROM registration_reviews").get().n, 0);
  assert.equal((await pagesReview({ env: {} })).status, 404);
});

test("decisions persist independently with actor, ordering and conflict protection", async (t) => {
  const { call, db, read } = setup(t);
  const events = await Promise.all([call(payment, { role: "Finance" }), call(payment)]);
  assert.deepEqual(events.map((r) => r.status).sort(), [201, 409]);
  assert.equal(db.prepare("SELECT status FROM registrations").get().status, "verified");
  assert.equal((await call(problem, { role: "Reviewer" })).status, 201);
  assert.equal(
    (await call({ ...problem, subject: "PS 2", status: "Clarification", note: "Specify constraints." }))
      .status,
    201,
  );
  assert.equal((await call({ ...problem, note: "Lost write" })).status, 409);
  assert.equal((await call({ ...problem, revision: 1, note: "Ready for trial" })).status, 201);
  const {
    registrations: [r],
    activity,
  } = await read();
  assert.equal(activity.length, 4);
  assert.equal(activity[0].actor, email);
  assert.match(activity[3].action, /Notes updated/);
  assert.equal(r.payment, "Verified");
  assert.deepEqual(
    r.problems.map((p) => p.status),
    ["Shortlisted", "Clarification"],
  );
  assert.equal(r.problems[0].revision, 2);
  assert.equal(r.problems[0].note, "Ready for trial");
  assert.equal((await read("Reviewer")).activity.length, 3);
  assert.equal((await read("Finance")).activity.length, 1);
  const viewer = await read("Viewer");
  assert.equal(viewer.activity.length, 0);
  assert.equal(viewer.registrations[0].problems[0].status, "Shortlisted");
});

test("server restricts fields, notes and attachments even when the client claims admin", async (t) => {
  const { env, call, read } = setup(t);
  const file = (role, slot) => call(undefined, { role, route: "document?id=" + id + "&slot=" + slot });
  assert.equal((await file("Reviewer", "proof")).status, 403);
  assert.equal((await file("Reviewer", "resource1")).status, 200);
  assert.equal((await file("Finance", "resource1")).status, 403);
  assert.equal((await file("Finance", "proof")).status, 200);
  assert.equal((await file("Viewer", "proof")).status, 403);
  assert.doesNotMatch(JSON.stringify(await read("Reviewer")), /TEST-001|Private contact/);
  assert.doesNotMatch(JSON.stringify(await read("Finance")), /Restricted statement/);
  assert.equal((await call(payment, { preview: false })).status, 403);
  env.ADMIN_ROLES = JSON.stringify({ [email]: "Viewer" });
  assert.equal((await call(payment)).status, 403);
  assert.equal((await call(problem, { preview: false })).status, 403);
  assert.doesNotMatch(JSON.stringify(await read()), /TEST-001|Private contact|Restricted statement/);
});

test("a failed payment update rolls back the event", async (t) => {
  const { db, call, read } = setup(t);
  db.exec(
    "CREATE TRIGGER fail_update BEFORE UPDATE ON registrations BEGIN SELECT RAISE(ABORT,'blocked'); END;",
  );
  assert.equal((await call(payment)).status, 503);
  assert.equal((await read()).activity.length, 0);
});

test("a missing private proof prevents verification", async (t) => {
  const { env, call, read } = setup(t);
  env.FILES.get = () => null;
  assert.equal((await call(payment)).status, 409);
  assert.equal((await read()).activity.length, 0);
});

test("the combined sandbox exposes committee tools only to administrators", async (t) => {
  const { read, call, env } = setup(t);
  assert.equal((await read()).facultyPortal, true);
  for (const role of ["Reviewer", "Finance", "Viewer"])
    assert.equal((await read(role)).facultyPortal, false);
  env.ADMIN_ROLES = JSON.stringify({ [email]: "Administrator" });
  const hosted = async () => (await (await call(undefined, { preview: false })).json()).facultyPortal;
  assert.equal(await hosted(), false);
  env.FACULTY_PORTAL = "enabled";
  assert.equal(await hosted(), true);
  for (const endpoint of [facultyEndpoint, committeeEndpoint]) {
    for (const flags of [{}, { ADMIN_WORKFLOW: "enabled" }, { FACULTY_PORTAL: "enabled" }]) {
      assert.equal((await endpoint({ env: flags })).status, 404);
    }
    const result = await endpoint({
      request: new Request("https://example.org/api/visits"),
      env: { ...env, ADMIN_WORKFLOW: "enabled" },
    });
    assert.equal(result.status, 401);
  }
});
