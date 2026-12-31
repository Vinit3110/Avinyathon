# Faculty visits | Standalone pilot

For integrated testing use [the combined registration sandbox](SANDBOX.md#combined-faculty-and-committee-test). The commands below are only for the older independent pilot.

Use fictional contact details for this pilot. The local worker serves the built application, Google identity checks, a local copy of the empty registration schema and a separate set of visit tables. It has no remote database binding, upload service or email delivery. Google sign-in needs internet access. This branch has no production visit routes.

## Start the preview

Use the existing ignored .dev.vars with GOOGLE_CLIENT_ID and ADMIN_EMAILS. Register http://localhost and http://localhost:8787 as Google web origins. Stop any previous preview on port 8787. Run these commands from the repository root.

```sh
npm ci
npm run build
npx wrangler@4.176.2 d1 execute DB --config wrangler.faculty.toml --local --file schema.sql
npx wrangler@4.176.2 d1 execute DB --config wrangler.faculty.toml --local --file visits.sql
npx wrangler@4.176.2 d1 execute DB --config wrangler.faculty.toml --local --file visits-v2.sql
npx wrangler@4.176.2 d1 execute DB --config wrangler.faculty.toml --local --file tests/visit-demo.sql
npx wrangler@4.176.2 dev --config wrangler.faculty.toml --ip 127.0.0.1 --port 8787
```

Apply visits-v2.sql once per database. Existing V0.1 databases need only that migration. The optional tests/visit-demo.sql fixture creates a fictional Example Motors registration for link testing. The local tables persist across restarts. To relaunch, run the last command. Use this configuration only for the local pilot.

## Walkthrough

- [ ] Open [Faculty visits](http://localhost:8787/admin/visits) with an approved administrator account. In Faculty, enter your name and approved Google email. Use Add or edit a faculty profile to enter department and designation. Editing or importing an existing member preserves active status. Use Activate to restore access.
- [ ] Open [Faculty portal](http://localhost:8787/faculty) in a second tab. Use the same account for this test. Faculty membership alone gives no administrator permissions. Use Gmail or a college Google Workspace account.
- [ ] Enter industry, locality, person met and phone or email. Check today's date in India. Try saving with both contact fields empty.
- [ ] Save a visit and open it under My visits. Start a second visit, choose a matching site and reuse your last contact. Try a previous date.
- [ ] In the committee tab click Refresh. Check two visits and one site, then filter by date and faculty. Check Excel, CSV and Word exports. Faculty exports show counts. Visits and Industries exports include personal contact details.
- [ ] Deactivate the faculty entry and refresh My visits. Access should be denied and previous entries should remain in committee reports. Leave the second Google test account unapproved.
- [ ] In a desktop browser use responsive mode at 360 px. The loopback preview is available on this computer only.

## V0.2 through V0.4

- [ ] Choose an industry response and optional follow-up date. Try a follow-up before the visit date. Confirm previous visits show No response yet.
- [ ] In My visits, expand a visit and choose Edit visit. Save a correction and check Change history for the old and new values. History is visible to the author and committee.
- [ ] Combine response, follow-up, department and registration filters. Export and verify the filtered results. Follow-up dates are for tracking only. No notifications are sent.
- [ ] In Faculty, download the CSV template or use the first sheet of an Excel workbook with Name, Email, Department and Designation. Preview before confirming. Use unique addresses, at most 100 rows and a 2 MB file. Only name and email are mandatory.
- [ ] In Visits, expand a visit, choose Example Motors (demo), save and confirm. Open the linked registration. Select No link to remove the connection. Only administrators can manage these links. An industry response alone never links a registration. Recheck links if an industry name or location is corrected.

## Before launch

Decide whether the faculty directory may expose site names, locations, addresses and sectors across faculty. Contact details and notes are restricted to their author and the committee. Agree how long to retain them. Test on a physical phone using an approved HTTPS test origin. Review and deploy a separate migration and routes only after approval.
