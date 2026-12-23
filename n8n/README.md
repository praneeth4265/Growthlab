# n8n workflows (launch month)

n8n receives the app's signed outbox messages. It is the free replacement for Clay: AISHE matching happens in the app, and n8n enriches organisations (never people).

| Topic | What n8n does | Answer to the app |
|---|---|---|
| `contact.upsert` | Saves the contact in a Brevo list (`destinations.brevo`), then in HubSpot (`destinations.hubspot`). The app sends only people who opted in. | 200 after both accepted it |
| `contact.delete` | Deletes the contact in Brevo and HubSpot (consent withdrawn or account deleted). "Not found" counts as deleted. | 200 after both are done |
| `organisation.enrich` | Institute with a website: Firecrawl and Claude Haiku 5.5. Company with a website: People Data Labs. The result is signed and posted to `/api/integrations/n8n/enrichment`. | 202 at once |

Any failure answers 500 and the app's outbox tries again. Repeats are harmless.

## Files

- `build-workflows.mjs`: the source of the workflows. Edit it, then run `node n8n/build-workflows.mjs`. Do not edit the JSON.
- `workflows/`: generated. `outbox-router.json` is published at start; `hubspot-setup.json` creates the custom HubSpot contact fields and also runs at start.
- `start.sh`, `credentials.mjs`: load the keys (from environment variables) and workflows, then start n8n. Skipped when nothing changed.
- `Dockerfile`, `railway.json`: the server.

## Hosting: Railway

n8n 2.x needs about 470 MB idle and up to 700 MB while starting (measured), so Railway's Free plan (512 MB) is too small. The 30-day trial (1 GB, always on, no card) or Hobby (from $5 a month) works.

Run from this folder, so that only this folder is uploaded:

```bash
npx @railway/cli login
npx @railway/cli init --name growthlab-n8n
npx @railway/cli up
```

The service needs a volume at `/home/node/.n8n` and these variables:

| Variable | Value |
|---|---|
| `RAILWAY_RUN_UID` | `0` (so n8n can write to the volume) |
| `ALR_WEBHOOK_SECRET` | same random string as `N8N_WEBHOOK_SECRET` in the app |
| `ALR_APP_URL` | public URL of the app |
| `BREVO_LIST_ID`, `BREVO_API_KEY` | Brevo list number and API key |
| `HUBSPOT_TOKEN` | HubSpot service key. Scopes: contacts read and write, contact schemas read and write |
| `FIRECRAWL_API_KEY`, `ANTHROPIC_API_KEY`, `PDL_API_KEY` | optional, only for organisation enrichment |

Open the public address and create the owner login **before** adding any keys, so nobody else can claim the server.

In the app set `N8N_WEBHOOK_URL` (`https://<n8n address>/webhook/asli-roas-lab-outbox`), `N8N_WEBHOOK_SECRET` and `AUTOMATIONS_ENABLED=true`, then redeploy.

Deals are created by hand in HubSpot's default pipeline after the top-20 review on the admin page, using the contact's `route`.

## Switching off after the launch month

Set `AUTOMATIONS_ENABLED=false` in the app, delete the HubSpot and Brevo contacts, then delete the Railway project. The app keeps working.
