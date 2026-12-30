# Read-only admin preview

For V0.9, use the [isolated review sandbox](SANDBOX.md). This older preview connects to the remote database and has no decision or report controls.

The dashboard reads registrations through the Pages API. Google verifies identity. The server checks a private list of approved Gmail accounts on every page of results. Sign-in grants no Gmail inbox access.

## Google setup

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/clients) and select or create an event project. Complete the initial setup if prompted. For a personal Gmail account use External and add the approved reviewer under Audience → Test users while testing.
2. In Clients, create a Web application client. Under Authorized JavaScript origins, add both `http://localhost` and `http://localhost:8787`. Leave redirect URIs empty for the popup. See [Google's web setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
3. Copy only the client ID ending in `.apps.googleusercontent.com`. No client secret or Gmail API permission is needed.
4. Keep these values in the ignored project file `.dev.vars`. Preserve any existing approved address. Separate additional approved addresses with commas.

```dotenv
GOOGLE_CLIENT_ID=replace-with-your-id.apps.googleusercontent.com
ADMIN_EMAILS=replace-with-approved-address@gmail.com
```

## Run locally against real D1

Use an account with authorized Cloudflare access. The preview reads remote D1 and private KV files. It has no submission handler or write routes. Keep this developer server on loopback and stop it with Ctrl+C after review.

```sh
npm ci
npm run build
npx wrangler@4.176.2 dev --config wrangler.admin.toml --ip 127.0.0.1 --port 8787
```

Open [the local dashboard](http://localhost:8787/admin). Restart the preview after changing the configuration. The ordinary Vite server cannot run the Pages functions. Its separate `/admin-demo` route uses synthetic data only.

## Manual checks

- [ ] Signed out, open `/admin/payments` directly. No records should appear.
- [ ] Sign in with the approved account. Confirm the read-only indicator and the latest D1 count. An empty database should show “No registrations yet”.
- [ ] If records exist, check contact details, each statement, registration time in IST, UTR, stored fee and verification status. Compare privately. Do not send screenshots containing personal or payment information.
- [ ] Confirm no approval, editing, exports or sample entries are available. Search and refresh on desktop and mobile.
- [ ] In Documents, open a payment proof and a statement attachment if present. Check PDF page controls, close the preview and switch records. No file should appear before you request a preview.
- [ ] Sign out, then try browser Back and reload. A reload requires fresh sign-in. A signed-in session lasts at most one hour. Sign-out clears local access and leaves your Google account signed in.
- [ ] An unapproved account must be denied. If testing with another Google test user, leave that address out of ADMIN_EMAILS.
- [ ] Stop the local preview. Do not deploy the local configuration.

For a future Pages release, register the exact HTTPS site origin with Google and configure GOOGLE_CLIENT_ID and private ADMIN_EMAILS on Pages alongside the existing DB and FILES bindings. Use the normal Pages configuration. The read-only preview needs no schema change. The separate review workflow requires the migration and role settings in [the sandbox guide](SANDBOX.md).
