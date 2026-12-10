# SCBA and Equipment Checks — hosted build

Standalone rebuild of the Muse fullstack app `scba-and-equipment-checks`, for
https://scba.nwfd33.com. Same UI and behaviour: New Check, Packs 4-1 to 6-5 (15 Scott packs, room for 10 more),
Cylinders, Log, plus an Export button on the Log that downloads one .xlsx
file with three tabs (Checks, Packs, Cylinders) for Google Sheets.

## Stack (no dependencies, no build step)

- Static front end: `index.html` + `app.js` (vanilla JS)
- API routes (Node serverless functions, Vercel): `api/data.js`, `api/export.js`
- Data: Vercel Blob store `scba-checks-data` (store_HP1vUR2Cvkfoa7dx, public,
  region iad1). One JSON document, `scba-data.json`, holding
  `{ checks, packDetails, cylinders }`. The API routes read/write it with
  `BLOB_READ_WRITE_TOKEN`, which Vercel auto-injects when the Blob store is
  linked to the project. Local dev: set `DATA_FILE=/tmp/scba-data.json`.
- PWA: `manifest.json` (name "SCBA Check", display standalone), icons
  resized from the SCBA Check icon (SCBA top / CHECK bottom / patch centre).

## Why Neon Postgres is not used here

The approved plan was Neon Free via the Vercel Marketplace. That step is
blocked from this environment: the Vercel connector exposes no tool to
install a Marketplace integration, and there is no Neon account/token to use.
Vercel Blob (free, Vercel-native, provisioned via the connector) is the
substitute used here — same shared-log behaviour for a department-sized log.
If Neon is preferred later, only `api/_store.js` / `api/data.js` need to
change; the front end and export are unchanged.

## Blockers found while deploying (Dec 7, 2026)

1. **GitHub repo creation blocked:** `create_repository` for
   `nwfdstation/scba-checks` returns 403 (user account) / 404 (org). The
   GitHub App integration cannot create repositories.
2. **Vercel project creation blocked:** `create_project` and
   `create_git_project` for `scba-checks` return 403 "You don't have
   permission to create the project", even though Shawn is OWNER of the
   Vercel team (plan: hobby). The Muse Vercel token appears scoped to the
   existing project only.

## To finish deploying (manual, ~5 minutes, in a browser)

1. GitHub: create public repo `nwfdstation/scba-checks` and push this
   directory to `main`.
2. Vercel dashboard (team shawncmcgrath-6158): New Project → Import the
   repo → framework: Other / no framework → Deploy.
3. Vercel → Storage → Create Blob store, or link the existing store
   `scba-checks-data` to the project, so `BLOB_READ_WRITE_TOKEN` is set.
   (If linking the existing store is not possible, create a new Blob store
   from the project and update `BLOB_DATA_URL` / the default URL in
   `api/data.js` and `api/_store.js` to the new store's public URL.)
4. Vercel → Domains → add `scba.nwfd33.com` (DNS is on Vercel nameservers,
   so the record is added automatically; HTTPS is auto-provisioned).
5. Verify: open https://scba.nwfd33.com, log a test check for Pack 7,
   confirm it appears in the Log and that its cylinder appears under
   Cylinders, click Export and open the .xlsx in Google Sheets (3 tabs),
   then delete the test check. Confirm https://nwfd33.com still serves the
   station slides byte-for-byte (commit d592cc09839790a60c9b42a9d64b07b8f663fc9d).

## Local test

```
DATA_FILE=/tmp/scba-data.json node -e "const h=require('./api/data.js'); ..."
# or serve statically + run the API with Vercel's dev server once deployed
```
