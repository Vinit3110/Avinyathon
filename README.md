# KBT Avinyathon 2027

Industry registration edition. The interface is adapted from [KBT Avinyathon 2026](https://github.com/IshwariShinde8772/Kbt-Avinyathon). The submission service uses Cloudflare Pages Functions, D1 and private KV storage.

## Local development

Run these commands from the repository root with Node and npm installed.

```sh
npm ci
npm run build
npx wrangler@4.176.2 d1 execute DB --local --file=schema.sql
npx wrangler@4.176.2 pages dev
```

Use synthetic records locally. Vite alone serves the UI without the API. Run the application type check with `npx tsc --noEmit -p tsconfig.app.json`.

## Release

Start each change on a fresh branch from `launch/industry-2027`. Open a pull request, review the diff and checks, then squash and merge. [GitHub Actions](.github/workflows/deploy.yml) checks pull requests without production credentials. Every push to the launch branch, including a direct push, runs the checks again and deploys the current revision through Wrangler Direct Upload. Keep production deployments on the launch branch.

Restrict the GitHub `production` environment to `launch/industry-2027`. Set environment secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` with Cloudflare Pages Edit access limited to the target account. Review workflow and dependency changes before merging.

Check the Actions run and the [live site](https://kbt-avinyathon-2027.pages.dev/) after merging. If a deployment fails, correct the cause and rerun the failed job on the latest launch commit. To roll back a code change, revert it through a pull request. For an emergency manual deployment during an Actions outage, use a clean checkout of the latest verified launch commit and verify the target account and bindings first.

```sh
npm run build
npx wrangler@4.176.2 pages deploy dist --project-name kbt-avinyathon-2027 --branch launch/industry-2027
```

## Organizer review

Industry intake runs from 21 December 2026 through 20 January 2027 IST. Verify the credited amount and UTR against the bank statement. The details document includes the server-calculated amountDueINR. One statement costs ₹5,000 and two cost ₹10,000 per registration. The receipt confirms intake only.

Authorized operators can review the registrations table in D1. Each record has one payment reference and a details document containing all its problems. The files document maps proof and zero-based problem attachment names to private KV keys. Review the transfer against the bank statement before changing pending status. Never commit exports, personal data or attachments. Store downloads outside this repository. There is no public file download endpoint.

Use a new branch for the long-term rebuild. Keep the industry site and its data available until a tested migration is complete.
