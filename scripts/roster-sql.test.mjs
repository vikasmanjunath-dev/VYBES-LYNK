import { describe, expect, it } from 'vitest';
import { rosterSql } from './roster-sql.mjs';

// sample values are made-up USN patterns only
describe('rosterSql', () => {
  it('reads spreadsheet exports: BOM, quoted cells, CRLF', () => {
    const r = rosterSql('﻿"USN","Email"\r\n"1DT22CS001","a@college.edu"\r\n1DT22CS002,\r\n', 'b1');
    expect(r.rows).toBe(2);
    expect(r.statements[0]).toContain('[{"usn":"1DT22CS001","email":"a@college.edu"},{"usn":"1DT22CS002"}]');
  });
  it('a quote in a cell or batch name cannot end the SQL string', () => {
    const r = rosterSql("usn\n1'); drop table x;--\n", "o'batch");
    expect(r.statements[0]).toContain("1''); drop table x;--");
    expect(r.statements[0]).toContain("'o''batch'");
  });
  it('refuses a file without a usn column', () => expect(rosterSql('name\nx\n', 'b')).toBeNull());
  it('splits large rosters', () => expect(rosterSql(`usn\n${'1DT22CS001\n'.repeat(4001)}`, 'b').statements).toHaveLength(3));
  it('keeps columns in place when a quoted cell holds a comma', () => {
    const r = rosterSql('name,usn,email\n"Rao, Asha",1DT22CS009,a@college.edu\n', 'b');
    expect(r.statements[0]).toContain('[{"usn":"1DT22CS009","email":"a@college.edu"}]');
  });
});
