@AGENTS.md

## Project notes

**Start here:** `docs/HANDOFF.md` has the current state, past decisions, how the owner likes to work, and what comes next. Keep it up to date.

### Stack
- Next.js 16.2, React 19.2, Prisma 7.9 (SQLite locally via better-sqlite3; Turso/libSQL in production via @prisma/adapter-libsql), next-auth v4 (credentials), Zod 4, Recharts 3, Tailwind 4, Vitest 4.
- Read `node_modules/next/dist/docs/` before writing Next.js code. Check Prisma 7 and Zod 4 types or docs when unsure. Do not guess APIs.
- Architecture baseline: `docs/ARCHITECTURE.md`.

### Ground rules
- Keep Prisma with SQLite/Turso. No Supabase or other database migration.
- The domain engine in `src/domain/simulation/` is pure and deterministic. No I/O, `Date.now()`, or `Math.random()`. Randomness goes through the seeded PRNG.
- Test-first for domain logic. Formulas and state machines get Vitest tests with hand-worked numbers before the UI uses them.
- Never commit secrets. Every new env key goes in `.env.example` with a comment.
- Git: work on branch `asli-roas-lab`. Commit at the end of each milestone. Do not push unless asked.

### Product rules
- Everything is free. No paid tiers, pricing pages, upgrade buttons or fake doors.
- Users must be 18+. Store only an `isAdult` boolean, never date of birth.
- No "certified" badges and no implication of Google or Meta accreditation. Use "completion record".
- No Meta, Facebook, Instagram, Google or Shopify logos or marks in product name, UI chrome or share images. "Meta-style" in explanatory text is fine.
- Every simulated metric is labelled "Modelled. Seeded from public benchmarks" with a sources link.
- No LLM grading. Cases are scored with a deterministic rubric. No real ad-auction agent simulation.
- Code computes every number. AI text only explains numbers it is given and must pass a fact-check gate.

### Commands
- Tests: `npm test` (single run), `npm run test:watch` (watch mode).
- Lint: `npm run lint`. Build: `npm run build` (runs `prisma generate` first).
- Database: `npm run db:push` (local only), `npm run db:push:turso` (hosted; preview, then `-- --apply`), `npm run db:seed`.
