import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Container,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  LinearProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { Icon } from '@iconify/react';
import deleteIcon from '@iconify/icons-fluent/delete-24-regular';
import exportIcon from '@iconify/icons-fluent/arrow-export-up-24-regular';
import importIcon from '@iconify/icons-fluent/arrow-download-24-regular';
import moreIcon from '@iconify/icons-fluent/more-horizontal-24-regular';
import checkmarkIcon from '@iconify/icons-fluent/checkmark-16-regular';
import { useNavigate, useLocation } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ipcRenderer } from 'electron';
import { motion } from 'motion/react';
import PageToolbar from '../components/PageToolbar';
import Empty from '../components/Empty';
import ArtistCell from '../components/ArtistCell';
import XTSwitch from '../components/XTSwitch';
import LibraryTable, { TableColumn, useLibraryTable } from '../components/LibraryTable';
import { useTrackMenu } from '../components/TrackContextMenu';
import { useIpc } from '../state/ipc';
import { store, Track } from '../utils/store';
import { QUERY_KEYS } from '../constants/queryKeys';
import { useConfirm } from '../utils/useConfirm';
import { useScrollHidePlayerBar } from '../utils/useScrollHidePlayerBar';
import { formatDuration, formatPlayedAt } from '../utils/formatDuration';
import { usePrivateMode } from '../utils/privateMode';
import { getPlaybackHistoryEnabled } from '../utils/LocStoreUtil';

interface Listen {
  Id: number;
  TrackId: number | null;
  Title: string;
  ArtistName: string | null;
  AlbumTitle: string | null;
  Duration: number | null;
  StartedAt: number;
  Skipped: number;
  // Null once the song has left the library.
  Uri: string | null;
  AlbumArt: string | null;
  AlbumId: number | null;
}

const isMissing = (l: Listen) => l.Uri == null;

const columns: TableColumn<Listen>[] = [
  { label: 'Title', key: 'Title', align: 'left', flex: 3, gridWidth: 180 },
  {
    label: 'Artist',
    key: 'ArtistName',
    align: 'left',
    flex: 2,
    gridWidth: 140,
    render: l => <ArtistCell artistNameRaw={l.ArtistName ?? undefined} />,
  },
  {
    label: 'Album',
    key: 'AlbumTitle',
    align: 'left',
    flex: 2,
    gridWidth: 140,
    getNavPath: l => (l.AlbumId != null ? `/main_window/albums/${l.AlbumId}` : null),
  },
  {
    label: 'Played',
    key: 'StartedAt',
    align: 'center',
    flex: 2,
    gridWidth: 150,
    format: (v, l) =>
      formatPlayedAt(v) + (l.Skipped ? ' · Skipped' : '') + (isMissing(l) ? ' · Missing' : ''),
  },
  {
    label: 'Duration',
    key: 'Duration',
    align: 'right',
    flex: 1,
    gridWidth: 90,
    format: formatDuration,
  },
];

const trackOf = (l: Listen): Track | null =>
  l.TrackId != null && l.Uri
    ? {
        Id: l.TrackId,
        Title: l.Title,
        Uri: l.Uri,
        ArtistName: l.ArtistName,
        AlbumTitle: l.AlbumTitle,
        AlbumArt: l.AlbumArt,
        AlbumId: l.AlbumId,
        Duration: l.Duration,
      }
    : null;

function MoreMenu({ changed, children }: { changed: boolean; children: React.ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  return (
    <>
      <Tooltip title="More options">
        <IconButton
          aria-label="More options"
          aria-haspopup="menu"
          onClick={e => setAnchor(e.currentTarget)}
        >
          <Badge color="primary" variant="dot" invisible={!changed}>
            <Icon icon={moreIcon} width={24} />
          </Badge>
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={close}
        onClick={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {children}
      </Menu>
    </>
  );
}

const History: React.FC = () => {
  const { invokeEventToMainProcess } = useIpc();
  const { dispatch, state } = useContext(store);
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const scrollHide = useScrollHidePlayerBar();
  const navigate = useNavigate();
  const location = useLocation();
  const privateMode = usePrivateMode();
  const [recording] = useState(getPlaybackHistoryEnabled);
  const [showSkips, setShowSkips] = useState(false);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const { openTrackMenu, trackMenu } = useTrackMenu();

  const { data: listens = [] as Listen[], isLoading } = useQuery({
    queryKey: [QUERY_KEYS.HISTORY],
    queryFn: () => invokeEventToMainProcess('get-play-history', undefined) as Promise<Listen[]>,
  });
  const missing = useMemo(() => listens.filter(isMissing), [listens]);
  // The switch goes away with the last missing song, so it can't be left filtering the list.
  const missingOnly = onlyMissing && missing.length > 0;
  // Includes skips, to match what "Clear missing songs from history" deletes.
  const shown = useMemo(
    () => (missingOnly ? missing : showSkips ? listens : listens.filter(l => !l.Skipped)),
    [listens, missing, missingOnly, showSkips]
  );
  const { rows, view } = useLibraryTable(shown, columns);
  // Below these the row doesn't fit beside the sidebar with search open.
  const compact = useMediaQuery(
    missing.length > 0 ? '(max-width:1479.98px)' : '(max-width:1279.98px)'
  );

  useEffect(() => {
    const refetch = () => void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.HISTORY] });
    ipcRenderer.on('history-updated', refetch);
    return () => {
      ipcRenderer.removeListener('history-updated', refetch);
    };
  }, [queryClient]);

  useEffect(() => {
    dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: true });
    return () => {
      dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: true });
    };
  }, [dispatch]);

  // One song, not the list: the same song can be in it many times over.
  const play = (l: Listen) => {
    const track = trackOf(l);
    if (!track) return;
    dispatch({
      type: 'SET_QUEUE',
      payload: { queue: [track], index: 0, source: location.pathname },
    });
    dispatch({ type: 'SET_CURR_TRACK', payload: track });
    dispatch({ type: 'SET_IS_PLAYING', payload: true });
  };

  const clearHistory = async () => {
    const ok = await confirm({
      title: 'Clear Playback History?',
      message: 'Remove every song from your Playback History?',
      detail: 'Play counts, scrobbles and Smart Shuffle are not affected.',
      confirmLabel: 'Clear',
      destructive: true,
    });
    if (ok) await invokeEventToMainProcess('clear-play-history', undefined).catch(() => undefined);
  };

  const exportHistory = () =>
    void invokeEventToMainProcess('export-play-history', undefined).catch(() => undefined);
  const importHistory = () =>
    void invokeEventToMainProcess('import-play-history', undefined).catch(() => undefined);

  const moreMenu = (
    <MoreMenu changed={missingOnly || showSkips}>
      {missing.length > 0 && (
        <MenuItem
          role="menuitemcheckbox"
          aria-checked={onlyMissing}
          onClick={() => setOnlyMissing(!onlyMissing)}
        >
          <ListItemIcon>{onlyMissing && <Icon icon={checkmarkIcon} width={20} />}</ListItemIcon>
          <ListItemText>Show missing</ListItemText>
        </MenuItem>
      )}
      <MenuItem
        role="menuitemcheckbox"
        aria-checked={showSkips}
        disabled={missingOnly}
        onClick={() => setShowSkips(!showSkips)}
      >
        <ListItemIcon>{showSkips && <Icon icon={checkmarkIcon} width={20} />}</ListItemIcon>
        <ListItemText>Show skips</ListItemText>
      </MenuItem>
      <Divider />
      <MenuItem disabled={!listens.length} onClick={exportHistory}>
        <ListItemIcon>
          <Icon icon={exportIcon} width={20} />
        </ListItemIcon>
        <ListItemText>Export</ListItemText>
      </MenuItem>
      <MenuItem onClick={importHistory}>
        <ListItemIcon>
          <Icon icon={importIcon} width={20} />
        </ListItemIcon>
        <ListItemText>Import</ListItemText>
      </MenuItem>
      <MenuItem disabled={!listens.length} onClick={() => void clearHistory()}>
        <ListItemIcon>
          <Icon icon={deleteIcon} width={20} />
        </ListItemIcon>
        <ListItemText>Clear</ListItemText>
      </MenuItem>
    </MoreMenu>
  );

  const toolbar = (
    <PageToolbar
      title="Playback History"
      action={
        compact ? (
          moreMenu
        ) : (
          <Stack direction="row" spacing={2} alignItems="center">
            {/* MUI's -11px offset assumes a padded switch; XTSwitch has none. */}
            {missing.length > 0 && (
              <FormControlLabel
                labelPlacement="start"
                sx={{ m: 0, gap: 1.5 }}
                control={
                  <XTSwitch
                    checked={onlyMissing}
                    onChange={e => setOnlyMissing(e.target.checked)}
                  />
                }
                label={<Typography variant="body2">Show missing</Typography>}
              />
            )}
            <FormControlLabel
              labelPlacement="start"
              disabled={missingOnly}
              sx={{ m: 0, gap: 1.5 }}
              control={
                <XTSwitch checked={showSkips} onChange={e => setShowSkips(e.target.checked)} />
              }
              label={<Typography variant="body2">Show skips</Typography>}
            />
            {/* The span keeps the tooltip working while the button is disabled. */}
            <Tooltip title="Export as a .scrobbler.log file">
              <span>
                <IconButton
                  aria-label="Export Playback History"
                  disabled={!listens.length}
                  onClick={exportHistory}
                >
                  <Icon icon={exportIcon} width={24} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Import a .scrobbler.log file">
              <IconButton aria-label="Import Playback History" onClick={importHistory}>
                <Icon icon={importIcon} width={24} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Clear Playback History">
              <span>
                <IconButton
                  aria-label="Clear Playback History"
                  disabled={!listens.length}
                  onClick={clearHistory}
                >
                  <Icon icon={deleteIcon} width={24} />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        )
      }
    />
  );

  if (isLoading)
    return (
      <div>
        <LinearProgress color="primary" sx={{ borderRadius: 1 }} />
      </div>
    );

  return (
    <Grid
      component={motion.div}
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -20, opacity: 0 }}
      transition={{ duration: 0.3 }}
      item
      sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      {toolbar}
      {!shown.length ? (
        <Empty
          page="Playback History"
          hint={
            !recording
              ? 'Turn on Playback History in Settings > Privacy to keep a list of the songs you play.'
              : privateMode
                ? 'Private mode is on, so nothing you play is added.'
                : 'Songs you play show up here.'
          }
        />
      ) : (
        <Container
          maxWidth={false}
          sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          <LibraryTable
            rows={rows}
            columns={columns}
            getRowId={l => l.Id}
            view={view}
            isRowActive={l => l.TrackId != null && l.TrackId === state.track?.Id}
            isRowMuted={isMissing}
            onRowClick={play}
            onRowContextMenu={(l, e) => {
              const track = trackOf(l);
              if (track) openTrackMenu(e, track);
            }}
            onScroll={scrollHide}
            onNavigate={navigate}
          />
        </Container>
      )}
      {trackMenu}
    </Grid>
  );
};

export default History;
