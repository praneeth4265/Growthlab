/**
 * Import the AISHE colleges list (open government data) into Organisation.
 *
 *   npx tsx scripts/import-aishe.ts path/to/aishe.csv
 *
 * Download the CSV yourself from the AISHE dashboard or AIKosh. Columns are
 * found by name (case-insensitive): AISHE code, name, state, district and,
 * if present, website. Re-running updates names and keeps user links.
 */
import { readFileSync } from 'fs';
import { prisma } from '../src/server/db';
import { normalizeOrgName } from '../src/domain/gtm/org-match';

/** Minimal CSV parser: quoted fields, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(f => f.trim() !== '')) rows.push(row);
  return rows;
}

function findColumn(headers: string[], ...needles: string[]): number {
  const h = headers.map(x => x.trim().toLowerCase());
  for (const n of needles) {
    const i = h.findIndex(x => x.includes(n));
    if (i >= 0) return i;
  }
  return -1;
}

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: npx tsx scripts/import-aishe.ts path/to/aishe.csv');
  const [headers, ...rows] = parseCsv(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const col = {
    code: findColumn(headers, 'aishe code', 'aishe_code', 'aishecode', 'code'),
    name: findColumn(headers, 'college name', 'institution name', 'name'),
    state: findColumn(headers, 'state'),
    district: findColumn(headers, 'district'),
    website: findColumn(headers, 'website', 'url'),
  };
  if (col.code < 0 || col.name < 0) throw new Error(`Could not find the AISHE code and name columns in: ${headers.join(', ')}`);

  let done = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    await prisma.$transaction(chunk.flatMap(r => {
      const code = r[col.code]?.trim();
      const name = r[col.name]?.trim().replace(/\s+/g, ' ');
      if (!code || !name) return [];
      const data = {
        kind: 'INSTITUTE', name, normalizedName: normalizeOrgName(name),
        state: col.state >= 0 ? r[col.state]?.trim() || null : null,
        district: col.district >= 0 ? r[col.district]?.trim() || null : null,
        website: col.website >= 0 ? r[col.website]?.trim() || null : null,
        source: 'AISHE', matchStatus: 'MATCHED',
      };
      return [prisma.organisation.upsert({ where: { aisheCode: code }, create: { ...data, aisheCode: code }, update: data })];
    }));
    done += chunk.length;
    console.log(`Imported ${done} of ${rows.length}`);
  }
}

if (process.argv[1]?.includes('import-aishe')) {
  main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
}
