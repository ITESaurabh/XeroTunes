import fs from 'fs';
import path from 'path';
import { app, dialog, ipcMain, shell, type BrowserWindow } from 'electron';
import db from '../db';
import { isPrivate, setPrivate } from '../modules/privateMode';
import { clearPresence } from '../modules/DiscordPresence';
import { localDate } from '../utils/misc';
import { formatScrobblerLog, parseScrobblerLog } from '../utils/scrobblerLog';
import { UNLINKED_LISTEN } from '../utils/unlinkedListens';

// ponytail: the view gets the newest 5,000 listens; page the query if someone keeps years of them.
const VIEW_LIMIT = 5000;

interface Listen {
  trackId?: unknown;
  title?: unknown;
  artist?: unknown;
  album?: unknown;
  duration?: unknown;
  startedAt?: unknown;
  skipped?: unknown;
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const DAY = 24 * 60 * 60 * 1000;

export function registerHistoryIpc(
  mainWin: BrowserWindow,
  settings: () => { enabled: boolean; keepDays: number }
): void {
  const send = (channel: string, payload: unknown) => {
    if (!mainWin.isDestroyed()) mainWin.webContents.send(channel, payload);
  };
  const prune = () => {
    const days = settings().keepDays;
    if (days > 0)
      db.prepare('DELETE FROM PlayHistory WHERE StartedAt < ?').run(Date.now() - days * DAY);
  };
  prune();

  ipcMain.on('history-add', (_e, l: Listen = {}) => {
    const title = text(l.title);
    if (isPrivate() || !settings().enabled || !title || typeof l.startedAt !== 'number') return;
    db.prepare(
      `INSERT INTO PlayHistory (TrackId, Title, Artist, Album, Duration, StartedAt, Skipped)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      Number.isInteger(l.trackId) ? l.trackId : null,
      title,
      text(l.artist),
      text(l.album),
      typeof l.duration === 'number' ? l.duration : null,
      Math.round(l.startedAt),
      l.skipped === true ? 1 : 0
    );
    prune();
    send('history-updated', null);
  });

  ipcMain.handle('get-play-history', () => {
    prune();
    return db
      .prepare(
        `SELECT
           PlayHistory.Id,
           PlayHistory.TrackId,
           PlayHistory.Title,
           PlayHistory.Artist AS ArtistName,
           PlayHistory.Album AS AlbumTitle,
           PlayHistory.Duration,
           PlayHistory.StartedAt,
           PlayHistory.Skipped,
           Track.Uri,
           Track.AlbumArt,
           Track.AlbumId
         FROM PlayHistory
         LEFT JOIN Track ON Track.Id = PlayHistory.TrackId
         ORDER BY PlayHistory.StartedAt DESC
         LIMIT ?`
      )
      .all(VIEW_LIMIT);
  });

  // Settings asks before a shorter range deletes anything, then applies it at once.
  ipcMain.handle(
    'count-play-history-before',
    (_e, { before }: { before?: unknown } = {}) =>
      (
        db
          .prepare('SELECT COUNT(*) AS n FROM PlayHistory WHERE StartedAt < ?')
          .get(typeof before === 'number' ? before : 0) as { n: number }
      ).n
  );
  ipcMain.handle('prune-play-history', () => {
    prune();
    send('history-updated', null);
  });

  const LOG_FILTER = { name: 'Scrobbler log', extensions: ['log'] };
  const plural = (n: number, one: string, many: string) =>
    `${n.toLocaleString()} ${n === 1 ? one : many}`;

  ipcMain.handle('export-play-history', async () => {
    const rows = db
      .prepare(
        `SELECT Title, Artist, Album, Duration, StartedAt, Skipped
         FROM PlayHistory ORDER BY StartedAt`
      )
      .all() as {
      Title: string;
      Artist: string | null;
      Album: string | null;
      Duration: number | null;
      StartedAt: number;
      Skipped: number;
    }[];
    if (!rows.length) return { canceled: true };
    const pick = await dialog.showSaveDialog(mainWin, {
      title: 'Export Playback History',
      defaultPath: path.join(
        app.getPath('documents'),
        `${app.getName()} Playback History ${localDate()}.scrobbler.log`
      ),
      filters: [LOG_FILTER],
    });
    if (pick.canceled || !pick.filePath) return { canceled: true };
    const skips = rows.filter(r => r.Skipped).length;
    try {
      fs.writeFileSync(
        pick.filePath,
        formatScrobblerLog(
          rows.map(r => ({
            artist: r.Artist ?? '',
            album: r.Album ?? '',
            title: r.Title,
            duration: r.Duration ?? 0,
            skipped: !!r.Skipped,
            startedAt: r.StartedAt,
          })),
          `${app.getName()} ${app.getVersion()}`
        )
      );
    } catch (err) {
      await dialog.showMessageBox(mainWin, {
        type: 'error',
        title: 'Export Playback History',
        message: 'Playback History could not be exported',
        detail: (err as Error).message,
      });
      return { success: false };
    }
    const { response } = await dialog.showMessageBox(mainWin, {
      type: 'info',
      title: 'Export Playback History',
      message: 'Playback History exported',
      detail: `${plural(rows.length - skips, 'play', 'plays')} and ${plural(skips, 'skip', 'skips')}\n${pick.filePath}`,
      buttons: ['OK', 'Show in Folder'],
      noLink: true,
    });
    if (response === 1) shell.showItemInFolder(pick.filePath);
    return { success: true };
  });

  // Not gated on the setting: an import is something the user asked for.
  ipcMain.handle('import-play-history', async () => {
    const pick = await dialog.showOpenDialog(mainWin, {
      title: 'Import Playback History',
      properties: ['openFile'],
      filters: [LOG_FILTER],
    });
    const file = pick.filePaths?.[0];
    if (pick.canceled || !file) return { canceled: true };
    let entries: ReturnType<typeof parseScrobblerLog> = null;
    try {
      entries = parseScrobblerLog(fs.readFileSync(file, 'utf8'));
    } catch {
      /* unreadable: reported as not a scrobbler log below */
    }
    if (!entries) {
      await dialog.showMessageBox(mainWin, {
        type: 'error',
        title: 'Import Playback History',
        message: 'This file is not a scrobbler log',
        detail: file,
      });
      return { success: false };
    }
    const list = entries;
    const days = settings().keepDays;
    const cutoff = days > 0 ? Date.now() - days * DAY : 0;
    // By title and first artist, so the entry shows its cover and plays from the list.
    const findTrack = db.prepare(
      `SELECT Track.Id FROM Track
       JOIN TrackArtist ON TrackArtist.TrackId = Track.Id
       JOIN Artist ON Artist.Id = TrackArtist.ArtistId
       WHERE Track.Title = ? COLLATE NOCASE AND Artist.Name = ?
       LIMIT 1`
    );
    // Logs keep whole seconds, so an entry already here is matched to the second.
    const insert = db.prepare(
      `INSERT INTO PlayHistory (TrackId, Title, Artist, Album, Duration, StartedAt, Skipped)
       SELECT ?, ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM PlayHistory WHERE Title = ? AND StartedAt / 1000 = ?)`
    );
    let added = 0;
    let tooOld = 0;
    db.transaction(() => {
      for (const e of list) {
        if (e.startedAt < cutoff) {
          tooOld++;
          continue;
        }
        const firstArtist = e.artist.split(', ')[0];
        const track = firstArtist
          ? (findTrack.get(e.title, firstArtist) as { Id: number } | undefined)
          : undefined;
        added += insert.run(
          track?.Id ?? null,
          e.title,
          e.artist || null,
          e.album || null,
          e.duration || null,
          e.startedAt,
          e.skipped ? 1 : 0,
          e.title,
          Math.floor(e.startedAt / 1000)
        ).changes;
      }
    })();
    send('history-updated', null);
    const already = list.length - added - tooOld;
    await dialog.showMessageBox(mainWin, {
      type: 'info',
      title: 'Import Playback History',
      message: `${plural(added, 'entry', 'entries')} added to Playback History`,
      detail: [
        already ? `${plural(already, 'entry was', 'entries were')} already in it.` : '',
        tooOld
          ? `${plural(tooOld, 'entry is', 'entries are')} older than Keep history for allows, so left out.`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
    });
    return { success: true, added };
  });

  ipcMain.handle('clear-play-history', () => {
    db.prepare('DELETE FROM PlayHistory').run();
    send('history-updated', null);
  });

  ipcMain.handle(
    'count-unlinked-play-history',
    () =>
      (
        db.prepare(`SELECT COUNT(*) AS n FROM PlayHistory WHERE ${UNLINKED_LISTEN}`).get() as {
          n: number;
        }
      ).n
  );
  ipcMain.handle('remove-unlinked-play-history', () => {
    db.prepare(`DELETE FROM PlayHistory WHERE ${UNLINKED_LISTEN}`).run();
    send('history-updated', null);
  });

  ipcMain.handle('get-private-mode', () => isPrivate());
  ipcMain.on('set-private-mode', (_e, on: unknown) => {
    setPrivate(on === true);
    if (isPrivate()) clearPresence();
    send('private-mode', isPrivate());
  });
}
