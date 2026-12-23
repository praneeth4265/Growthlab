# GrowthLab Architecture (baseline, Milestone 0)

Snapshot of the codebase before the Asli ROAS Lab work. Describes what exists, not what is planned.

## Stack

Next.js 16.2 (App Router), React 19.2, Prisma 7.9 (SQLite locally via `@prisma/adapter-better-sqlite3`, Turso/libSQL via `@prisma/adapter-libsql` when `TURSO_DATABASE_URL` is set), next-auth v4 (credentials, JWT sessions), Zod 4, Recharts 3, Tailwind 4, Vitest 4.

## Layers

| Layer | Path | Rule |
| --- | --- | --- |
| Domain engine | `src/domain/simulation/` | Pure. No DB, HTTP, clock or `Math.random()` (stated in `engine.ts`). |
| Server services | `src/server/campaign-service.ts`, `scenario-service.ts`, `permissions.ts`, `auth.ts`, `db.ts` | Prisma access, auth, orchestration of the engine. |
| Routes | `src/app/api/**` | Thin HTTP wrappers over services. |
| UI | `src/app/(app)/**`, `src/components/**` | Campaign and scenario pages. |

## Data model (`prisma/schema.prisma`)

- `User` (role string, default `USER`; `ADMIN` used by admin pages). No DOB, no age field.
- `Scenario` → `ScenarioVersion` (JSON `config`, `publishedAt`). Campaigns pin a `scenarioVersionId`.
- `Campaign`: owner, `status` (DRAFT/ACTIVE/PAUSED/COMPLETED/ABANDONED), `currentDay`, `totalDays`, `simulationSeed`, `engineVersion`, `configSnapshot` (JSON), final score and grade.
- `CampaignDay`: one row per simulated day with spend, impressions, reach, clicks, purchases, revenue, CPM, CTR, CPC, CVR, CPA, ROAS, frequency, and `hiddenState` (JSON).
- `Decision`: one per day, `payload` JSON, unique `idempotencyKey`.
- `EventOccurrence`, `RuleEffect` (explanation ledger per day), `Experiment` + `ExperimentDayResult` (A/B tests).

## Engine flow (`simulateDay` in `engine.ts`)

Called from `launchCampaign` (day 1) and `advanceCampaign` (later days) in `campaign-service.ts`. Each call is one day:

1. Apply the prior day's decision (`decisions.ts → applyDecision`). Returns new hidden state, a `learningReset` flag, and effects.
2. Resolve events (`events.ts → resolveEvents`): scheduled or conditional triggers that change hidden state.
3. If the decision is `PAUSE`, return a zero-delivery snapshot and stop.
4. Update learning (`learningDays`, a day counter capped at 7), creative age, and offer expiry.
5. CPM = base × competition × seasonality × learning × budget-pressure (`metrics.ts`).
6. Spend = min(daily budget, remaining budget ÷ remaining days × 1.15). Impressions = spend ÷ CPM × 1000.
7. Reach and frequency: unique share depends on prior frequency and audience saturation. Fatigue grows with frequency and creative age, and recovers on `REFRESH_CREATIVE`.
8. CTR = base × creative × audience fit × offer × brand × fatigue × learning × seasonality, clamped. Clicks = impressions × CTR.
9. CVR = base × landing × audience × offer × brand × seasonality × learning × creative, clamped. Purchases = clicks × CVR, capped by any active event cap. Revenue = purchases × AOV. CPA and ROAS follow.
10. `validateKpiInvariants` (logs to `console.error` on violation), then build the snapshot.

Decision types: `DO_NOTHING`, `REFRESH_CREATIVE`, `CHANGE_AUDIENCE`, `ADJUST_BUDGET`, `IMPROVE_LANDING_PAGE`, `LAUNCH_OFFER`, `START_AB_TEST`, `APPLY_AB_TEST_WINNER`, `PAUSE`.

Budget changes above 20% (`DECISION_CONSTRAINTS.MATERIAL_BUDGET_THRESHOLD`) reset the learning counter. Audience changes also reset learning.

Scoring and explanations (`scoring.ts`, `explanations.ts`) run after the simulation and produce the score, grade and debrief.

## Where the key mechanics live

| Mechanic | Location |
| --- | --- |
| Learning phase | `state.learningDays` in `engine.ts`; reset in `decisions.ts`; multipliers in `metrics.ts` (`calcLearningCpmMultiplier`, `calcLearningCtrMultiplier`, `calcLearningConversionMultiplier`) |
| CPM | `engine.ts` step 5; `metrics.ts` multipliers |
| CTR / CVR | `engine.ts` steps 8 and 9; `metrics.ts` |
| Fatigue | `metrics.ts → calcFatigueGrowth / calcFatigueRecovery`; applied in `engine.ts` |
| Seasonality | `state.seasonalityIndex`; `metrics.ts` CPM, CTR and CVR multipliers |
| Decisions | `decisions.ts` (`applyDecision`, `validateDecision`) |
| Events | `events.ts` (`resolveEvents`) |
| Scenario difficulty and presets | `constants.ts` (`DIFFICULTY_SETTINGS`, `INDUSTRY_PRESETS`) |

Industry presets are generic (FASHION, SKINCARE, EDTECH, FITNESS, RESTAURANT). None are India D2C.

## Gaps (confirmed by reading the code)

1. **Learning phase is a day counter**, capped at 7 days (`Math.min(state.learningDays + 1, 7)`). It does not count optimisation events.
2. **No randomness.** The engine is fully deterministic. `Campaign.simulationSeed` is generated in `campaign-service.ts` (line 117) and stored, but nothing in the engine reads it. There is no binomial or Poisson noise on clicks or purchases.
3. **No India D2C economics.** No COD share, RTO, gateway fees, GST, shipping, packaging, COGS, margin, break-even ROAS, or delivered-order logic. ROAS is revenue ÷ spend on placed orders.
4. **No attribution model.** Platform-reported and true purchases are the same number. No pixel loss or CAPI.
5. **A/B test split is not applied.** `engine.ts` line 173 computes `effectiveSpend` (half spend for the variant), but it is never used. Snapshots use `dailySpend`.
6. **`dryRun` resolves events twice per day.** It calls `simulateDay` (which resolves events in step 3) and then calls `resolveEvents` again on the same day. Needs checking before any reuse.
7. **Schema has one `role` string** on `User`. No batches, cohorts, age gate or institution model.
8. **Auth secret falls back to a hard-coded value** (`auth.ts`: `'dev-secret-change-in-production'`). Must be removed for production.
9. **Engine logs from inside the domain layer** (`console.error` on invariant violation), which conflicts with the pure-function rule.

## Status after Week 1

- Gaps 1, 2, 5, 6, 8 and 9 are fixed. Learning is an event-counter state machine (`learning.ts`). Clicks and purchases are binomial draws and CPM is log-normal, all keyed by (campaign seed, stream, day) in `random.ts`. The A/B test was removed. Events are reversible modifiers (`events.ts`), and the dry run matches live play.
- Gap 7 (roles, batches, age) is Week 3 work. Gaps 3 and 4 (India D2C economics in the engine, attribution) are Week 2: the standalone break-even engine is in `src/domain/economics/`.
- Server-side decision validation, a public DTO for the browser, a campaign lifecycle state machine and replay were added (`campaign-dto.ts`, `lifecycle.ts`).

## Status after Milestone 2 (India D2C layer)

- `d2c.ts`: for briefs with `config.d2c`, each day's true orders are split COD/prepaid (seeded binomial), returned by mode × city-tier RTO, and turned into delivered orders and delivered contribution with the same cost terms as `src/domain/economics`. On average, contribution per order equals the break-even engine's CM (tested to 1%). Returns are booked on the order day (simplification).
- The platform reports a share of true orders: attribution factor × pixel health. Ads-dashboard KPIs (purchases, CPA, ROAS, CVR) use reported purchases; learning advances on reported purchases. Legacy briefs without `d2c` behave as before.
- New decisions: `ENABLE_CAPI` (attribution 0.95, learning penalties halved — teaching device), `PUSH_PREPAID` (5% or 10%: lower COD share, small CVR cost, discount on prepaid revenue), `SHIFT_TIER_MIX` (±15 points between metros/Tier 1 and Tier 2/3; changes CPM and RTO; resets learning).
- New events: festive CPM spike, pixel break, Tier 3 RTO surge (templates in `d2c.ts`).
- `CampaignDay.d2c` stores the store view; the command centre shows it next to the ads dashboard.

## Status after Week 3 (accounts, consent, tracking, retention)

- **Accounts.** `User.isAdult` is the only age data: the browser works out 18+ from the date of birth and sends `isAdult: true`; the server rejects anything else. Google sign-in (only when `GOOGLE_CLIENT_ID/SECRET` are set) creates accounts with `isAdult: false`; `requireAuthUser` returns 403 `AGE_REQUIRED` and the app layout sends them to `/confirm-age`. Under 18 deletes the account. A first Google sign-in on an existing email clears any password set before Google proved ownership. Roles: USER, TRAINER (anyone who creates a batch), ADMIN.
- **Batches.** `Batch` with a 6-character code (no look-alike characters) and `/join/[code]`. Trainers see totals only (members, runs completed, cases passed), never a roster.
- **Consent.** `alr_consent` cookie (version, analytics, ads, time), set in the browser by `ConsentManager`; every choice is also appended to `ConsentRecord` and, when signed in, stored on `User`. Ads measurement is offered only after ticking "I am 18 or older". GTM loads only after analytics consent (basic mode, consent defaults then update); the Pixel loads only after ads consent; Vercel Analytics only after analytics consent. Withdrawing reloads the page so no tags stay loaded. Bumping `CONSENT_VERSION` asks everyone again.
- **Event log.** `TrackingEvent` is the source of truth: 15 names in `src/lib/tracking/events.ts`, whitelisted parameters only (no personal data, scores are banded, no ₹ values). Server events are written inside the same transaction as the action (run start, each simulated day, run end, case start and submit, batch create and join). Browser events (demo, planner, share) go through `/api/events` only with consent. `id` is the `event_id` shared with GA4 (dataLayer) and Meta (Pixel `eventID` and Conversions API `event_id`).
- **Conversions API.** `DemoCompleted` and `CompleteRegistration` only, only for adults with ads consent, sent after the response with `after()`; result stored in `metaStatus`. Sends IP, user agent, fbp/fbc and a hashed id; no values. Week 4 moves sending to an outbox.
- **First touch.** `src/proxy.ts` saves UTM tags, invite code and referring host once in `alr_ft` (90 days, no identifiers); sign-up copies it to `User.firstTouch` and records `invite_accepted` when the code matches someone's invite.
- **Abuse limits.** `RateLimit` table (fixed windows, keyed by a hash of the IP or the user id) on sign-up, sign-in, consent, events, batch create/join/lookup, run create/replay, day advance and case attempts. Turnstile on sign-up when its keys are set.
- **Retention.** `src/domain/retention/`: India-time day keys (pure civil-date arithmetic), the practice streak (one free rest day per Monday–Sunday week, today never breaks it) and the case of the week (rotates in catalogue order from Monday 5 January 2026). Both show on the dashboard. The weekly email (`/api/cron/case-of-the-week`, Vercel cron Monday 09:00 IST) goes only to opted-in adults and only while `EMAIL_OUTREACH_ENABLED=true`; unsubscribe links are HMAC-signed and need a button press.
- **Privacy.** `/privacy` itemises data, purposes, basis, processors and retention, with grievance contact (`NEXT_PUBLIC_CONTACT_EMAIL`). `/settings` has cookie choices, the email opt-in, the invite link and account deletion (event and consent rows are kept without the user id).
- New env keys and setup outside the code: `docs/ENV-KEYS.md`.

## Status after Week 4 (automation and AI)

- **Outbox.** `OutboxMessage` rows are written in the same transaction as the change that needs them (`src/server/gtm/outbox.ts`). Delivery posts `{id, topic, createdAt, payload}` to n8n with `x-alr-signature` = hex HMAC-SHA256 of `timestamp.body`, `x-alr-timestamp` and `x-alr-delivery`. Messages are claimed before sending, retried with backoff (1, 2, 4 … minutes, capped at 6 h) and marked DEAD after 10 attempts; the admin page can requeue them. Delivery runs straight after the action (`after()`), and a daily cron catches the rest.
- **Contact sync.** `syncContact` sends only adults who opted in: HubSpot needs `consentContact` and either a score of 25+ or an organisation, under a 900-contact cap; Brevo needs `consentEmail`. Withdrawing consent or deleting the account queues `contact.delete`. Everything is off unless `AUTOMATIONS_ENABLED=true`.
- **Scoring.** `src/domain/gtm/score.ts`: segments first (educator champion, learner advocate, power learner), then capped points, mapped to the HubSpot `route` property. Weights are hypotheses checked by the admin page's top-20 versus random-20 review (`ScoreReview`). Activated = submitted a case or reached day 3 of a run.
- **Organisations.** `Organisation` holds AISHE institutes (imported with `scripts/import-aishe.ts`) and typed-in colleges or companies. Typed names are normalised and matched (exact, then token overlap ≥ 0.85; 0.6–0.85 goes to a review queue). New organisations are queued once for enrichment; n8n posts results back to a signed endpoint. Only organisation data is enriched.
- **AI debrief.** `src/server/ai/debrief-service.ts` calls `claude-haiku-5-5` with structured JSON output, thinking off at low effort, and only the run's computed facts. `src/domain/ai/fact-check.ts` extracts every number (₹, Indian grouping, L/Cr/K, %, ×) and number words, and passes a number only if a fact in the same unit rounds to it at the shown precision. One retry naming the failures, then the rule-based template. Caps: 5 a day per user, `AI_DEBRIEF_MONTHLY_CAP` a month. One stored explanation per run (`AiDebrief`), labelled as AI-written.
- **Admin metrics.** `/admin/metrics`: sign-ups and activation by first-touch source (paid needs a paid `utm_medium`), invites, ad spend entered by hand, paid and blended cost per activated user, tracking reconciliation (logged versus sent to Meta), outbox health, AI gate stats, the institute review queue and the scoring review.
- **n8n.** `n8n/build-workflows.mjs` generates `n8n/workflows/`; `n8n/Dockerfile` and `start.sh` load them into a self-starting server on Railway. Contact messages are answered only after Brevo and HubSpot accepted them, so a failure is retried by the outbox. Setup in `n8n/README.md`.

## Baseline health (Milestone 0)

- `npm test`: 2 files, 8 tests, all passing (`tests/unit/simulation/engine.test.ts`, `tests/unit/server/permissions.test.ts`).
- `npm run build`: passes (exit 0).
- `npm run lint`: **47 errors, 61 warnings**. Most errors are `@typescript-eslint/no-explicit-any` in `src/server/campaign-service.ts`. Warnings include unused imports there (`generateDaySummary`, `BUDGET_OPTIONS`, `EventOccurrence`) and an unused `lastSnapshot` variable in one test file.
