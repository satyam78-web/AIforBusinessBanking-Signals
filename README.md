# AIforBusinessBanking Signals

Public, sourced global AI intelligence for business banking. This repository contains publication data and the small validation/publishing service only. Website application code, research drafts, private strategy and credentials stay outside it.

**Setup status:** implementation proposed for manual review; automatic publishing is not activated until the owner installs the app/environment/rules and verifies a real release.

## Publication contract

`published/intelligence.json` on `main` is the shared feed for website production, staging and Teller after the website integration is reviewed and deployed. Initial seed contains only previously public records (coverage through 10 December 2026); later missing dates remain gaps. Event, original source, website publication and verification dates are separate. Partial research is disclosed; missing coverage is never a quiet day. Summaries and proposed actions are editorial analysis, not bank commitments. Source labels retain direct original URLs.

Daily connected research starts 07:00 Asia/Jakarta for the preceding completed day across six regions and six banking tracks. Source review precedes data validation; tests cannot establish news truth. Research requires its connected execution environment and is not provided by the scheduled publisher.

Prepare `edition/YYYY-MM-DD` from retained current main. Change **only** `published/intelligence.json`. New records must have current publication/verification dates, exactly one yesterday brief and unchanged existing history. Use only targets registered in `catalogue.json`; adding targets requires a reviewed catalogue PR. Never put research notes in public branches. Never execute candidate code in a privileged context.

`Publish validated Signals` runs on main at 08:30 Jakarta and on manual dispatch. It validates with reviewed main code before minting an app token, creates/reuses only the dedicated bot's PR, waits for independent `Signals validation`, rechecks the exact base/head/path and merges normally. Missing candidates are no-ops; moved refs, code paths, corrections, withdrawals, old editions and failed/missing checks stop. Only the app's human-review exception permits daily publication; independent integrity/CI protections remain enforced. No admin merges, self-approval or forced writes.

## Owner setup (one-time)

1. Manually review and merge this implementation and the private website integration through staging before production. Then enable the public main protections below. Do not claim activation from a no-op run.
2. **Checks/integrity ruleset:** enforce on main, require up-to-date `Signals validation`, block force pushes/deletion, no app exemption. **Human review ruleset:** PR required, one approval and dismiss stale approvals; PR-only exception for `aiforbb-signals-publisher`. Code remains manually reviewed. A sole author cannot approve their own PR; bootstrap requires an independent reviewer or an explicit owner-controlled bootstrap merge, never an agent bypass.
3. Install app `aiforbb-signals-publisher` on **this repository only**; retire its private website installation/access. Contents and Pull requests write; Checks read. No Workflows/Admin permissions. Repository-wide app authority is narrowed by reviewed code and environment isolation, not path-scoped GitHub permissions.
4. Create environment `signals-publisher`: selected branch main only; no tags or recurring reviewer. Owner saves environment secret `SIGNALS_PUBLISHER_PRIVATE_KEY` and variable `SIGNALS_PUBLISHER_CLIENT_ID`. Do not expose keys in public content, logs, repository secrets or candidate branches. Existing GitHub secrets cannot be read back; use the owner's key file or owner rotation.
5. Retire the old private-repository release workflow through manual code approval. Point the existing daily authoring automation at this repository; no duplicate schedule.
6. Validate a real app publication and a refused code candidate. `Signals consumer alignment` then checks live hashes and Teller latest edition on production/staging, after release and at 08:45 Jakarta. It retries propagation and fails on snapshot mode or mismatch. Scheduled Actions may be delayed; enable failure notifications.

## Operations and tests

Run `node --test tests/*.test.js` and `node -e "require('./scripts/validate').validate(require('./published/intelligence.json'),require('./catalogue.json'))"`. For a candidate: `node scripts/validate.js BASE_SHA HEAD_SHA --append`. Daily publication never automatically changes implementation, catalogue or past records. Backfills/corrections require manual review preserving provenance and history.

Production and staging consume shared published content without daily website commits. Their code branches can differ while changes are being reviewed. Keep the private site's existing main-to-staging reconciliation; never auto-promote unreleased staging code just to equalise branches. Daily Dose remains separate.

On failure retain candidate/PR/check evidence. Pause publisher or suspend the app, rotate exposed keys through owner entry and make reviewed corrections. Public Git history can be copied; do not commit confidential material. Raw-feed availability, cache propagation, compromised credentials and factual editorial errors remain risks.
