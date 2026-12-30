# V0.4.1 registration sandbox

Use the admin dashboard branch. Run `npm ci` once on a new checkout with Node 24 or later. Keep your Google client ID and administrator list in the ignored `.dev.vars` described in [Admin testing](ADMIN-TESTING.md). Use the same Google account approvals as before.

## Start and reset

Stop any other preview on port 8787. Run `npm run sandbox` from the repository root. Open [Administration](http://localhost:8787/admin) and [Submit](http://localhost:8787/submit) in separate tabs. Confirm the yellow local test banner. Use fictional details only. Never transfer money.

The sandbox uses a separate build folder, local D1 and KV bindings and a dedicated persistence directory under `.wrangler/registration-sandbox`. Google sign-in still needs internet access. No remote storage is used. The submission clock is set inside the registration window. Turnstile is off here. The normal production dates and checks remain in effect outside this test worker.

Stop with Ctrl+C. Restarting preserves manual submissions. Run `npm run sandbox:fresh` to start a new sample set. Older local generations stay on disk. Never deploy the sandbox config. The faculty pilot and remote admin preview use different storage and the same port, so run only one at a time.

## Review checklist

- [ ] Sign in with the approved Google account. Expect 10 industries, 14 statements, 5 awaiting verification and 3 verified. Payments also has one flagged and one rejected.
- [ ] Try the other Google account. It should be denied. No demo fallback should appear.
- [ ] Check the second page of industries, search by company or UTR, sort and clear filters. Try a domain filter, mobile layout, dark mode and sidebar collapse.
- [ ] In Documents expect 10 proofs and 4 attachments. Open Satmala Precision Works (TEST2027001), check the PNG proof for INR 10,000, both pages of the first brief and the second statement image.
- [ ] Open Godavari Cold Chain for a PDF proof with no optional attachment. Check Triveni Loom Studio for a WebP proof and an attachment on only the second statement.
- [ ] Aster Orchard Systems has an INR 2,500 proof against a 5,000 fee. Westridge Pumps has a mismatched UTR. These statuses are prefilled examples. Approval and rejection controls are intentionally absent until V0.5.
- [ ] Submit a fictional company with one statement and a fresh UTR such as TRIAL001. Upload a test proof from [sample files](tests/sample-files). Refresh the dashboard, locate the receipt ID, and preview the file.
- [ ] Repeat with two statements and a different UTR. Confirm the fee changes to INR 10,000. Attach a different file to each statement and verify the mapping. Check missing proof, duplicate UTR and invalid file errors.
- [ ] Sign out and try reopening a private view. Authentication should be required again.

The faculty feature stays on its own branch. The sandbox exercises industry registration and document viewing only. Use the faculty pilot instructions on that branch for outreach testing.
