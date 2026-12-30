import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { problemStatementSchema, feeINR } from "../src/lib/submission.ts";

test("sandbox storage is local and distinct from the read-only preview", () => {
  const config = readFileSync("wrangler.sandbox.toml", "utf8");
  const live = readFileSync("wrangler.admin.toml", "utf8");
  assert.equal(config.match(/^remote = false$/gm)?.length, 2);
  assert.doesNotMatch(config, /remote\s*=\s*true/);
  for (const [, id] of config.matchAll(/^(?:database_)?id = "([^"]+)"/gm)) assert.ok(!live.includes(id));
  assert.match(config, /directory = "\.\/\.wrangler\/registration-ui"/);
});

test("sample industries cover both fee levels, all verification states and pagination", () => {
  const rows = JSON.parse(readFileSync("tests/industries.json", "utf8"));
  const states = new Set();
  const fees = new Set();
  assert.ok(rows.length > 8);
  for (const [companyName, contactName, status, format, ...items] of rows) {
    states.add(status);
    assert.ok(["pdf", "jpg", "png", "webp"].includes(format));
    const problems = items.map(([domain, problemTitle, problemDescription, expectedOutcome]) => ({
      domain,
      problemTitle,
      problemDescription,
      expectedOutcome,
      targetedAudience: "Shift supervisors",
    }));
    problemStatementSchema.parse({
      companyName,
      contactName,
      problems,
      email: "sample@example.org",
      phone: "0000000000",
      transactionId: "TEST01",
      sourceOfInfo: "website",
    });
    fees.add(feeINR(problems.length));
  }
  assert.deepEqual(states, new Set(["pending", "verified", "flagged", "rejected"]));
  assert.deepEqual(fees, new Set([5000, 10000]));
});
