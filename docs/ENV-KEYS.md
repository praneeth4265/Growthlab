# Environment keys added in Week 3

Copy these into `.env.example` (empty values) and set real values in `.env.local` and on Vercel.
Every integration is off until its keys are set, so the app runs locally with none of them.

```bash
# ── Site ─────────────────────────────────────────────────────────────────────
# Public URL, used for share images and links in emails. Example: https://your-domain
NEXT_PUBLIC_APP_URL=
# Contact address shown in the privacy notice for questions and grievances (reply within 30 days)
NEXT_PUBLIC_CONTACT_EMAIL=

# ── Google sign-in (optional; the button only shows when both are set) ───────
# Google Cloud console → APIs & Services → Credentials → OAuth client (Web).
# Authorised redirect URI: <NEXT_PUBLIC_APP_URL>/api/auth/callback/google
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# ── Cloudflare Turnstile on sign-up (optional; skipped when unset) ───────────
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# ── Google Tag Manager (loaded only after analytics consent) ─────────────────
# Configure GA4 inside GTM; send event_id as an event-scoped custom dimension.
NEXT_PUBLIC_GTM_ID=

# ── Meta Pixel + Conversions API (only for adults who allow ads measurement) ─
NEXT_PUBLIC_META_PIXEL_ID=
# Server-side copy of the pixel id (falls back to NEXT_PUBLIC_META_PIXEL_ID)
META_PIXEL_ID=
# Events Manager → Settings → Conversions API → Generate access token. Server only.
META_CAPI_ACCESS_TOKEN=
# Graph API version for the Conversions API endpoint. Check the current version in Meta's docs.
META_GRAPH_API_VERSION=v24.0
# Events Manager → Test events code. Set while testing, REMOVE in production.
META_TEST_EVENT_CODE=

# ── Weekly case email via Brevo (only to adults who opted in) ────────────────
BREVO_API_KEY=
# A sender address verified in Brevo
BREVO_SENDER_EMAIL=
BREVO_SENDER_NAME=Asli ROAS Lab
# "true" only while email outreach runs; anything else sends nothing
EMAIL_OUTREACH_ENABLED=false
# Random string. Vercel cron sends it as "Authorization: Bearer <CRON_SECRET>".
CRON_SECRET=
```

## Setup outside the code

- **Turso:** run `npm run db:push:turso`, then again with `-- --apply` (see the README). Week 3 adds `Batch`, `TrackingEvent`, `ConsentRecord`, `RateLimit` and new `User` columns (`password` is now optional).
- **Vercel cron:** `vercel.json` runs `/api/cron/case-of-the-week` every Monday at 03:30 UTC (09:00 IST). Set `CRON_SECRET` first.
- **Vercel firewall:** Hobby allows one WAF rate-limit rule. Suggested: limit `POST /api/auth/*` to 20 requests per minute per IP. The app also enforces its own limits in the database.
- **GA4 → BigQuery:** in GA4 Admin → BigQuery links, link a BigQuery sandbox project with daily export. Sandbox tables expire after 60 days; the first-party `TrackingEvent` table stays the source of truth.
- **Meta:** verify deduplication in Events Manager with `META_TEST_EVENT_CODE` set: the Pixel and the Conversions API should show the same event once ("Deduplicated").

# Environment keys added in Week 4

```bash
# ── Automations (launch month only) ──────────────────────────────────────────
# "true" turns on contact sync to HubSpot/Brevo through n8n. Anything else: nothing is queued.
AUTOMATIONS_ENABLED=false
# n8n production webhook URL for the outbox router workflow
N8N_WEBHOOK_URL=
# Long random string, shared with n8n (ALR_WEBHOOK_SECRET there). Signs both directions.
N8N_WEBHOOK_SECRET=
# Stop adding new HubSpot contacts at this many (HubSpot Free allows 1,000)
HUBSPOT_CONTACT_CAP=900

# ── AI debrief (Claude Haiku 5.5) ────────────────────────────────────────────
# Without it, finished runs get the rule-based explanation. Also set a monthly spend limit in the Claude Console.
ANTHROPIC_API_KEY=
# Most AI debriefs per calendar month across all users (the template is used after that)
AI_DEBRIEF_MONTHLY_CAP=1000
```

- **Vercel cron:** `vercel.json` also runs `/api/cron/outbox` daily at 01:00 UTC as a safety net (Hobby crons run at most once a day). Messages are normally delivered straight after the action that created them.
- **AISHE list:** download the colleges CSV from the AISHE dashboard or AIKosh, then `npx tsx scripts/import-aishe.ts path/to/file.csv` (against Turso, set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` first).
- **n8n:** see `n8n/README.md`.
