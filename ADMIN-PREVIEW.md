# Avinyathon 2027 admin prototype

Use Node 24 or later. Check out `feature/admin-dashboard`, run `npm ci` and `npm run dev`, then open `/admin` on the local URL printed by Vite. No Cloudflare login or database initialization is required.

This branch uses fictional companies, simulated proofs and sample documents. The profile represents a demo administrator. There is no authentication, access to live submissions, real verification or email delivery. Do not enter personal or financial information in notes. Sample decisions and history are stored in this browser for this origin. Reset sample data restores the starting state.

## Review checklist

- [ ] Open Overview. Confirm 10 registrations, 15 statements, 4 transfers awaiting verification and 4 shortlisted problems. Payment proof has already been submitted for every registration.
- [ ] Choose Review payments, open Aster Motion and select Verified. Try saving without the checkbox. Confirm the check, save, then check the verification queue drops to three.
- [ ] Flag a payment without notes. Add a reason and try again.
- [ ] Open Aster Motion under Industries. Shortlist PS-101. Check PS-102 is still pending.
- [ ] Filter statements by domain and status. Try a search with no matches, clear filters and export a selection. Compare the Excel workbook, Word report and CSV against all matching pages. Problem exports include the brief and outcome.
- [ ] Preview and download a sample brief or payment acknowledgement from Documents.
- [ ] Check Activity log and reload. Confirm the latest decisions remain, then reset sample data.
- [ ] Try keyboard navigation, Escape to dismiss details and the phone menu. Collapse the desktop sidebar and switch to dark mode. Both choices should survive a reload.

Run `node --test tests/*.test.mjs`, `npm run lint`, `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` before review. Production authentication, authorization and protected file access must be implemented before using live data.
