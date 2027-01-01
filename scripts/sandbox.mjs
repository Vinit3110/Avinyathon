import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createServer } from "node:net";
import { extname } from "node:path";
import { problemStatementSchema, feeINR } from "../src/lib/submission.ts";

// Never accept an arbitrary target, path or remote flag from the caller.
const root = ".wrangler/registration-sandbox";
const config = "wrangler.sandbox.toml";
const read = (path) => readFileSync(path, "utf8");
const settings = read(config);
if ((settings.match(/^remote = false$/gm) || []).length !== 2 || /remote\s*=\s*true/.test(settings))
  throw Error("Both sandbox bindings must be local.");
const seedOnly = process.argv.includes("--seed-only");
if (!seedOnly)
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", () => reject(Error("Port 8787 is in use. Stop the other preview first.")));
    probe.listen(8787, "127.0.0.1", () => probe.close(resolve));
  });
mkdirSync(root, { recursive: true });
const pointer = root + "/current";
const fresh = process.argv.includes("--fresh") || !existsSync(pointer);
const generation = fresh ? randomUUID() : read(pointer).trim();
if (!/^[a-f0-9-]{36}$/.test(generation)) throw Error("Invalid local state identifier");
const state = root + "/" + generation;
const run = (command, capture = false) =>
  execSync("npx --yes wrangler@4.176.2 " + command + " --config " + config + " --persist-to " + state, {
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" },
  });

if (fresh) {
  const sql = [read("schema.sql")];
  const bulk = [];
  const quote = (value) => "'" + value.replaceAll("'", "''") + "'";
  const attachments = {
    1: ["tool-trial.pdf", "service-plan.png"],
    4: [null, "inspection.jpg"],
    7: ["wash-cycle.webp"],
  };
  const rows = JSON.parse(read("tests/industries.json"));
  rows.forEach(([companyName, contactName, status, format, ...items], index) => {
    const n = index + 1;
    const transactionId = "TEST2027" + String(n).padStart(3, "0");
    const problems = items.map(([domain, problemTitle, problemDescription, expectedOutcome]) => ({
      domain,
      problemTitle,
      problemDescription,
      expectedOutcome,
      targetedAudience: "Production engineers and shift supervisors at " + companyName,
    }));
    const details = problemStatementSchema.parse({
      companyName,
      contactName,
      transactionId,
      problems,
      sourceOfInfo: "website",
      email: "industry" + n + "@example.org",
      phone: "00000000" + String(n).padStart(2, "0"),
    });
    details.amountDueINR = feeINR(problems.length);
    const prefix = randomUUID();
    const files = {};
    function attach(slot, name) {
      if (!name) return;
      const key = prefix + "/" + slot + extname(name);
      files[slot] = key;
      bulk.push({
        key,
        value: readFileSync("tests/sample-files/" + name).toString("base64"),
        base64: true,
      });
    }
    attach("proof", transactionId + "." + format);
    attachments[n]?.forEach((name, i) => attach("resource" + i, name));
    const date = "2026-12-" + (30 - n) + " 10:30:00";
    const record = [
      randomUUID(),
      date,
      companyName,
      details.email,
      transactionId,
      status,
      JSON.stringify(details),
      JSON.stringify(files),
    ];
    sql.push(
      "INSERT INTO registrations(id,created_at,company,email,utr,status,details,files) VALUES (" +
        record.map(quote).join(",") +
        ");",
    );
  });
  writeFileSync(root + "/sample.sql", sql.join("\n"));
  writeFileSync(root + "/files.json", JSON.stringify(bulk));
  run("d1 execute DB --local --file " + root + "/sample.sql");
  run("kv bulk put " + root + "/files.json --binding FILES --local");
  writeFileSync(pointer, generation);
  console.log("Seeded " + rows.length + " fictional registrations and " + bulk.length + " private files.");
}
run("d1 execute DB --local --file reviews.sql");
// Keep the faculty pilot and its own D1 generation untouched. Apply v2 once in this store.
const tables = JSON.parse(
  run(`d1 execute DB --local --json --command "SELECT name FROM sqlite_master WHERE type='table'"`, true),
)[0].results.map((row) => row.name);
if (!tables.includes("visit_links")) {
  const files = ["visits.sql", "visits-v2.sql"];
  if (!tables.includes("faculty")) files.push("tests/combined-visits.sql");
  writeFileSync(root + "/faculty.sql", files.map(read).join("\n"));
  run("d1 execute DB --local --file " + root + "/faculty.sql");
}
run("d1 execute DB --local --file faculty-access.sql");
if (seedOnly) process.exit(0);
console.log("Local testing only. Open http://localhost:8787/admin, /faculty or /submit. Do not pay.");
run("dev --ip 127.0.0.1 --port 8787 --show-interactive-dev-session=false");
