import React, { useContext, useEffect } from 'react';
import { Container, Collapse, Box, Grid, LinearProgress } from '@mui/material';
import { useNavigate, useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import PageToolbar from '../components/PageToolbar';
import Empty from '../components/Empty';
import ArtistCell from '../components/ArtistCell';
import LibraryTable, {
  TableColumn,
  useLibraryTable,
  type LibraryTableHandle,
} from '../components/LibraryTable';
import SelectionBar, { toEditableTracks, useTrackSelection } from '../components/SelectionBar';
import { useTrackMenu } from '../components/TrackContextMenu';
import TagEditorDialog, { EditableTrack } from '../components/TagEditorDialog';
import { useIpc } from '../state/ipc';
import { store, Track } from '../utils/store';
import { QUERY_KEYS } from '../constants/queryKeys';
import { useScrollHidePlayerBar } from '../utils/useScrollHidePlayerBar';
import { useScrollRestoration } from '../utils/useScrollRestoration';
import { formatDate, formatDuration, formatPlayedAt } from '../utils/formatDuration';
import { MOST_PLAYED_MIN_PLAYS } from '../../config/constants';

export type PlayedKind = 'most' | 'recent' | 'never';

const TITLE: TableColumn<Track> = {
  label: 'Title',
  key: 'Title',
  align: 'left',
  flex: 3,
  gridWidth: 180,
};
const ARTIST: TableColumn<Track> = {
  label: 'Artist',
  key: 'ArtistName',
  align: 'left',
  flex: 2,
  gridWidth: 140,
  render: song => <ArtistCell artistNameRaw={song.ArtistName as string | undefined} />,
};
const ALBUM: TableColumn<Track> = {
  label: 'Album',
  key: 'AlbumTitle',
  align: 'left',
  flex: 2,
  gridWidth: 140,
  getNavPath: song => (song.AlbumId != null ? `/main_window/albums/${song.AlbumId}` : null),
};
const PLAYS: TableColumn<Track> = {
  label: 'Plays',
  key: 'PlayedTimes',
  align: 'center',
  flex: 1,
  gridWidth: 80,
};
const LAST_PLAYED: TableColumn<Track> = {
  label: 'Last played',
  key: 'LastPlayedAt',
  align: 'center',
  flex: 1.5,
  gridWidth: 160,
  // Not passed straight in: the table's second argument is the row, formatPlayedAt's is `now`.
  format: value => formatPlayedAt(value),
};
const ADDED: TableColumn<Track> = {
  label: 'Added at',
  key: 'DateAdded',
  align: 'center',
  flex: 1,
  gridWidth: 120,
  format: formatDate,
};
const DURATION: TableColumn<Track> = {
  label: 'Duration',
  key: 'Duration',
  align: 'right',
  flex: 1,
  gridWidth: 90,
  format: formatDuration,
};

const PAGES: Record<
  PlayedKind,
  { title: string; scrollKey: string; columns: TableColumn<Track>[]; hint: string }
> = {
  most: {
    title: 'Most Played',
    scrollKey: 'most_played',
    columns: [TITLE, ARTIST, ALBUM, PLAYS, LAST_PLAYED],
    hint: `Songs show up here after ${MOST_PLAYED_MIN_PLAYS} plays. A play counts once you've heard 70% of a song.`,
  },
  recent: {
    title: 'Recently Played',
    scrollKey: 'recently_played',
    columns: [TITLE, ARTIST, ALBUM, LAST_PLAYED, PLAYS],
    hint: "Songs you've played show up here, latest first.",
  },
  never: {
    title: 'Never Played',
    scrollKey: 'never_played',
    columns: [TITLE, ARTIST, ALBUM, ADDED, DURATION],
    hint: 'Every song in your library has been played.',
  },
};

const PlayedSongs: React.FC<{ kind: PlayedKind }> = ({ kind }) => {
  const page = PAGES[kind];
  const { invokeEventToMainProcess } = useIpc();
  const { dispatch, state } = useContext(store);
  const scrollHide = useScrollHidePlayerBar();
  const { initialScrollOffset, saveScrollPosition } = useScrollRestoration(page.scrollKey);
  const navigate = useNavigate();
  const location = useLocation();
  const listRef = React.useRef<LibraryTableHandle | null>(null);
  const [editTracks, setEditTracks] = React.useState<EditableTrack[] | null>(null);

  const handleScroll = React.useCallback(
    (args: { scrollOffset: number }) => {
      saveScrollPosition(args.scrollOffset);
      scrollHide(args);
    },
    [saveScrollPosition, scrollHide]
  );

  const {
    data: played = [] as Track[],
    isLoading,
    error,
  } = useQuery({
    queryKey: [QUERY_KEYS.PLAYED_SONGS, kind],
    queryFn: () => invokeEventToMainProcess('get-played-songs', { kind }) as Promise<Track[]>,
    // Counts move with every song played, so a revisit always asks again.
    staleTime: 0,
  });

  const { rows: songs, view } = useLibraryTable(played, page.columns);
  const { selectedIds, selected, toggleAll, clear, replace } = useTrackSelection(songs);
  const { openTrackMenu, trackMenu } = useTrackMenu();

  useEffect(() => {
    dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: true });
    return () => {
      dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: true });
    };
  }, [dispatch]);

  const handleSongClick = React.useCallback(
    (_song: Track, clickedIndex: number): void => {
      dispatch({
        type: 'SET_QUEUE',
        payload: {
          queue: songs,
          index: clickedIndex,
          source: location.pathname + location.search,
        },
      });
      dispatch({ type: 'SET_CURR_TRACK', payload: songs[clickedIndex] });
      dispatch({ type: 'SET_IS_PLAYING', payload: true });
    },
    [songs, dispatch, location.pathname, location.search]
  );

  const handlePlaySelected = React.useCallback(() => {
    if (!selected.length) return;
    dispatch({
      type: 'SET_QUEUE',
      payload: { queue: selected, index: 0, source: location.pathname + location.search },
    });
    dispatch({ type: 'SET_CURR_TRACK', payload: selected[0] });
    dispatch({ type: 'SET_IS_PLAYING', payload: true });
  }, [selected, dispatch, location.pathname, location.search]);

  if (isLoading)
    return (
      <div>
        <LinearProgress color="primary" sx={{ borderRadius: 1 }} />
      </div>
    );
  if (error) return <div>Error fetching {page.title.toLowerCase()} songs</div>;

  if (!played.length)
    return (
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <PageToolbar title={page.title} />
        <Empty page={page.title} hint={page.hint} />
      </Box>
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
      <PageToolbar title={page.title} />
      <Container
        maxWidth={false}
        sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <Collapse in={selected.length > 0} sx={{ flexShrink: 0 }}>
          <SelectionBar
            selected={selected}
            total={songs.length}
            onToggleAll={toggleAll}
            onClear={clear}
            onPlay={handlePlaySelected}
            onEditTags={() => setEditTracks(toEditableTracks(selected))}
          />
        </Collapse>
        <LibraryTable
          rows={songs}
          columns={page.columns}
          getRowId={song => song.Id as string | number}
          view={view}
          isRowActive={song => song.Id === state.track?.Id}
          onRowClick={handleSongClick}
          onRowContextMenu={(song, e) => openTrackMenu(e, song)}
          selection={{ selectedIds, onReplace: replace }}
          listRef={listRef}
          initialScrollOffset={initialScrollOffset}
          onScroll={handleScroll}
          onNavigate={navigate}
        />
      </Container>

      {trackMenu}

      {editTracks && (
        <TagEditorDialog
          open
          onClose={() => setEditTracks(null)}
          mode="track"
          tracks={editTracks}
        />
      )}
    </Grid>
  );
};

export default PlayedSongs;
