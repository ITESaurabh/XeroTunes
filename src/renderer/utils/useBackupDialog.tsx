import React from 'react';
import BackupDialog from '../components/BackupDialog';
import { useIpc } from '../state/ipc';
import type { BackupCounts, BackupPart } from '../../config/backupParts';

// Stable, so the closed dialog doesn't see new counts on every render.
const NO_COUNTS: BackupCounts = {};

/** The caller renders `backupDialog`. */
export function useBackupDialog() {
  const { invokeEventToMainProcess } = useIpc();
  const [backupBusy, setBackupBusy] = React.useState(false);
  const [backupOpen, setBackupOpen] = React.useState(false);
  const [request, setRequest] = React.useState<{
    mode: 'backup' | 'restore';
    counts: BackupCounts;
    file?: string;
    createdAt?: number;
    unsupported?: number;
  } | null>(null);

  // Main shows the file pickers and every result or error itself.
  const openBackupDialog = async (mode: 'backup' | 'restore') => {
    setBackupBusy(true);
    try {
      if (mode === 'backup') {
        const counts = (await invokeEventToMainProcess(
          'backup-summary',
          undefined
        )) as BackupCounts;
        setRequest({ mode, counts });
        setBackupOpen(true);
      } else {
        const pick = (await invokeEventToMainProcess('restore-pick', undefined)) as {
          file?: string;
          counts?: BackupCounts;
          createdAt?: number;
          unsupported?: number;
        };
        if (pick?.file && pick.counts) {
          setRequest({
            mode,
            counts: pick.counts,
            file: pick.file,
            createdAt: pick.createdAt,
            unsupported: pick.unsupported,
          });
          setBackupOpen(true);
        }
      }
    } catch (err) {
      console.error('Backup dialog failed to open:', err);
    } finally {
      setBackupBusy(false);
    }
  };
  const confirmBackupDialog = async (parts: BackupPart[]) => {
    const current = request;
    setBackupOpen(false);
    if (!current) return;
    setBackupBusy(true);
    // A successful restore relaunches the app from main, so this only returns otherwise.
    await invokeEventToMainProcess(
      current.mode === 'backup' ? 'backup-library' : 'restore-library',
      { parts, file: current.file }
    ).catch(() => undefined);
    setBackupBusy(false);
  };

  return {
    openBackupDialog,
    backupBusy,
    backupDialog: (
      <BackupDialog
        open={backupOpen}
        mode={request?.mode ?? 'backup'}
        counts={request?.counts ?? NO_COUNTS}
        createdAt={request?.createdAt}
        unsupported={request?.unsupported}
        onClose={() => setBackupOpen(false)}
        onConfirm={confirmBackupDialog}
      />
    ),
  };
}
