/**
 * Bring the hosted Turso database in line with prisma/schema.prisma.
 * (`prisma db push` cannot do this: Prisma's CLI does not accept libsql:// URLs.)
 *
 *   npm run db:push:turso              show the changes, change nothing
 *   npm run db:push:turso -- --apply   apply them
 *
 * Needs TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Changes that would delete data
 * are refused unless --accept-data-loss is added. Everything runs in one
 * transaction with foreign keys off, so rebuilding a table cannot cascade.
 */
import 'dotenv/config';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import { createClient, type Client } from '@libsql/client';

/** Split Prisma's SQL script into statements, dropping comments and PRAGMAs (migrate() sets its own). */
export function splitSql(script: string): string[] {
  return script
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter(line => !line.trimStart().startsWith('--'))
    .join('\n')
    .split(/;\s*(?:\n|$)/)
    .map(s => s.trim())
    .filter(s => s && !/^PRAGMA\b/i.test(s));
}

/** Warnings Prisma writes at the top of a script. */
export function readWarnings(script: string): string[] {
  const block = /\/\*\s*Warnings:([\s\S]*?)\*\//.exec(script)?.[1] ?? '';
  return block.split('\n').map(l => l.trim()).filter(l => l.startsWith('- ')).map(l => l.slice(2));
}

/** Reasons the changes would delete data. Rebuilding a table (copy, drop, rename) is not one. */
export function dataLossReasons(script: string): string[] {
  const reasons = readWarnings(script).filter(w => /\b(drop|lost|lose)\b/i.test(w));
  const statements = splitSql(script);
  for (const s of statements) {
    const dropped = /^DROP TABLE (?:IF EXISTS )?"?(\w+)"?$/i.exec(s)?.[1];
    if (!dropped) continue;
    const rebuilt = statements.some(r => new RegExp(`^ALTER TABLE "?new_${dropped}"? RENAME TO "?${dropped}"?$`, 'i').test(r));
    if (!rebuilt && !reasons.some(r => r.includes(`\`${dropped}\``))) reasons.push(`Table ${dropped} would be deleted.`);
  }
  return reasons;
}

const USER_OBJECTS = `sql IS NOT NULL AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'
  AND name NOT LIKE '\\_litestream%' ESCAPE '\\' AND name NOT LIKE 'libsql\\_%' ESCAPE '\\'`;

/** Copy the live structure (no rows) into a local file that Prisma can read. */
async function copyStructure(client: Client, file: string) {
  const { rows } = await client.execute(
    `SELECT sql FROM sqlite_master WHERE type IN ('table', 'index') AND ${USER_OBJECTS} ORDER BY type = 'index', rowid`,
  );
  const db = new Database(file);
  try {
    for (const r of rows) db.exec(String(r.sql));
  } finally {
    db.close();
  }
}

function diffAgainstSchema(file: string): string {
  return execFileSync(
    process.execPath,
    [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'diff', '--from-config-datasource', '--to-schema', 'prisma/schema.prisma', '--script'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      env: { ...process.env, TURSO_DATABASE_URL: '', TURSO_AUTH_TOKEN: '', DATABASE_URL: `file:${file.replace(/\\/g, '/')}` },
    },
  );
}

async function countRows(client: Client): Promise<Map<string, number>> {
  const { rows } = await client.execute(`SELECT name FROM sqlite_master WHERE type = 'table' AND ${USER_OBJECTS}`);
  const counts = new Map<string, number>();
  for (const r of rows) {
    const name = String(r.name);
    const c = await client.execute(`SELECT COUNT(*) AS n FROM "${name}"`);
    counts.set(name, Number(c.rows[0].n));
  }
  return counts;
}

async function main() {
  const apply = process.argv.includes('--apply');
  const acceptLoss = process.argv.includes('--accept-data-loss');
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in this terminal first. See the README.');
  if (!url.startsWith('file:') && !process.env.TURSO_AUTH_TOKEN) throw new Error('TURSO_AUTH_TOKEN is not set in this terminal.');

  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  const dir = mkdtempSync(path.join(tmpdir(), 'turso-push-'));
  const copy = path.join(dir, 'structure.db');
  try {
    console.log(`Database: ${url.startsWith('file:') ? url : new URL(url).host}`);
    await copyStructure(client, copy);
    const script = diffAgainstSchema(copy);
    const statements = splitSql(script);
    if (statements.length === 0) {
      console.log('Already up to date. Nothing to change.');
      return;
    }

    console.log(`\n${script.trim()}\n\n${statements.length} statements.`);
    const loss = dataLossReasons(script);
    if (loss.length > 0) {
      console.log(`\nWARNING: this would delete data:\n${loss.map(r => `  - ${r}`).join('\n')}`);
      if (!acceptLoss) throw new Error('Stopped, nothing was changed. Back up first, then add --accept-data-loss if you really want this.');
    }

    // Rehearse on the empty copy, and check it ends up matching the schema.
    const rehearsal = createClient({ url: `file:${copy.replace(/\\/g, '/')}` });
    try {
      await rehearsal.migrate(statements);
    } finally {
      rehearsal.close();
    }
    if (splitSql(diffAgainstSchema(copy)).length > 0) throw new Error('The rehearsal did not match the schema. Nothing was changed.');
    console.log('Rehearsal on an empty copy: passed.');

    if (!apply) {
      console.log('\nPreview only: nothing was changed. To apply: npm run db:push:turso -- --apply');
      return;
    }

    const before = await countRows(client);
    await client.migrate(statements);
    const after = await countRows(client);
    const broken = await client.execute('PRAGMA foreign_key_check');
    const fewer = [...before].filter(([t, n]) => (after.get(t) ?? 0) < n);
    console.log('\nRows after the update:');
    for (const [t, n] of [...after].sort()) console.log(`  ${t}: ${n}${before.has(t) ? ` (was ${before.get(t)})` : ' (new table)'}`);
    if (!acceptLoss && fewer.length > 0) throw new Error(`Fewer rows than before in: ${fewer.map(([t]) => t).join(', ')}. Restore from a Turso backup before going live.`);
    if (broken.rows.length > 0) throw new Error(`${broken.rows.length} rows point to records that do not exist. Check before going live.`);
    console.log('\nDone. The database matches the schema.');
  } finally {
    client.close();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Windows can hold the file for a moment; it has no rows in it.
    }
  }
}

if (process.argv[1]?.includes('push-turso')) {
  main().catch(e => {
    console.error(`\n${(e as Error).message}`);
    process.exitCode = 1;
  });
}
