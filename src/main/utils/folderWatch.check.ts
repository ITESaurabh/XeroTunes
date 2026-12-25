// node --test: real watches on a temp folder, with a short quiet period.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { watchFolders } from './folderWatch.ts';

const DELAY = 100;
const settle = () => new Promise(r => setTimeout(r, DELAY * 6));

test('folder watching', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'xt-watch-'));
  const music = path.join(root, 'Music');
  fs.mkdirSync(music);
  let calls = 0;
  const watch = (uris: string[]) => watchFolders(uris, () => calls++, DELAY);

  try {
    watch([music]);
    await settle();
    assert.strictEqual(calls, 0, 'arming an online folder is not a change');

    fs.writeFileSync(path.join(music, 'Song A.mp3'), 'a');
    fs.writeFileSync(path.join(music, 'Song B.flac'), 'b');
    await settle();
    assert.strictEqual(calls, 1, 'a burst of audio files is one change');

    fs.writeFileSync(path.join(music, 'Song A.lrc'), '[00:00.00]');
    fs.writeFileSync(path.join(music, 'cover.jpg'), 'c');
    await settle();
    assert.strictEqual(calls, 1, 'lyrics and covers are not');

    fs.mkdirSync(path.join(music, 'Test Artist'));
    await settle();
    assert.strictEqual(calls, 2, 'a new folder is');

    fs.writeFileSync(path.join(music, 'Test Artist', 'Song C.m4a'), 'c');
    await settle();
    assert.strictEqual(calls, 3, 'so is a file inside a subfolder');

    fs.writeFileSync(path.join(music, 'Test Artist', 'Song C.lrc'), '[00:00.00]');
    await settle();
    assert.strictEqual(calls, 3, 'but not lyrics saved inside one');

    const away = path.join(root, 'Unplugged');
    watch([music, away]);
    await settle();
    assert.strictEqual(calls, 3, 'an unreadable folder is skipped quietly');

    fs.mkdirSync(away);
    watch([music, away]);
    await settle();
    assert.strictEqual(calls, 4, 'a folder coming back is a change');

    let expected = 4;
    // A macOS eject: the folder vanishes with no error. Elsewhere it errors, or the move is refused.
    if (process.platform === 'darwin') {
      const parked = path.join(root, 'Parked');
      fs.renameSync(away, parked);
      await settle();
      assert.strictEqual(calls, 5, 'a folder going away is a change');
      fs.renameSync(parked, away);
      watch([music, away]);
      await settle();
      assert.strictEqual(calls, 6, 'so is it coming back, though no error said it went');
      expected = 6;
    }

    watch([]);
    fs.writeFileSync(path.join(music, 'Song D.mp3'), 'd');
    await settle();
    assert.strictEqual(calls, expected, 'turning watching off closes every watch');
  } finally {
    watch([]);
    fs.rmSync(root, { recursive: true, force: true });
  }
});
