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

The production branch is `launch/industry-2027`. Deployments use Wrangler Direct Upload. Pushing to GitHub alone does not deploy. Verify the target account, bindings, dates, approved bank details and production branch before releasing.

```sh
npm run build
npx wrangler@4.176.2 pages deploy dist --project-name kbt-avinyathon-2027 --branch launch/industry-2027
```

## Organizer review

Authorized operators can review the registrations table in D1. Each record has one payment reference and a details document containing all its problems. The files document maps proof and zero-based problem attachment names to private KV keys. Review the transfer against the bank statement before changing pending status. Never commit exports, personal data or attachments. Store downloads outside this repository. There is no public file download endpoint.

Use a new branch for the long-term rebuild. Keep the industry site and its data available until a tested migration is complete.
