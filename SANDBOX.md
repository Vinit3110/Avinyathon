# V0.9 registration and review sandbox

Use the admin dashboard branch. Run `npm ci` once on a new checkout with Node 24 or later. Keep your Google client ID and administrator list in the ignored `.dev.vars` described in [Admin testing](ADMIN-TESTING.md). Use the same Google account approvals as before.

## Start and reset

Stop any other preview on port 8787. Run `npm run sandbox` from the repository root. Open [Administration](http://localhost:8787/admin) and [Submit](http://localhost:8787/submit) in separate tabs. Confirm the yellow local test banner. Use fictional details only. Never transfer money.

The sandbox uses a separate build folder, local D1 and KV bindings and a dedicated persistence directory under `.wrangler/registration-sandbox`. Google sign-in still needs internet access. No remote storage is used. The submission clock is set inside the registration window. Turnstile is off here. The normal production dates and checks remain in effect outside this test worker.

Stop with Ctrl+C. Restarting preserves manual submissions. Run `npm run sandbox:fresh` to start a new sample set. Older local generations stay on disk. Never deploy the sandbox config. The faculty pilot and remote admin preview use different storage and the same port, so run only one at a time.

## Review checklist

- [ ] Sign in with the approved Google account. On a fresh generation expect 10 industries, 14 statements, 5 awaiting verification and 3 verified. Payments also has one flagged and one rejected.
- [ ] Try the other Google account. It should be denied. No demo fallback should appear.
- [ ] Check the second page of industries, search by company or UTR, sort and clear filters. Try a domain filter, mobile layout, dark mode and sidebar collapse.
- [ ] In Documents expect 10 proofs and 4 attachments. Open Satmala Precision Works (TEST2027001), check the PNG proof for INR 10,000, both pages of the first brief and the second statement image.
- [ ] Open Godavari Cold Chain for a PDF proof with no optional attachment. Check Triveni Loom Studio for a WebP proof and an attachment on only the second statement.
- [ ] Aster Orchard Systems has an INR 2,500 proof against a 5,000 fee. Westridge Pumps has a mismatched UTR. These statuses are prefilled examples. The initial statuses have no invented committee history. Your first save starts the audit trail.
- [ ] Submit a fictional company with one statement and a fresh UTR such as TRIAL001. Upload a test proof from [sample files](tests/sample-files). Refresh the dashboard, locate the receipt ID, and preview the file.
- [ ] Repeat with two statements and a different UTR. Confirm the fee changes to INR 10,000. Attach a different file to each statement and verify the mapping. Check missing proof, duplicate UTR and invalid file errors.
- [ ] Sign out and try reopening a private view. Authentication should be required again.

The faculty feature stays on its own branch. The sandbox exercises registration, documents, decisions, history and reports. Use the faculty pilot instructions on that branch for outreach testing.

## V0.5 through V0.9 acceptance checks

Use the role selector in the header with an approved administrator sign-in. Previewing a role changes both the interface and the server response. Saves in any role persist in the same local sandbox. The selector never grants access to another account.

| Role | What to check |
| --- | --- |
| Administrator | Contact details, both review types, private files, complete decision history and filtered exports |
| Finance | Payment references, proof previews, verification notes and payment history. Statement titles and statuses remain visible. |
| Reviewer | Statement details, supporting files, screening notes and screening history. Payment references and proofs are hidden. |
| Viewer | Registration summaries, statement titles and statuses. No documents, internal notes, decision history, exports or changes. |

- [ ] **Payment**. In Payments, open Satmala and its proof. Choose Verified. The save button requires confirmation. In this fictional exercise assume a matching INR 10,000 credit. Add a note, confirm and save. Refresh and reopen the record.
- [ ] **Exceptions**. Flag another pending record. A blank reason must fail. Save a reason, change the decision and check that the earlier reason remains in history.
- [ ] **Screening**. Shortlist Satmala PS 1 and request Clarification on PS 2 with a reason. Check both after refreshing. Filtering by Shortlisted should show only PS 1 for that company. Payment and screening are independent.
- [ ] **Audit and conflicts**. Open the same payment in two signed-in tabs. Save a change in one, then try a different change in the stale tab. Expect a conflict message. Copy any draft, close and refresh. In Activity log check the actor, role, previous and new decision, note and IST time. Note-only changes also create events.
- [ ] **Roles**. Switch through all four roles. Try opening the Payments and Documents routes directly as Viewer. Return to Administrator. Check that the second Google account still cannot sign in.
- [ ] **Reports**. In Industries, Problem statements, Payments, Documents and Activity log, filter the records, then use Export. Check CSV, Excel and Word. Each export covers every matching page. Document exports list metadata only. Treat downloaded files as private.
- [ ] **Mobile and sign-out**. Check the review panel in dark mode and at phone width. Confirm that switching tabs with an unsaved note prompts before discarding it. Sign out and press Back.

## Isolation and future release

The local launcher applies the additive reviews.sql migration to the selected sandbox generation on startup. It preserves existing registrations and uploads. Reports are generated in the browser from authorized results. The activity log covers saved decisions and notes, not sign-ins, previews or exports.

The hosted workflow is off by default. No production migration or deployment is part of this test. Before a later release, back up D1, apply reviews.sql to the intended database, and configure ADMIN_ROLES as a private JSON object mapping lower-case approved emails to the exact roles above. ADMIN_EMAILS remains the outer allowlist. Hosted workflow users without a mapping receive Viewer. Enable ADMIN_WORKFLOW with the value enabled only after validating bindings and access in staging. The hosted workflow ignores role preview requests.

In the sandbox, approved accounts default to Administrator when ADMIN_ROLES is absent. When an explicit mapping exists, unassigned accounts are Viewers. Keep all real addresses outside Git.
