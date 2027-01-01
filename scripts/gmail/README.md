# V1.1.0 staging acceptance

Use the dedicated staging Pages project and database. This sender is deliberately limited to staging and a single fixed test inbox. The industry address is never sent to Google. No faculty emails are generated.

## Setup

1. Back up staging D1. Apply faculty-access.sql after visits-v2.sql and registration-mail.sql after schema.sql. Both scripts are repeatable. Existing profiles receive persistent IDs. Earlier registrations have no scheduled mail.
2. Copy Code.gs into a dedicated Google Apps Script project owned by the sender. Keep edit access private. Set script properties MAIL_SECRET (64 random lowercase hex characters) and TEST_EMAIL (your own Gmail). Run authorize and approve email sending. Deploy as a web app executing as the owner with access set to Anyone. Each POST must be signed, recent and restricted to one of the two built-in templates. Never put the key in the web app URL.
3. Under the staging project's Production environment, configure encrypted MAIL_SECRET with the same value and GMAIL_SCRIPT_URL with the deployed /exec endpoint. Never add these to the frontend, repository or production. Redeploy the staging build using scripts/staging.mjs.
4. Verify that the Google client permits the staging origin. If the OAuth project restricts test accounts or the college restricts sign-in, arrange access for a real college Workspace tester.

## Checks

- Sign in at /faculty with a personal Gmail. Expect denial. Use a verified @kbtcoe.org account to request access. The existing Gmail admin still signs in at /admin.
- In Faculty visits → Access requests, request a correction, resubmit, approve, refresh and verify the applicant can log visits. Verify a second applicant can be rejected separately. IDs appear only for admins. Check deactivation and attempts to reuse an old decision.
- Submit a new fictional industry registration. Expect two messages in TEST_EMAIL with the same reference. Payment is still awaiting manual verification. Check the Details tab of the registration in the admin panel. Refresh email status or retry outstanding messages if necessary. No more than five attempts per message. There is no automatic scheduled retry.
- Sent means the Apps Script mail service accepted the send. Check inbox and spam separately. The sender keeps sent markers in Script Properties to deduplicate retries. Monitor the sender quota and clear old test markers only after retiring the test project.

Before live use, production needs its own sender, verified recipient routing, quota review and a separate release decision. Never reuse the staging secrets.
