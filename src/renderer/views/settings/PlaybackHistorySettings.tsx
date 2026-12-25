import React from 'react';
import {
  Box,
  Button,
  Collapse,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Select,
} from '@mui/material';
import { Icon } from '@iconify/react';
import { ipcRenderer } from 'electron';
import historyIcon from '@iconify/icons-fluent/history-24-regular';
import keepForIcon from '@iconify/icons-fluent/calendar-clock-24-regular';
import notInLibraryIcon from '@iconify/icons-fluent/music-note-off-2-24-regular';
import XTSwitch from '../../components/XTSwitch';
import { useIpc } from '../../state/ipc';
import { useConfirm } from '../../utils/useConfirm';
import {
  getPlaybackHistoryDays,
  getPlaybackHistoryEnabled,
  setPlaybackHistoryDays,
  setPlaybackHistoryEnabled,
} from '../../utils/LocStoreUtil';
import { PLAYBACK_HISTORY_DAY_OPTIONS } from '../../../config/app_settings';
import { SettingsSubRow } from './SettingsList';
import { featureGroupSx, subOptionsSx } from './settingsSx';

const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_LABELS: Record<number, string> = {
  30: '1 month',
  90: '3 months',
  180: '6 months',
  365: '1 year',
  0: 'Forever',
};
const keepLabel = (days: number) => KEEP_LABELS[days] ?? `${days} days`;

export default function PlaybackHistorySettings({ onOpen }: { onOpen?: () => void }) {
  const { invokeEventToMainProcess } = useIpc();
  const confirm = useConfirm();
  const [playbackHistory, setPlaybackHistoryState] =
    React.useState<boolean>(getPlaybackHistoryEnabled);
  const [playbackHistoryDays, setPlaybackHistoryDaysState] =
    React.useState<number>(getPlaybackHistoryDays);
  const [unlinked, setUnlinked] = React.useState(0);

  React.useEffect(() => {
    const refresh = () =>
      void invokeEventToMainProcess('count-unlinked-play-history', undefined)
        .then(n => setUnlinked(n as number))
        .catch(() => undefined);
    refresh();
    ipcRenderer.on('history-updated', refresh);
    ipcRenderer.on('library-updated', refresh);
    return () => {
      ipcRenderer.removeListener('history-updated', refresh);
      ipcRenderer.removeListener('library-updated', refresh);
    };
  }, [invokeEventToMainProcess]);

  const entries = unlinked === 1 ? '1 entry' : `${unlinked.toLocaleString()} entries`;
  const removeUnlinked = async () => {
    const ok = await confirm({
      title: 'Clear missing songs from history?',
      message: `Clear ${entries} for songs that aren't in your library?`,
      detail: 'Songs in your library, play counts and scrobbles are not affected.',
      confirmLabel: 'Clear',
      destructive: true,
    });
    if (ok)
      await invokeEventToMainProcess('remove-unlinked-play-history', undefined).catch(
        () => undefined
      );
  };

  // A shorter range deletes for good, so it asks first, naming how many go.
  const handlePlaybackHistoryDays = async (next: number) => {
    const shorter = next > 0 && (playbackHistoryDays === 0 || next < playbackHistoryDays);
    if (shorter) {
      const older = (await invokeEventToMainProcess('count-play-history-before', {
        before: Date.now() - next * DAY_MS,
      }).catch(() => 0)) as number;
      if (older > 0) {
        const ok = await confirm({
          title: 'Delete older Playback History?',
          message: `Delete ${older === 1 ? '1 song' : `${older} songs`} played more than ${keepLabel(next)} ago?`,
          detail: 'Songs played since then are kept.',
          confirmLabel: 'Delete',
          destructive: true,
        });
        if (!ok) return;
      }
    }
    setPlaybackHistoryDaysState(next);
    setPlaybackHistoryDays(next);
    if (shorter)
      void invokeEventToMainProcess('prune-play-history', undefined).catch(() => undefined);
  };

  return (
    <Box component="li" sx={featureGroupSx}>
      <List disablePadding>
        <ListItem>
          <ListItemIcon>
            <Icon icon={historyIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="switch-list-label-playback-history"
            primary="Playback History"
            secondary="Keep a list of the songs you play and skip. Helps features like Smart playlists and others to look back at what you played."
          />
          {/* Works with it off too, so a list kept earlier can still be seen and cleared. */}
          {onOpen && (
            <Button variant="outlined" size="small" onClick={onOpen} sx={{ mr: 2, flexShrink: 0 }}>
              Open
            </Button>
          )}
          <XTSwitch
            checked={playbackHistory}
            onChange={e => {
              setPlaybackHistoryState(e.target.checked);
              setPlaybackHistoryEnabled(e.target.checked);
            }}
            inputProps={{ 'aria-labelledby': 'switch-list-label-playback-history' }}
            sx={{ mr: 0.5 }}
          />
        </ListItem>
        <Collapse in={playbackHistory} unmountOnExit>
          <List disablePadding sx={subOptionsSx}>
            <SettingsSubRow
              icon={keepForIcon}
              label="Keep history for"
              labelId="select-playback-history-days"
            >
              <Select
                size="small"
                value={playbackHistoryDays}
                onChange={e => void handlePlaybackHistoryDays(Number(e.target.value))}
                inputProps={{ 'aria-labelledby': 'select-playback-history-days' }}
                sx={{ minWidth: 120 }}
              >
                {PLAYBACK_HISTORY_DAY_OPTIONS.map(days => (
                  <MenuItem key={days} value={days}>
                    {keepLabel(days)}
                  </MenuItem>
                ))}
              </Select>
            </SettingsSubRow>
            {/* Setup shows this section too, before there is any history to remove. */}
            {onOpen && (
              <ListItem>
                <ListItemIcon>
                  <Icon icon={notInLibraryIcon} width={'1.5rem'} />
                </ListItemIcon>
                <ListItemText
                  primary="Clear missing songs from history"
                  secondary={
                    unlinked > 0
                      ? `${entries} for songs that aren't in your library. Kept as a record of what you listened to, but can't be played until you add the music back and restore a backup.`
                      : 'None right now. If a song leaves your library, its history is kept as a record of what you listened to.'
                  }
                />
                <Button
                  variant="outlined"
                  size="small"
                  disabled={unlinked === 0}
                  onClick={() => void removeUnlinked()}
                  sx={{ ml: 2, flexShrink: 0 }}
                >
                  Clear
                </Button>
              </ListItem>
            )}
          </List>
        </Collapse>
      </List>
    </Box>
  );
}
