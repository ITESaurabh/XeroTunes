// node --test: only entries with no song in the library count as unlinked.
import assert from 'node:assert';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { RELINK_LISTEN, UNLINKED_LISTEN } from './unlinkedListens.ts';

function library() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE Track (Id INTEGER PRIMARY KEY, Title TEXT);
    CREATE TABLE PlayHistory (Id INTEGER PRIMARY KEY, TrackId INTEGER, Title TEXT, StartedAt BIGINT);
    INSERT INTO Track VALUES (1, 'Song A'), (9, 'Song B');
    INSERT INTO PlayHistory (TrackId, Title, StartedAt) VALUES
      (1, 'Song A', 100), (2, 'Song B', 200), (NULL, 'Song C', 300);
  `);
  const titles = (where: string) =>
    db
      .prepare(`SELECT Title FROM PlayHistory WHERE ${where} ORDER BY StartedAt`)
      .all()
      .map(r => r.Title);
  return { db, titles };
}

test('removing unlinked entries keeps the ones in the library', () => {
  const { db, titles } = library();
  assert.deepStrictEqual(titles(UNLINKED_LISTEN), ['Song B', 'Song C']);
  db.exec(`DELETE FROM PlayHistory WHERE ${UNLINKED_LISTEN}`);
  assert.deepStrictEqual(titles('1'), ['Song A']);
});

test('relinking fixes a removed and re-added song, and leaves a live link alone', () => {
  const { db, titles } = library();
  const relink = db.prepare(RELINK_LISTEN);
  assert.strictEqual(relink.run(9, 200, 'Song B').changes, 1);
  assert.strictEqual(relink.run(9, 200, 'Song B').changes, 0);
  assert.strictEqual(relink.run(9, 100, 'Song A').changes, 0);
  assert.deepStrictEqual(titles(UNLINKED_LISTEN), ['Song C']);
});
