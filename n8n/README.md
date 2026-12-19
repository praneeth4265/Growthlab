# n8n workflows (launch month)

One workflow, `asli-roas-lab-outbox.workflow.json`, receives the app's signed outbox messages and does three jobs.
It is the free replacement for Clay: AISHE matching happens in the app, and n8n enriches organisations (never people).

| Topic | What n8n does |
|---|---|
| `contact.upsert` | Upserts the contact in HubSpot (only if `destinations.hubspot`) and in a Brevo list (only if `destinations.brevo`). The app sends only people who opted in. |
| `contact.delete` | GDPR-deletes the contact in HubSpot and deletes it in Brevo (consent withdrawn or account deleted). |
| `organisation.enrich` | Institute with a website: Firecrawl scrapes the site (free: 1,000 pages a month) and Claude Haiku 5.5 extracts programmes, placement cell, size band and city as JSON. Company with a website: People Data Labs company enrich (free: 100 a month). The result is signed and posted to `/api/integrations/n8n/enrichment`. Each organisation is enriched once. |

## Setup

1. Set `ALR_WEBHOOK_SECRET`, `ALR_APP_URL`, `BREVO_LIST_ID` and `N8N_PUBLIC_URL`, then `docker compose up -d`.
2. Import the workflow. Create four "Header Auth" credentials and select them on the HTTP nodes:
   - HubSpot: `Authorization: Bearer <token>` (a HubSpot app on the new developer platform; legacy private apps closed in October 2026). Scopes: contacts read/write and GDPR delete.
   - Brevo: `api-key: <key>`.
   - Firecrawl: `Authorization: Bearer <key>`.
   - Anthropic: `x-api-key: <key>`.
   - People Data Labs: `X-Api-Key: <key>`.
3. In HubSpot, create contact properties `route` (dropdown: institute_partnership, content_collab, power_learner, recruiter_referral), `alr_score` (number), `alr_score_band`, `alr_segments`, `alr_org_kind` (text) and `alr_contact_consent` (checkbox).
4. In the app set `N8N_WEBHOOK_URL` (the production webhook URL n8n shows), `N8N_WEBHOOK_SECRET` and `AUTOMATIONS_ENABLED=true`.
5. Activate the workflow. Check: the admin "Launch metrics" page shows the outbox emptying.

Deals are created by hand in HubSpot's default pipeline after the top-20 review on the admin page, using the contact's `route`. This keeps the CRM to people worth a personal message.

Endpoints and request shapes were written from the vendors' public API docs. Firecrawl's `/v2/scrape` and the HubSpot scopes should be checked against the current docs when you set up credentials.

## Switching off after the launch month

Set `AUTOMATIONS_ENABLED=false` in the app, deactivate the workflow, delete the HubSpot and Brevo contacts, and stop the container. The app keeps working; the AI debrief falls back to the rule-based text when credit or the monthly cap runs out.
