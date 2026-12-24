# Handoff: where the project stands (24 December 2026)

Read this first when you pick the project up in a new session or a different Claude account. It records what was built, what is live, what was decided and why, and what comes next. This repo is public, so there are no emails, keys or passwords here. The full conversation is in `private/chat-log.md`, on the owner's computer only.

## In one minute

- **Product:** a free, 18+, Meta-style paid-ads simulator on Indian D2C economics. Learners run 14-day campaigns and are scored on delivered profit after cash-on-delivery returns, not on ROAS. It is a solo portfolio project. The site stays up for good; only the automations and ads run for one launch month.
- **Live:** https://growthlab-phi.vercel.app (Vercel project `growthlab`), deployed from `main`. The redesign, the audit fixes and the livelier runs all went live on 24 December (`80ff8dd`).
- **Repo:** https://github.com/praneeth4265/Growthlab (public). Work happens on `asli-roas-lab`; `main` is moved forward to it.
- **State:** all four build weeks are done and live. 336 tests pass. There is one admin account (the owner).
- **Paused:** n8n on Railway, HubSpot and Brevo. Resume after 10 January 2027, from "Resume the automations" below.
- **Now:** UI redesign on the `ui-redesign` branch. See below.

## How the owner wants to work

- **Do everything for them.** They do not want to run commands. Ask only for what an account owner must do: signing in, accepting terms, pasting keys, paying.
- **Keep it simple.** Short steps, plain words, one thing at a time.
- **Never take keys in chat.** Use each tool's own browser sign-in (Vercel and GitHub already work this way). The owner pastes third-party keys into Vercel or Railway themselves.
- **Cost matters.** Prefer free. Show prices in rupees, and say what is exact and what is approximate.
- Say plainly when something was wrong or was not tested.

## What is built

| Week | Delivered |
|---|---|
| 1 | Engine integrity: seeded randomness, reversible events, learning-phase state machine, server-side validation, replay. Break-even engine for Indian D2C (GST, COD, RTO). |
| 2 | India D2C layer, 12 briefs, 10 diagnosis cases with a deterministic rubric, 7-day no-signup demo, `/break-even` planner, methodology page, share cards, skill map, personal bests. |
| 3 | 18+ accounts (only `isAdult` is stored), Google sign-in (off until keys exist), cookie choices (opened from "Cookie settings"; the arrival pop-up was removed on 24 December, extras stay off by default), privacy notice, account deletion, 15-event first-party log, Conversions API, rate limits, Turnstile (off until keys exist), batches, practice streak, case of the week. |
| 4 | Outbox to n8n, consent-based contact sync, lead scoring, organisation matching and enrichment, AI run explanation with a fact-check gate, `/admin/metrics`. |

Details: `docs/ARCHITECTURE.md` (one status section per week), `docs/ECONOMICS.md` (hand-worked numbers), `docs/BUILD-PLAN.md` (scope, retention design, wind-down), `docs/ENV-KEYS.md` (every setting), `CLAUDE.md` (project rules).

## Decisions already made (do not reopen without a reason)

- Keep Prisma with SQLite locally and Turso when hosted. No Supabase.
- Cut: leaderboard, educator rosters, retention cohort, Clay, public case walkthrough pages.
- **No next-step hints during a run.** Feedback says what changed and why, never what to do. The end-of-run debrief may explain.
- Learners can replay finished or abandoned campaigns. A finished run itself stays locked.
- Everything is free. No "certified" wording, no platform logos, every simulated number labelled as modelled.
- The AI uses **Claude Haiku 5.5** in the run explanation and in n8n. On 23 December something switched the files to Opus 5.6; the owner chose to go back to Haiku. The AI only rewords numbers the code computed.
- The Claude API key is added last, just before launch.
- HubSpot, Brevo and n8n are set up before launch, not after.
- n8n is hosted on Railway, not on n8n Cloud (about €24 a month).

## UI redesign (branch `ui-redesign`, live)

The owner asked to drop the old dark UI completely and rebuild it: 3D, physical, momentum when you click or flick things, designer quality.

- **Idea:** one in nine came back. The home page has nine 3D parcels you can flick; one is a return your ads still counted as a sale. One in nine is the fashion brand's modelled return rate (10.6%), and ₹248 is what one return costs it. Never use invented numbers here.
- **Look (owner's choice, 23 December):** light. Bone and paper grounds, bottle green for text and actions, vermilion for returns and money lost, with haldi yellow, celadon and blush in support. All tokens are at the top of `src/app/ui.css`. Anek Latin (Ek Type, an Indian foundry) for everything. No gradients, glows, glass, tracked capitals or emoji.
- **Done:** the home page (`src/app/page.tsx`, `src/app/home.css`, `src/components/home/`): parcel game (three.js, loaded after the text, with real buttons for keyboards and for devices without WebGL), live price breakdown, cylinder carousel of the ten cases, 14-day Diwali loss chart, brands with Hairline figures. New tokens in `globals.css` reskin every other page.
- **Done, second round:** shared colours, controls and app frame in `src/app/ui.css` (top bar instead of the sidebar). `/scenarios` is a spiral of twelve cut-paper posters (`src/components/spiral/`), modelled on the one at museumnachtenschede.nl: flat panels in CSS 3D, eight to a turn, driven by scroll or by throwing it sideways. The owner rejected an earlier version with cartons on a chute, so do not bring boxes back there. The numbers jump to a poster; reduced motion uses the numbers only. The campaign screen and the demo share one board (`src/components/run/`): a block per day, any metric in the chart, ads dashboard next to store, one decision a day. Also the briefing, `/play/[slug]`, `/campaigns` (My runs) and the public header.
- **Done, third round:** the report (`src/components/run/report.css`) and the diagnosis cases (`src/app/(app)/cases/`).
- **Done, fourth round (23 December, evening):**
  - **Pictures:** `public/art`, made in `studio/` (see its README). Five came from Canva; the other 22 from Google Flow (Nano Banana 3, 24 December), replacing 3D renders the owner disliked. The hero has no picture: a bone ground (the owner chose it over red on 24 December) with the Antigravity dots from React Bits (`components/home/antigravity.tsx`, MIT + Commons Clause), chosen by the owner. The mascot is Kabu, a courier pigeon.
  - **Home:** bone hero with kraft cartons (keep the cartons), headline "2× ROAS. Still losing money.", letters that swell under the cursor (`components/art/kinetic.tsx`), the daily five, a case carousel that turns by itself, brand cards with pictures. The line drawings (Hairline) are gone because the owner found them dull.
  - **Guests:** role `GUEST`, a real account without a name or email. Any two campaigns and two cases (`domain/retention/guest.ts`, enforced in `server/guest-service.ts`). Signing up turns the same row into the new account, so nothing is lost. Signing in to an account that already exists does not merge the guest's runs. The daily cron deletes guests who stay away for 30 days.
  - **Habit:** daily five (`domain/retention/daily.ts`), points, ranks and badges worked out from practice on record (`rewards.ts`), and a progress page (`/dashboard`) with streak, daily goal, road and badges.
  - **Rebuilt:** sign-in, sign-up, break-even planner, about. Settings, batches, glossary, custom campaign, admin, methodology and privacy are restyled by `src/app/doc.css` over their old markup.
- **Next:** a test on a real phone.
- **Astryx:** used for the confirm dialogs and segmented controls. Its stylesheet sets `--color-text-primary`, `--color-success` and others on `:root`; the last `:root` block in `ui.css` points them back at our colours, so keep it.
- **Tools installed:** skills `hallmark`, `unslop`, `hairline-adopt`, `hairline-create` in `~/.claude/skills`; packages `three`, `@react-three/fiber`, `@react-three/drei`, `@lucasmarkes/hairline`, `@astryxdesign/core`. 21st.dev needs the owner to add its plugin.
- Check pages with `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <files>`.

### Livelier runs (24 December, live)

- **Guess first.** Before each day the player says whether it will make or lose money (`run/guess-step.tsx`). This replaced the "are you sure" box. The guess is saved in `Decision.guess`; the one stored with day n is about day n + 1 (`domain/retention/calls.ts`). It earns no points and does not touch the score. Not asked in custom campaigns or on a paused day.
- **Parcels.** A new day lands as kraft boxes, the returned ones turn vermilion, then the money counts (`parcels.tsx`, `count-up.tsx`). At most 20 boxes; busy days say how many orders one box stands for.
- **Rewards at the top of the report** (`reward-strip.tsx`, `runReward` in `rewards.ts`): what this run added, a new rank, new badges. It plays once per run and browser. Flying parcels only for a new rank or badge.
- **Race your last run.** A replay shows the last finished run with the same seed as a dashed outline, and how far ahead or behind you are.
- **Calm rules, keep them:** one thing moves at a time, only after the player acts, never blocking the next click; charts do not animate when the metric changes; reduced motion shows the result at once. No sounds, lives, random prizes or daily confetti.
- `--ease` was only defined on the home page, so small transitions in the app never ran. It is now in `ui.css`.
- The live database has the new `Decision.guess` column. A signed-in run with guesses was tested on this computer only, not on the live site.
- Do not download many files from the live site with a script: Vercel's bot protection then answers 403 to scripts from that address for a while. Browsers still get in.
- **Ideas not built yet:** case answers one at a time; the flame and points ticking in the top bar.

### Mental models behind the habit loop

| Model | Where it is used |
|---|---|
| Activation energy, foot in the door | Play before any account; the daily five takes about a minute |
| Zero-price effect, reciprocity | Everything is free and useful before we ask for an email |
| Endowment effect | A guest's runs, points and streak move into their account |
| Goal gradient | Daily goal ring, rank bar, "closest badge", days left in a run |
| Zeigarnik effect | "Carry on" shows the unfinished run first; the road marks the next stop |
| Loss aversion, softened | The streak, with one free rest day a week and no warnings or guilt |
| Peak-end rule | Every run ends on points, streak and Kabu, not only the grade |
| Cobra effect, avoided | Replays do not pay twice, so points cannot be farmed |

Left out on purpose: hearts that run out, fake scarcity, invented user counts, and leaderboards (the owner cut those).

## Security and bug audit (24 December)

Every server route was read, and a copy of the site on this computer was attacked and played through (all 12 campaigns, all 10 cases, 1,800 random runs, 7,500 daily questions). The live site only got light, read-only checks.

**Fixed:** Next.js 16.2.12 to 16.5.3 and Prisma to 7.10.1 (known holes), 23 unused packages removed; a sign-in link that could send people to another site; sessions that outlived a deleted account or a removed admin role (`server/session-guard.ts` checks the cookie against the account on every request); guests could finish all ten cases instead of two; sign-in guessing limits, with emails hashed in the limiter; sign-up limits raised to 40 an hour and 100 guests a day per address, because a classroom shares one; easy and over-long passwords refused (`lib/password.ts`); security headers and a content security policy in `next.config.ts`; broken JSON answers 400; the run page returns to the top after each day; report, share and join-page faults; 404 and error pages; robots.txt, sitemap and page titles; names on the sliders.

**When you add an outside script, image host or iframe, add it to the policy in `next.config.ts`,** or the browser will block it without a visible error.

**Open, needs an email service (after 10 January):** confirming email addresses, and "forgot password". Until then a learner who forgets the password loses the account.

**Open, smaller:** the Turnstile bot check is off until its keys exist. Sign-up says when an email already has an account. `npm audit` still lists 8 high notices, all inside the Prisma command-line tool, which never runs on the site; the only fix offered is Prisma 8. Vercel still holds unused `PRISMA_DATABASE_URL`, `POSTGRES_URL` and `DATABASE_URL`. The weekly email stops at 300 people. Someone who hammers one email address can lock its sign-in for 15 minutes; people already signed in are not affected.

**Not tested:** Google sign-in, real emails, real phones, the AI explanation with a real key.

## Hosting and accounts

- **Vercel:** CLI signed in on the owner's computer (`npx vercel@latest whoami` to check). Functions run in Mumbai (`bom1`).
- **Turso:** free Starter plan, database `growthlab-db` in Mumbai, created through the Vercel integration and connected to Production and Preview. **Preview deployments share the live database.** It is not connected to Development on purpose, so local work cannot touch live data.
- **Settings in Vercel (Production):** `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`, `CRON_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`.
- **Not set, so these features are off:** `ANTHROPIC_API_KEY`, Turnstile, Google sign-in, GTM, Meta Pixel and Conversions API, Brevo, `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `AUTOMATIONS_ENABLED`, `EMAIL_OUTREACH_ENABLED`.
- An old, unused Prisma Postgres database (`prisma-postgres-blue-drum`) is still attached to the project. Harmless.
- **GitHub:** pushes work through Git Credential Manager. The `gh` CLI is not installed.

### Commands worth knowing

```bash
# Run something against the live database without seeing its credentials
npx vercel@latest env run -e production -- npx tsx scripts/push-turso.ts            # preview schema changes
npx vercel@latest env run -e production -- npx tsx scripts/push-turso.ts --apply    # apply them
```

`prisma db push` works only on the local file: Prisma's CLI rejects `libsql://` addresses. After a schema change, update Turso **before** pushing to `main`.

## Resume the automations (after 10 January)

The workflow is finished and tested in n8n 2.50.18 against fake HubSpot, Brevo, Firecrawl, Claude and People Data Labs servers. It covers upserts, deletions, outages, bad and old signatures, and both enrichment paths. It has never talked to the real services. Read `n8n/README.md` first.

1. **Railway sign-in** (owner). `npx @railway/cli login`, using GitHub, so that the account is verified; unverified trials have restricted outbound network access. A sign-in was opened on 23 December but never completed, so nothing exists on Railway. **The 30-day trial starts at sign-up**, so sign up close to launch.
2. **Deploy** from the `n8n/` folder: `railway init`, `railway up`, a volume at `/home/node/.n8n`, the variables in `n8n/README.md`, and a public domain on port 5678.
3. **Owner login in n8n** (owner), immediately after the domain exists and before any keys are added.
4. **HubSpot** (owner creates the free account and a service key; old-style private apps can no longer be created). Whether service keys work on a free account was not confirmed. The custom contact fields are created automatically at start-up.
5. **Brevo** (owner creates the free account, verifies a sender address, makes a list and an API key).
6. The owner pastes the keys into Railway's Variables.
7. **Vercel:** set `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET` (the same random value as `ALR_WEBHOOK_SECRET` on Railway) and `AUTOMATIONS_ENABLED=true`. For the weekly email also `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` and `EMAIL_OUTREACH_ENABLED=true`. Redeploy.
8. **Test:** tick "Can we contact you?" in Settings. `/admin/metrics` should show the outbox emptying, and the contact should appear in HubSpot. Untick it and check that the contact is deleted.

Hosting facts, checked 23 December 2026: n8n needs about 470 MB idle and 650–700 MB while starting (measured on Windows). Railway Free has 512 MB, too small. The Railway trial has 1 GB, stays on, needs no card, and lasts 30 days or $5 of usage. Hobby is from $5 a month.

## Other open items, in suggested order

1. **UI work** (in progress).
2. **Bot protection:** Cloudflare Turnstile keys. Sign-up is public without it.
3. **Name.** The site still says "GrowthLab". The owner paused naming on 23 December. Research is in `research_notes/Simulator brand name/` (local only); the final report was never written. Results of the screening:
   - **Pakka ROAS:** go. No one found using it; .com, .in and .app unregistered. The suggested pick.
   - **Delivered Profit:** go. Lowest risk of a clash, but descriptive.
   - **Ad Akhada:** caution. Memorable, but "Akhada" is crowded in education and has two spellings.
   - **Asli ROAS Lab:** caution. Several "ROAS Lab(s)" businesses exist. "Asli ROAS" avoids most of that.
   - **No:** Pakka Profit and Asli Munafa (existing YouTube channels), Ad Jasoos (sounds like an ad-spy tool), Rokda Lab (sounds like an earning scheme).
   - No official trademark search was done. IP India needs the owner's OTP: search classes 9, 35, 41 and 42.
4. **3–5 real people** trying the site on their phones.
5. **Analytics and Meta tracking** (GTM, GA4, Pixel, Conversions API) before any ad spend.
6. **Claude API key** and a monthly spend limit. The AI explanation has never made a live call; without a key it shows the rule-based text.
7. **AISHE college list:** the owner downloads the CSV, then `scripts/import-aishe.ts`.
8. **Launch:** ₹500 smoke test, then ₹3,000 a week on Meta and a ₹1,000 Google test. Tag ads with `utm_medium=paid_social` or `cpc`. Keep `docs/LAUNCH-LOG.md`.
9. **Packaging:** case study, README, two Looms.
10. **Wind-down** after the month: see `docs/BUILD-PLAN.md`.

## Known issues and traps

- 12 old lint errors remain (mostly `any` types and two set-state-in-effect errors in early pages). No new ones have been added.
- `/demo` keeps a finished demo in the browser, so it reopens on the result page.
- `.env.example` is ignored by git (`.env*`), and Claude is not allowed to read `.env` files here. `docs/ENV-KEYS.md` is the reliable list.
- After a Prisma schema change or an edit to `src/proxy.ts`, restart the dev server.
- In Git Bash, prefix commands that take URL paths with `MSYS_NO_PATHCONV=1`.
- The domain layer (`src/domain/`) may not use `new Date(`, `Date.now()` or `Math.random()`; a test enforces it.
- A first Google sign-in on an email that already has a password removes that password, on purpose (it blocks account pre-hijacking).
- Conversions API defaults to Graph API `v24.0`; check the current version before use.
- Legal wording in the privacy notice was not reviewed by a lawyer.

## Local-only files

These are on the owner's computer and not on GitHub: `private/chat-log.md` (the full conversation), `research_notes/`, `reports/`, `dev.db` (test accounts only) and `.env`. If you change computers, copy the whole project folder.
