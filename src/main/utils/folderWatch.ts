import fs from 'fs';
import path from 'path';
import { SUPPORTED_EXTENSIONS } from './libraryRules.js';

const watchers = new Map<string, fs.FSWatcher>();
// Arming one of these later counts as a change: files may have been added while its drive was away.
const offline = new Set<string>();
// Readable but unwatchable (Linux out of inotify watches). Retrying would rescan on every focus.
const broken = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let changed = () => {};

/**
 * A burst of events, like an album being copied in, makes one `onChange` call.
 * Call again when the folders or the setting change, and on focus to retry offline folders.
 */
export function watchFolders(uris: string[], onChange: () => void, delayMs = 3000): void {
  changed = () => {
    clearTimeout(timer);
    timer = setTimeout(onChange, delayMs);
  };

  for (const [uri, watcher] of watchers) {
    if (!uris.includes(uri)) {
      watcher.close();
      watchers.delete(uri);
    }
  }
  if (!uris.length) {
    clearTimeout(timer);
    offline.clear();
    broken.clear();
    return;
  }

  for (const uri of uris) {
    if (watchers.has(uri) || broken.has(uri)) continue;
    let watcher: fs.FSWatcher;
    try {
      // A folder gets a 'change' whenever a file inside it is written, so an extensionless
      // name only counts on 'rename'; otherwise every cover or .lrc save would scan.
      // ponytail: extname gives "Vol. 1" an extension, so renaming such a folder waits for a scan.
      watcher = fs.watch(uri, { recursive: true }, (event, name) => {
        const ext = path.extname(name ?? '').toLowerCase();
        if (SUPPORTED_EXTENSIONS.includes(ext) || (!ext && event === 'rename')) changed();
        // macOS reports an ejected or deleted folder as an event on itself, never an error.
        if (!ext) {
          fs.access(uri, err => {
            if (!err || watchers.get(uri) !== watcher) return;
            watcher.close();
            watchers.delete(uri);
            offline.add(uri);
            changed();
          });
        }
      });
    } catch {
      offline.add(uri);
      continue;
    }
    watcher.on('error', () => {
      watcher.close();
      watchers.delete(uri);
      fs.access(uri, err => {
        if (err) {
          offline.add(uri);
          changed();
        } else {
          broken.add(uri);
        }
      });
    });
    watchers.set(uri, watcher);
    if (offline.delete(uri)) changed();
  }
}
