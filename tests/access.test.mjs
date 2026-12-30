import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { generateKeyPair, SignJWT } from "jose";
import { adminConfig, adminRequest } from "../server/admin.js";

const { privateKey, publicKey } = await generateKeyPair("RS256");
const clientId = "test.apps.googleusercontent.com";
const email = "example.test@gmail.com";
const env = { GOOGLE_CLIENT_ID: clientId, ADMIN_EMAILS: email, DB: {} };
const now = Math.floor(Date.now() / 1000);
const token = (changes = {}) =>
  new SignJWT({
    email,
    email_verified: true,
    sub: "test",
    iat: now,
    exp: now + 600,
    iss: "https://accounts.google.com",
    aud: clientId,
    ...changes,
  })
    .setProtectedHeader({ alg: "RS256" })
    .sign(privateKey);
function context(credential, method = "GET", params = "") {
  return {
    env,
    request: new Request("https://example.org/api/admin/registrations?" + params, {
      method,
      headers: credential ? { Authorization: "Bearer " + credential } : {},
    }),
  };
}

test("configuration exposes only the public client ID and fails closed", async () => {
  assert.deepEqual(await adminConfig(context()).json(), { clientId });
  for (const name of Object.keys(env)) {
    const ctx = { ...context(await token()), env: { ...env, [name]: undefined } };
    assert.equal(adminConfig(ctx).status, 503);
    assert.equal((await adminRequest(ctx, publicKey)).status, 503);
  }
});

test("authorize before database access and reject writes", async () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE", "HEAD"]) {
    assert.equal((await adminRequest(context(await token(), method), publicKey)).status, 405);
  }
  const other = (await generateKeyPair("RS256")).publicKey;
  assert.equal((await adminRequest(context(await token()), other)).status, 401);
  for (const credential of [
    undefined,
    "invalid",
    ...(await Promise.all(
      [
        { iss: "elsewhere" },
        { aud: "other" },
        { azp: "other" },
        { exp: now - 1 },
        { email_verified: false },
        { sub: "" },
      ].map(token),
    )),
  ]) {
    const res = await adminRequest(context(credential), publicKey);
    assert.equal(res.status, 401);
    assert.match(res.headers.get("Cache-Control"), /no-store/);
  }
  assert.equal(
    (await adminRequest(context(await token({ email: "other@gmail.com" })), publicKey)).status,
    403,
  );
});

test("read-only registration list uses intake schema, stable paging and explicit fields", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const ctx = context(await token({ email: email.toUpperCase() }));
  ctx.env = {
    ...env,
    DB: {
      prepare(sql) {
        return {
          bind(before, id) {
            return { all: () => ({ results: db.prepare(sql).all({ "?1": before, "?2": id }) }) };
          },
        };
      },
    },
  };
  const read = async () => await (await adminRequest(ctx, publicKey)).json();
  assert.deepEqual((await read()).registrations, []);
  const insert = db.prepare(
    "INSERT INTO registrations(id,created_at,company,email,utr,details,files) VALUES(?,?,?,?,?,?,?)",
  );
  for (let i = 0; i <= 50; i++)
    insert.run(
      String(i).padStart(2, "0"),
      "2027-01-01 20:00:00",
      "Test",
      "test@example.org",
      "U" + i,
      i === 0
        ? "invalid"
        : JSON.stringify({
            private: "hidden",
            amountDueINR: 10000,
            problems: [{ problemTitle: "First" }, { problemTitle: "Second" }],
          }),
      "hidden",
    );
  db.exec("PRAGMA query_only = ON");
  const result = await read();
  assert.equal(result.registrations.length, 50);
  assert.doesNotMatch(JSON.stringify(result), /hidden/);
  const r = result.registrations[0];
  assert.equal(r.payment, "Awaiting verification");
  assert.equal(r.amount, 10000);
  assert.equal(r.problems[1].title, "Second");
  assert.equal(r.date, "2027-01-01T20:00:00Z");
  ctx.request = context(await token(), "GET", result.next).request;
  const last = await read();
  assert.equal(last.next, null);
  assert.deepEqual(
    last.registrations.map((r) => r.id),
    ["00"],
  );
  assert.deepEqual(last.registrations[0].problems, []);
  db.close();
});
