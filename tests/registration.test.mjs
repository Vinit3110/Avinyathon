import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problemStatementSchema, feeINR, intakeOpen } from '../src/lib/submission.ts';

const problem = {
  domain: 'Hardware', problemTitle: 'Demo project',
  problemDescription: 'Test registration for a demo project',
  targetedAudience: 'Testing team', expectedOutcome: 'A functioning prototype'
};
const form = {
  companyName: 'Example', contactName: 'Example', email: 'test@example.com',
  phone: '0000000000', sourceOfInfo: 'website', transactionId: 'EXAMPLE'
};

test('one or two statements, billed per statement', () => {
  for (const count of [0, 1, 2, 3]) {
    const result = problemStatementSchema.safeParse({...form, problems:Array(count).fill(problem)});
    assert.equal(result.success, count === 1 || count === 2);
    if (result.success) assert.equal(feeINR(result.data.problems.length), count === 1 ? 5000 : 10000);
  }
});

test('industry window uses inclusive IST dates', () => {
  assert.equal(intakeOpen(Date.parse('2026-12-20T18:29:59Z')), false);
  assert.equal(intakeOpen(Date.parse('2026-12-20T18:30:00Z')), true);
  assert.equal(intakeOpen(Date.parse('2027-01-20T18:29:59.999Z')), true);
  assert.equal(intakeOpen(Date.parse('2027-01-20T18:30:00Z')), false);
});
