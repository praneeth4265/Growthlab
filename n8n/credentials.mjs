/**
 * Writes an n8n credentials file from environment variables, for start.sh.
 * A missing key becomes a placeholder: the workflow still loads, and only the
 * steps that need that key fail.
 */
import { writeFileSync } from 'fs';

const CREDENTIALS = [
  ['alrHubspot000001', 'HubSpot', 'Authorization', 'HUBSPOT_TOKEN', 'Bearer '],
  ['alrBrevo00000001', 'Brevo', 'api-key', 'BREVO_API_KEY', ''],
  ['alrFirecrawl0001', 'Firecrawl', 'Authorization', 'FIRECRAWL_API_KEY', 'Bearer '],
  ['alrAnthropic0001', 'Anthropic', 'x-api-key', 'ANTHROPIC_API_KEY', ''],
  ['alrPdl0000000001', 'People Data Labs', 'X-Api-Key', 'PDL_API_KEY', ''],
];

const out = CREDENTIALS.map(([id, name, header, env, prefix]) => {
  const key = process.env[env]?.trim();
  console.log(`${name}: ${key ? 'key set' : 'no key yet'}`);
  return { id, name, type: 'httpHeaderAuth', data: { name: header, value: prefix + (key || 'not-set') } };
});
writeFileSync(process.argv[2], JSON.stringify(out), { mode: 0o600 });
