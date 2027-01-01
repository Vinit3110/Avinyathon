import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { SignJWT, generateKeyPair } from "jose";
import { visitsRequest } from "../server/visits.js";

test("faculty access, private history, contact validation, repeat sites and deactivation", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../visits.sql", import.meta.url), "utf8"));
  for (const file of ["schema.sql", "visits-v2.sql", "faculty-access.sql"])
    db.exec(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            run: () => ({ meta: db.prepare(sql).run(...args) }),
            first: () => db.prepare(sql).get(...args),
            all: () => ({ results: db.prepare(sql).all(...args) }),
          };
        },
        all: () => ({ results: db.prepare(sql).all() }),
      };
    },
    batch: (statements) => statements.map((q) => q.run()),
  };
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const admin = "organizer@gmail.com",
    a = "one@kbtcoe.org",
    b = "two@kbtcoe.org",
    client = "test.apps.googleusercontent.com";
  async function call(email, body, isAdmin = false, sub = email, role = "Administrator") {
    const credential = await new SignJWT({ email, email_verified: true, sub, hd: "kbtcoe.org" })
      .setIssuedAt()
      .setExpirationTime("10m")
      .setIssuer("accounts.google.com")
      .setAudience(client)
      .setProtectedHeader({ alg: "RS256" })
      .sign(privateKey);
    const request = new Request("http://localhost/api/visits", {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + credential,
        Origin: "http://localhost",
        "X-Preview-Role": role,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    return visitsRequest(
      { request, env: { GOOGLE_CLIENT_ID: client, ADMIN_EMAILS: admin, DB } },
      isAdmin,
      publicKey,
      true,
    );
  }
  assert.equal((await (await call(a)).json()).access.state, "New");
  for (const role of ["Finance", "Reviewer", "Viewer"]) {
    assert.equal((await call(admin, undefined, true, admin, role)).status, 403);
    assert.equal(
      (await call(admin, { email: b, name: "Test", active: true }, true, admin, role)).status,
      403,
    );
  }
  for (const email of [a, b])
    assert.equal((await call(admin, { email, name: "Faculty", active: true }, true)).status, 200);
  assert.equal((await call(a, undefined, true)).status, 403);
  const visit = {
    id: crypto.randomUUID(),
    industry: "Foundry",
    location: "East",
    address: "",
    sector: "",
    person: "Example",
    designation: "",
    phone: "",
    email: "",
    date: "2026-01-02",
    remarks: "",
  };
  assert.equal((await call(a, visit)).status, 400);
  visit.phone = "9876543210";
  assert.equal((await call(a, { ...visit, faculty: b })).status, 400);
  assert.equal((await call(a, { ...visit, date: "2099-01-01" })).status, 400);
  for (let i = 0; i < 2; i++) assert.equal((await call(a, visit)).status, 200);
  assert.equal((await call(a, undefined, false, "changed")).status, 403);
  const other = await (await call(b)).json();
  assert.deepEqual(other.visits, []);
  assert.ok(!JSON.stringify(other).includes(visit.phone));
  assert.equal(
    (
      await call(b, {
        ...visit,
        id: crypto.randomUUID(),
        industry: " FOUNDRY ",
        phone: "",
        email: "test@example.org",
      })
    ).status,
    200,
  );
  assert.equal((await (await call(a)).json()).visits.length, 1);
  assert.equal((await call(admin, { email: a, name: "Faculty", active: false }, true)).status, 200);
  assert.equal((await call(a)).status, 403);
  assert.equal((await call(a, visit)).status, 403);
  const report = await (await call(admin, undefined, true)).json();
  assert.equal(report.visits.length, 2);
  assert.equal(report.sites.length, 1);
  db.exec(readFileSync(new URL("visit-demo.sql", import.meta.url), "utf8"));
  const old = report.visits.find((v) => v.faculty === b);
  const change = { ...visit, id: old.id, revision: 0, response: "Interested", followUp: "2026-01-10" };
  assert.equal((await call(b, { ...change, response: "other" })).status, 400);
  assert.equal((await call(b, { ...change, followUp: "2026-01-01" })).status, 400);
  assert.equal((await call(b, { ...change, id: visit.id })).status, 404);
  assert.equal((await call(b, change)).status, 200);
  assert.equal((await call(b, change)).status, 409);
  const link = { action: "link", id: old.id, registration: "demo-registration-01" };
  assert.equal((await call(b, link)).status, 400);
  assert.equal((await call(admin, { ...link, registration: "missing" }, true)).status, 404);
  assert.equal((await call(admin, link, true)).status, 200);
  const officer = await (await call(admin, undefined, true)).json();
  assert.equal(officer.links[0].visit, old.id);
  assert.equal(officer.changes[0].previous.response, "");
  const personal = await (await call(b)).json();
  assert.equal(personal.visits[0].response, "Interested");
  assert.equal(personal.visits[0].followUp, "2026-01-10");
  assert.deepEqual(personal.links, []);
  assert.deepEqual(personal.registrations, []);
  assert.equal((await call(admin, { ...link, registration: "" }, true)).status, 200);
  const member = { name: "Example", email: a, department: "Mechanical", designation: "Professor" };
  assert.equal((await call(admin, { action: "import", members: [member, member] }, true)).status, 400);
  assert.equal(
    (
      await call(
        admin,
        { action: "import", members: [member, { ...member, email: "new@kbtcoe.org" }] },
        true,
      )
    ).status,
    200,
  );
  assert.equal((await call(a)).status, 403);
  const final = await (await call(admin, undefined, true)).json();
  assert.equal(final.faculty.length, 3);
  assert.equal(final.faculty.find((m) => m.email === a).department, "Mechanical");
  assert.deepEqual(final.links, []);
  db.close();
});
