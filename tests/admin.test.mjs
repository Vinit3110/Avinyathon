import test from "node:test";
import assert from "node:assert/strict";
import { csv, review, seed } from "../src/admin/model.ts";

const time = "2026-12-29T10:00:00Z";

test("each statement can be reviewed separately without changing payment", () => {
  const state = seed();
  const { id, problems, payment } = state.registrations[0];
  const next = review(state, id, {
    kind: "problem", problemId: problems[0].id, status: "Shortlisted", note: "Feasible"
  }, time);
  assert.equal(next.registrations[0].problems[0].status, "Shortlisted");
  assert.deepEqual(next.registrations[0].problems[1], problems[1]);
  assert.equal(next.registrations[0].payment, payment);
  assert.equal(problems[0].status, "Pending");
  assert.equal(next.activity[0].detail, "Feasible");
  assert.equal(next.activity[0].time, time);
});

test("payment approval requires confirmation and exception decisions need reasons", () => {
  const state = seed();
  const { id, problems } = state.registrations[0];
  assert.equal(state.registrations[0].payment, "Awaiting verification");
  const approve = { kind: "payment", status: "Verified", confirmed: false, note: "" };
  assert.throws(() => review(state, id, approve, time), /Confirm/);
  for (const status of ["Flagged", "Rejected"]) {
    assert.throws(() => review(state, id, { ...approve, status, note: " " }, time), /reason/);
  }
  assert.throws(() => review(state, id, {
    kind: "problem", problemId: problems[0].id, status: "Clarification", note: ""
  }, time), /reason/);
  const next = review(state, id, { ...approve, confirmed: true }, time);
  assert.equal(next.registrations[0].payment, "Verified");
  assert.equal(next.activity.length, state.activity.length + 1);
  assert.deepEqual(next.registrations[0].problems, problems);
});

test("CSV quotes multiline notes and treats formula-like fields as text", () => {
  assert.equal(csv([['A "quote",\nB', " =1+1"]]), "\ufeff\"A \"\"quote\"\",\nB\",\"' =1+1\"");
});
