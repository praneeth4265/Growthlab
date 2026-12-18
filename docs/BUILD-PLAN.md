# Asli ROAS Lab: 4-week build plan

The product stays live permanently. Only the outreach and automation pipelines (ads, n8n, HubSpot, Brevo, Meta Conversions API, enrichment) run for the one-month launch and are then switched off.

Research behind this plan: `reports/Asli ROAS Lab elite plan.md`. All hour figures are estimates for one developer using Claude Code, taken from that report's effort ranges.

## Scope decisions (2026-12-18)

**Cut:**
- Weekly leaderboard
- Educator rosters (batch join codes stay, so trainer sign-ups are still attributed)
- Retention cohort analysis
- Clay
- Public case walkthrough pages

**Keep:**
- Engine fixes
- Economics and break-even engine
- Public /break-even planner
- 7-day ungated demo and 14-day runs
- Diagnosis cases with a deterministic rubric
- End-of-run report with PDF export and share card
- Invite links ("beat my profit on this brief")
- AI debrief behind a fact-check gate
- Google sign-in, 18+ gate, consent and privacy page
- First-touch attribution
- First-party event log, Google Tag Manager, GA4, BigQuery export, Meta Pixel plus Conversions API (deduplicated)
- n8n outbox to HubSpot and Brevo
- High-value user scoring
- Institute enrichment through the Clay-substitute workflow
- Admin metrics page
- Launch log

## Corrections from the research, applied throughout

- **RTO defaults:** COD RTO default 0.22 (slider 0.15–0.38), prepaid 0.03.
- **City tier:** a multiplier on the base RTO (metro 1.0, Tier 1 1.23, Tier 2 1.74, Tier 3 1.82), not an added rate.
- **Cost per RTO:** incremental ₹180, not ₹350 (₹350 includes ad spend the engine already counts).
- **Festive basket values:** label ₹1,044 / ₹870 as festive medians, not average order values.
- **GST 2.0 slabs:** apparel 5% up to ₹2,500 per piece, beauty 18%, nutraceuticals 5%. Check the CBIC notification by hand.
- **Fee presets:** gateway 2% plus 18% GST on the fee; courier COD fee ₹35 or 1.5%, whichever is higher.
- **Learning phase:** "~50 events in 7 days" is Meta's guidance. The ">20% budget change resets learning" rule is a practitioner heuristic, so label it "modelled heuristic".
- **Labelling:** every simulated metric carries "Modelled". A sources page lists value, range, source, date and grade for each constant.
- **HubSpot free:** 1,000 contacts and no custom pipelines. Use the default pipeline plus a `route` property (4 routes), and sync only scored users or users with an institute.
- **Meta campaign:** one campaign, one ad set, optimised for landing-page views, no edits for 7 days. `DemoCompleted` goes through the Conversions API as a measured event, only for consenting adults, with neutral event names and no ₹ values.
- **Auth:** add the Google provider to next-auth v4. Revisit Better Auth only if v4 blocks something.

## Week 1: integrity and the economics core

| Work | Hours (est.) |
|---|---|
| Engine fixes: reversible events, server-side decision validation with strict Zod payloads, stop sending hidden state and upcoming events to the browser, lock completed campaigns, remove the public admin seed password, fail fast without an auth secret, remove the broken A/B test | 11–20 |
| Milestone 1: `src/domain/economics/` with hand-worked cases in `docs/ECONOMICS.md` and unit tests | 6–10 |
| Seeded PRNG (pure-rand `xoroshiro128plus`), binomial and log-normal sampling, determinism and golden-master tests | 6–10 |
| Learning phase as an event-counter state machine | 4–6 |

**Done when:** all tests pass, the event regression tests reproduce and fix the bug, and the same seed always gives the same run.

## Week 2: the learner experience

| Work | Hours (est.) |
|---|---|
| India D2C layer: COD/prepaid split, RTO by category and tier, delivered contribution, CAPI toggle, festive, pixel-break and RTO-surge events | 8–12 |
| Three presets (fashion, beauty, nutraceuticals) with corrected defaults | 4–6 |
| Brief screen with true vs naive break-even, 7-day ungated demo, guided Day 1 with 3 metrics | 6–10 |
| Diagnosis cases C1–C3 on one 100-point rubric, with the rubric shown before the case | 8–12 |
| End-of-run report, rule-based debrief, print stylesheet for PDF, share card (`next/og`) | 6–10 |
| Public /break-even planner with URL-shareable state | 4–6 |
| Sources and methodology page | 3–4 |

**Done when:** a stranger on a phone finishes the demo and one case in under 10 minutes.

## Week 3: accounts, compliance, tracking (ads go live at the end of the week)

| Work | Hours (est.) |
|---|---|
| Google sign-in, 18+ gate (age computed in the browser, only `isAdult` stored), roles, batch join codes | 6–10 |
| Consent banner (granular, marketing off by default), privacy notice, grievance contact, account deletion | 8–12 |
| First-touch attribution cookie, invite links, `Event` table with the 15 event names | 4–6 |
| GTM after consent, GA4 events, BigQuery export, Meta Pixel plus Conversions API with shared `event_id` | 6–10 |
| Rate limits in the database, Turnstile on sign-up, Vercel firewall rule | 3–5 |
| ₹500 smoke test, first 10 trainer messages, then launch the ₹3,000/week Meta campaign and the ₹1,000 Google probe | 3–4 |

## Week 4: GTM automation and AI, on real sign-ups

| Work | Hours (est.) |
|---|---|
| Outbox table plus HMAC-signed webhook to n8n, retries | 4–6 |
| n8n to HubSpot (default pipeline plus `route` property) and Brevo | 4–6 |
| High-value user scoring with a top-20 manual review | 3–5 |
| Institute enrichment in n8n: AISHE match, institute domain, Firecrawl free (1,000 pages a month) and Claude Haiku extraction, People Data Labs free (100 company records a month) for agencies and D2C brands; cache results so each institute is enriched once; institute and company data only, never learner personal data | 6–10 |
| AI debrief: Claude Haiku 5.5, JSON schema, number-extraction fact-check gate, one retry, template fallback, per-user and monthly caps, Console spend limit | 8–12 |
| Admin metrics page (sign-ups by source, activation, invites, cost per activated user, paid vs blended) | 4–6 |
| Daily launch log | ongoing |

## Wind-down of the automation (after the 14 live ad days)

The app, the demo, the planner, cases, reports and accounts stay live on free plans.

1. Stop the Meta and Google campaigns.
2. Remove the Meta Pixel and Conversions API sender (keep the code behind a disabled flag).
3. Stop n8n workflows and delete the VPS.
4. Export anonymised aggregate metrics for the case study.
5. Delete the contacts synced to HubSpot and Brevo, since the outreach purpose has ended. Users' accounts in the app are unaffected.
6. The AI debrief keeps running on the remaining Claude credit and falls back to the rule-based debrief when the credit or monthly cap runs out.

The privacy notice does not promise a project end date. It says CRM and email copies are kept only while the outreach programme runs and are deleted when it ends.

## Packaging (last 2–3 days, overlapping week 4)

- One-page case study: real spend, real users, cost per activated user (paid and blended), what was done vs modelled, one misjudgement, honest limits.
- README following the report's outline.
- 2-minute demo Loom and an 8-minute technical walkthrough.
- Practitioner review of the defaults (5–8 reviewers) if time allows.

## If time runs short, cut in this order

1. Admin metrics page (use SQL in Turso instead)
2. High-value scoring (keep the route property only)
3. People Data Labs step (keep AISHE plus Firecrawl and Haiku)
4. BigQuery export (the first-party event table is the source of truth)

Do not cut the engine fixes, economics, demo, cases, tracking, consent or the launch log. Those are the proof.

## Running cost

| Period | Cost |
|---|---|
| Launch month | about ₹9,300–9,900: ads ₹7,000 plus about ₹1,260 GST, domain about ₹200–700, Claude credit about ₹450, n8n VPS about ₹400 |
| Afterwards | ₹0 a month on free plans, plus the domain renewal once a year (about ₹900–2,800 depending on registrar) |
