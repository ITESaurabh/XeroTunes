// node --test: the cover grid on the genre and year headers.
import assert from 'node:assert';
import { test } from 'node:test';
import { pickCovers } from './misc.ts';

test('one cover per album, in list order, up to the limit', () => {
  const songs = [
    { AlbumId: 1, AlbumArt: 'a1.jpg' },
    { AlbumId: 1, AlbumArt: 'a1-track2.jpg' },
    { AlbumId: 2, AlbumArt: 'a2.jpg' },
    { AlbumId: 3 },
    { AlbumId: 3, AlbumArt: '' },
    { AlbumId: 4, AlbumArt: 'a4.jpg' },
    { AlbumId: 5, AlbumArt: 'a5.jpg' },
  ];
  assert.deepEqual(pickCovers(songs, 4), ['a1.jpg', 'a2.jpg', 'a4.jpg', 'a5.jpg']);
  assert.deepEqual(pickCovers(songs, 2), ['a1.jpg', 'a2.jpg']);
});

test('songs with no album fall back to the path itself', () => {
  const songs = [{ AlbumArt: 'x.jpg' }, { AlbumArt: 'x.jpg' }, { AlbumArt: 'y.jpg' }];
  assert.deepEqual(pickCovers(songs, 4), ['x.jpg', 'y.jpg']);
  assert.deepEqual(pickCovers([], 4), []);
});
