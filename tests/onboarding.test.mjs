import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { runInNewContext } from "node:vm";
import { generateKeyPair, SignJWT } from "jose";
import { visitsRequest } from "../server/visits.js";
import { deliver, mailStatus } from "../server/mail.js";

const origin = "https://kbt-avinyathon-staging.pages.dev";
const client = "test.apps.googleusercontent.com",
  admin = "owner@gmail.com",
  campus = "kbtcoe.org";
const { publicKey, privateKey } = await generateKeyPair("RS256");
const read = (f) => readFileSync(f, "utf8");
function setup() {
  const db = new DatabaseSync(":memory:");
  for (const file of [
    "schema.sql",
    "visits.sql",
    "visits-v2.sql",
    "faculty-access.sql",
    "registration-mail.sql",
  ])
    db.exec(read(file));
  function prepare(query) {
    function bind(...args) {
      const stmt = db.prepare(query);
      return {
        first: () => stmt.get(...args),
        all: () => ({ results: stmt.all(...args) }),
        run: () => ({ meta: stmt.run(...args) }),
      };
    }
    return { ...bind(), bind };
  }
  const env = {
    DB: { prepare, batch: (qs) => qs.map((q) => q.run()) },
    GOOGLE_CLIENT_ID: client,
    ADMIN_EMAILS: admin,
    ADMIN_ROLES: JSON.stringify({ [admin]: "Administrator" }),
    ADMIN_WORKFLOW: "enabled",
  };
  async function ctx(email, body, opts = {}) {
    const credential = await new SignJWT({
      email,
      email_verified: true,
      sub: email,
      hd: campus,
      ...opts.claims,
    })
      .setIssuer("https://accounts.google.com")
      .setAudience(client)
      .setIssuedAt()
      .setExpirationTime("5m")
      .setProtectedHeader({ alg: "RS256" })
      .sign(privateKey);
    return {
      env,
      request: new Request(origin + (opts.path || "/api/visits"), {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + credential,
          Origin: opts.origin || origin,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }),
    };
  }
  const call = async (email, body, opts = {}) =>
    visitsRequest(await ctx(email, body, opts), email === admin, publicKey);
  return { db, env, ctx, call };
}
const form = {
  action: "apply",
  revision: 0,
  name: "Sample Lecturer",
  department: "IT",
  designation: "Professor",
  phone: "",
};
const a = "one@kbtcoe.org",
  b = "two@kbtcoe.org";
const decision = { action: "review", state: "Approved", revision: 1, email: a, note: "" };
test("faculty access requires the exact verified Workspace account and rejects client identity fields", async () => {
  const { call } = setup();
  for (const [email, hd] of [
    [a, undefined],
    [a, "other.org"],
    ["staff@gmail.com", campus],
    ["test@fake.kbtcoe.org", campus],
  ])
    assert.equal((await call(email, form, { claims: { hd } })).status, 403);
  assert.equal((await call(a, form, { origin: "https://example.org" })).status, 403);
  assert.equal((await call(a, { ...form, email: b })).status, 400);
  assert.equal((await call(a, { ...form, active: true })).status, 400);
  assert.equal((await call(admin, { email: "external@gmail.com", name: "Test", active: true })).status, 400);
  assert.equal((await call(a, form)).status, 200);
  assert.equal((await call(b, form, { claims: { sub: a } })).status, 403);
  assert.equal((await call(a, undefined, { claims: { sub: "replacement" } })).status, 403);
  assert.equal((await call(a, decision)).status, 403);
  assert.equal((await call(admin, decision, { claims: { sub: a } })).status, 409);
});
test("request changes, resubmission, one-time approval, permanent rejection and deactivation", async () => {
  const { call, env, db } = setup();
  const get = async (email) => (await call(email)).json();
  assert.equal((await get(a)).access.state, "New");
  assert.equal((await call(a, form)).status, 200);
  assert.equal((await call(a, form)).status, 409);
  assert.equal((await call(a, { industry: "test" })).status, 403);
  assert.equal((await get(a)).visits, undefined);
  assert.equal((await get(b)).access.name, undefined);
  env.ADMIN_ROLES = JSON.stringify({ [admin]: "Reviewer" });
  assert.equal((await call(admin, decision)).status, 403);
  env.ADMIN_ROLES = JSON.stringify({ [admin]: "Administrator" });
  assert.equal((await call(admin, { ...decision, state: "Changes requested" })).status, 400);
  assert.equal(
    (await call(admin, { ...decision, state: "Changes requested", note: "Fix title" })).status,
    200,
  );
  assert.equal((await get(a)).access.note, "Fix title");
  assert.equal((await call(a, { ...form, revision: 2, designation: "Lecturer" })).status, 200);
  assert.equal((await call(admin, decision)).status, 409);
  assert.equal((await call(admin, { ...decision, revision: 3 })).status, 200);
  assert.equal((await call(admin, { ...decision, revision: 3 })).status, 409);
  assert.equal((await get(a)).name, form.name);
  assert.ok(!JSON.stringify(await get(a)).includes("FAC-"));
  assert.equal((await call(b, form)).status, 200);
  assert.equal(
    (await call(admin, { ...decision, email: b, state: "Rejected", note: "Ineligible" })).status,
    200,
  );
  assert.equal((await call(b, form)).status, 409);
  assert.equal((await call(admin, { email: b, name: form.name, active: true })).status, 409);
  const profile = { email: "third@kbtcoe.org", name: form.name, active: true };
  assert.equal((await call(admin, profile)).status, 200);
  const directory = await get(admin);
  assert.equal(directory.events.length, 6);
  assert.equal(new Set(directory.faculty.map((m) => m.facultyId)).size, 2);
  assert.equal((await call(admin, { ...profile, email: a, active: false })).status, 200);
  assert.equal((await call(a, form)).status, 403);
  db.exec(read("faculty-access.sql"));
  assert.equal((await get(admin)).faculty.length, 2);
});

test("staging signed mail sends two separate messages only to the configured inbox, retries safely", async () => {
  const { db, env, ctx } = setup();
  const id = crypto.randomUUID();
  db.prepare("INSERT INTO registrations(id,company,email,utr,details,files) VALUES(?,?,?,?,?,?)").run(
    id,
    "Test",
    "other@example.org",
    "PRIVATE-UTR",
    JSON.stringify({ problems: [{}, {}] }),
    "{}",
  );
  const context = await ctx(admin, undefined, { path: "/api/admin/mail?id=" + id });
  const props = new Map([
    ["MAIL_SECRET", "a".repeat(64)],
    ["TEST_EMAIL", admin],
  ]);
  const sent = [];
  const script = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props.get(k),
        setProperty: (k, v) => props.set(k, v),
      }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, hasLock: () => true, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (s) => ({ setMimeType: () => s }) },
    Utilities: {
      base64Encode: (b) => b.toString("base64"),
      computeHmacSha256Signature: (p, k) => createHmac("sha256", k).update(p).digest(),
    },
    MailApp: { getRemainingDailyQuota: () => 10, sendEmail: (m) => sent.push(m) },
  };
  runInNewContext(read("scripts/gmail/Code.gs"), script);
  const post = (body) => script.doPost({ postData: { contents: body } });
  let first = true;
  const send = async (url, { body }) => {
    assert.ok(!body.includes("other@example.org"));
    const result = post(body);
    if (first) {
      first = false;
      throw Error("Response lost");
    }
    return new Response(result);
  };
  await deliver(context, id, send);
  assert.equal(sent.length, 0);
  env.MAIL_SECRET = props.get("MAIL_SECRET");
  env.GMAIL_SCRIPT_URL = "https://script.google.com/macros/s/test/exec";
  await deliver({ ...context, request: new Request("https://kbt-avinyathon-2027.pages.dev") }, id, send);
  assert.equal(sent.length, 0);
  for (let i = 0; i < 3; i++) await deliver(context, id, send);
  assert.equal(sent.length, 2);
  assert.ok(
    sent.every((m) => m.to === admin && m.body.includes("10,000") && !m.body.includes("PRIVATE-UTR")),
  );
  assert.match(sent[0].subject, /Registration received/);
  assert.match(sent[1].subject, /New industry registration/);
  assert.ok((await (await mailStatus(context, publicKey)).json()).messages.every((m) => m.state === "sent"));
  assert.equal((await mailStatus(await ctx(a), publicKey)).status, 403);
  assert.equal(JSON.parse(post('{"payload":"fake","signature":"invalid"}')).status, "invalid");
});
