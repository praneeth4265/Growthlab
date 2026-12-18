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

## Baseline health (Milestone 0)

- `npm test`: 2 files, 8 tests, all passing (`tests/unit/simulation/engine.test.ts`, `tests/unit/server/permissions.test.ts`).
- `npm run build`: passes (exit 0).
- `npm run lint`: **47 errors, 61 warnings**. Most errors are `@typescript-eslint/no-explicit-any` in `src/server/campaign-service.ts`. Warnings include unused imports there (`generateDaySummary`, `BUDGET_OPTIONS`, `EventOccurrence`) and an unused `lastSnapshot` variable in one test file.
