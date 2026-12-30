# Integration and release

Use develop for integration. Release checks build the production and staging clients, run tests, lint and type checking. They never deploy. Use a clean checkout with Node 24 or newer and npm ci.

## Manual staging deployment

1. Run node scripts/staging.mjs at the repository root and enter the newly printed directory under .wrangler.
2. Check its wrangler.toml for kbt-avinyathon-staging, avinyathon-staging-db and the staging FILES namespace. Confirm the new functions/_middleware.js and dist/_routes.json are present. Never upload staging assets from the production configuration.
3. From that directory run the following command.

    npx --yes wrangler@4.176.2 pages deploy dist --project-name kbt-avinyathon-staging --branch staging

4. Verify a signed-out browser sees the password form. Unlock using the private staging password, then test Google sign-in separately. Use fictional data only. The form keeps the production intake dates. Keep STAGE_PASSWORD unique to staging. Never reseed an existing database.

## Release gate

- Wait for manual approval of staging. Confirm the exact tested revision and a green check. Preserve the current live deployment ID and branch before changing any release settings.
- Refresh the private D1 export and use scripts/backup.ps1 for registrations and attachments outside the repository. Check the manifest and rehearse on the copy. Schedule exports during a quiet window as they can interrupt queries.
- For the existing database with registrations and intake_limits only, apply reviews.sql, visits.sql and visits-v2.sql in order once. Verify table names and row counts before and after. Never run sample SQL on production.
- Set GOOGLE_CLIENT_ID, ADMIN_EMAILS, ADMIN_ROLES, ADMIN_WORKFLOW and FACULTY_PORTAL on the intended project. Both feature flags take enabled. Use a private JSON role map with approved lowercase addresses. Enable Turnstile only with both keys and a verified hostname.
- Establish main from the live release history after approval. Align Pages production branch settings before changing deployment commands. Keep any automation targeting the old launch branch disabled until reviewed.
- Deploy from a clean production build. Check a signed-out private API, approved and denied sign-in, faculty isolation, document access, the payment step and registration counts.
- If checks fail, roll Pages back to the recorded deployment. Keep additive tables and preserve new registrations. Reconcile any data changes before considering a database restore. A database restore alone does not recover KV files.
