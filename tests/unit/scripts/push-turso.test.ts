import { describe, it, expect } from 'vitest';
import { dataLossReasons, readWarnings, splitSql } from '../../../scripts/push-turso';

const REBUILD = `/*
  Warnings:

  - A unique constraint covering the columns \`[inviteCode]\` on the table \`User\` will be added. If there are existing duplicate values, this will fail.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "password" TEXT
);
INSERT INTO "new_User" ("id", "password") SELECT "id", "password" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
PRAGMA foreign_keys=ON;
`;

describe('Turso schema push', () => {
  it('splits statements and leaves out comments and PRAGMAs', () => {
    const s = splitSql(REBUILD);
    expect(s).toHaveLength(4);
    expect(s[0]).toMatch(/^CREATE TABLE "new_User"/);
    expect(s.join()).not.toMatch(/PRAGMA|Warnings/);
    expect(splitSql('-- This is an empty migration.')).toEqual([]);
  });

  it('does not treat a table rebuild or a new unique index as data loss', () => {
    expect(readWarnings(REBUILD)).toHaveLength(1);
    expect(dataLossReasons(REBUILD)).toEqual([]);
  });

  it('flags dropped tables and columns', () => {
    expect(dataLossReasons('DROP TABLE "Campaign";')).toEqual(['Table Campaign would be deleted.']);
    const column = '/*\n  Warnings:\n\n  - You are about to drop the column `name` on the `User` table. All the data in the column will be lost.\n\n*/\nALTER TABLE "User" DROP COLUMN "name";';
    expect(dataLossReasons(column)).toHaveLength(1);
  });
});
