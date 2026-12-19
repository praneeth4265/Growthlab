import { describe, it, expect } from 'vitest';
import { parseCsv } from '../../../scripts/import-aishe';

describe('AISHE CSV parser', () => {
  it('handles quotes, commas and newlines inside fields', () => {
    const csv = 'AISHE Code,College Name,State\r\nC-1,"Govt. College, Pune",Maharashtra\nC-2,"The ""New"" Institute\nof Tech",Delhi\n';
    expect(parseCsv(csv)).toEqual([
      ['AISHE Code', 'College Name', 'State'],
      ['C-1', 'Govt. College, Pune', 'Maharashtra'],
      ['C-2', 'The "New" Institute\nof Tech', 'Delhi'],
    ]);
  });
});
