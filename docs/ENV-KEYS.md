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

- **Turso:** run `npm run db:push` against Turso. Week 3 adds `Batch`, `TrackingEvent`, `ConsentRecord`, `RateLimit` and new `User` columns (`password` is now optional).
- **Vercel cron:** `vercel.json` runs `/api/cron/case-of-the-week` every Monday at 03:30 UTC (09:00 IST). Set `CRON_SECRET` first.
- **Vercel firewall:** Hobby allows one WAF rate-limit rule. Suggested: limit `POST /api/auth/*` to 20 requests per minute per IP. The app also enforces its own limits in the database.
- **GA4 → BigQuery:** in GA4 Admin → BigQuery links, link a BigQuery sandbox project with daily export. Sandbox tables expire after 60 days; the first-party `TrackingEvent` table stays the source of truth.
- **Meta:** verify deduplication in Events Manager with `META_TEST_EVENT_CODE` set: the Pixel and the Conversions API should show the same event once ("Deduplicated").
