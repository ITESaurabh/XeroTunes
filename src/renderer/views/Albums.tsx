import React, { useContext, useEffect, useCallback, useMemo, useState } from 'react';
import { alpha, Box, LinearProgress, Typography, useTheme } from '@mui/material';
import { useNavigate } from 'react-router';
import { FixedSizeGrid, GridChildComponentProps } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';
import { motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import PageToolbar from '../components/PageToolbar';
import Empty from '../components/Empty';
import { useIpc } from '../state/ipc';
import { QUERY_KEYS } from '../constants/queryKeys';
import { store } from '../utils/store';
import { useScrollHidePlayerBar } from '../utils/useScrollHidePlayerBar';
import FloatingScrollbar from '../components/FloatingScrollbar';
import { useScrollRestoration } from '../utils/useScrollRestoration';
import { DEFAULT_AA } from '../../config/constants';
import { coverRadius } from '../styles/listSx';

export interface Album {
  Id: number;
  Title: string;
  CoverUri: string | null;
  ReleaseYear: number | null;
  ArtistName: string | null;
  SongCount: number;
}

const CARD_MIN_WIDTH = 148;
const GAP = 14;
const TEXT_AREA_HEIGHT = 56;

// AutoSizer already gives the inner content width (Box padding is excluded),
// so we use containerWidth directly. We distribute ALL gaps (colCount of them)
// so total grid width = colCount * (colWidth + GAP) = containerWidth exactly.
function calcLayout(containerWidth: number): {
  colCount: number;
  colWidth: number;
  rowHeight: number;
} {
  const colCount = Math.max(2, Math.floor((containerWidth + GAP) / (CARD_MIN_WIDTH + GAP)));
  const colWidth = Math.floor((containerWidth - colCount * GAP) / colCount);
  const rowHeight = colWidth + TEXT_AREA_HEIGHT + GAP; // art + text + top-gap padding
  return { colCount, colWidth, rowHeight };
}

interface AlbumCardProps {
  album: Album;
  width: number;
  onClick: (_album: Album) => void;
}

const AlbumCard: React.FC<AlbumCardProps> = React.memo(({ album, width, onClick }) => {
  const artSize = width;
  const theme = useTheme();
  const [mouse, setMouse] = React.useState<{ x: number; y: number } | null>(null);

  const handleMouseMove = React.useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMouse({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }, []);

  const handleMouseLeave = React.useCallback(() => setMouse(null), []);

  return (
    <Box
      onClick={() => onClick(album)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      sx={{
        width,
        // The cover fills the card's top, so the card's corners are the cover's.
        borderRadius: `${coverRadius(theme)}px`,
        overflow: 'hidden',
        position: 'relative',
        backgroundColor: theme.palette.background.default,
        outline: `1px solid ${mouse ? alpha(theme.palette.text.primary, 0.18) : theme.palette.surfaces.glassBorder}`,
        transition: 'box-shadow 0.2s ease, outline-color 0.15s ease',
      }}
    >
      {/* Fluent Reveal: radial light spotlight that follows the cursor */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 2,
          background: mouse
            ? `radial-gradient(circle 550px at ${mouse.x}px ${mouse.y}px, ${alpha(theme.palette.text.primary, 0.15)} 0%, transparent 70%)`
            : 'none',
        }}
      />

      {/* Album Art */}
      <Box
        sx={{
          width: artSize,
          height: artSize,
          position: 'relative',
          borderRadius: `${coverRadius(theme)}px`,
          overflow: 'hidden',
          backgroundColor: 'surfaces.artFrom',
          flexShrink: 0,
        }}
      >
        <img
          src={album.CoverUri ? `file://${album.CoverUri}` : DEFAULT_AA}
          alt={album.Title}
          loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </Box>

      {/* Text */}
      <Box display={'flex'} py={0.75} px={1} gap={0.7} flexDirection={'column'}>
        <Typography
          variant="body2"
          noWrap
          sx={{ fontSize: 14, fontWeight: 600, color: 'text.primary', lineHeight: 1 }}
        >
          {album.Title || 'Unknown Album'}
        </Typography>
        <Typography
          variant="caption"
          noWrap
          sx={{ fontSize: 12, color: 'text.secondary', lineHeight: 1 }}
        >
          {album.ArtistName || 'Unknown Artist'}
        </Typography>
      </Box>
    </Box>
  );
});

AlbumCard.displayName = 'AlbumCard';

interface CellData {
  albums: Album[];
  colCount: number;
  colWidth: number;
  onClick: (_album: Album) => void;
}

const Cell = React.memo(
  ({ columnIndex, rowIndex, style, data }: GridChildComponentProps<CellData>) => {
    const { albums, colCount, colWidth, onClick } = data;
    const idx = rowIndex * colCount + columnIndex;
    if (idx >= albums.length) return null;
    const album = albums[idx];

    return (
      <div
        style={{
          ...style,
          paddingRight: GAP,
          boxSizing: 'border-box',
        }}
      >
        <AlbumCard album={album} width={colWidth} onClick={onClick} />
      </div>
    );
  }
);
Cell.displayName = 'Cell';

const ScrollContainer = React.forwardRef<HTMLDivElement, React.HTMLProps<HTMLDivElement>>(
  ({ style, ...rest }, ref) => (
    <div {...rest} ref={ref} style={{ ...style, overflowY: 'auto', overflowX: 'hidden' }} />
  )
);
ScrollContainer.displayName = 'ScrollContainer';

const Albums: React.FC = () => {
  const { invokeEventToMainProcess } = useIpc();
  const { dispatch } = useContext(store);
  const scrollHide = useScrollHidePlayerBar<{ scrollTop: number }>({ field: 'scrollTop' });
  const { initialScrollTop, saveScrollPosition } = useScrollRestoration('albums');
  const navigate = useNavigate();
  const scrollerRef = React.useRef<HTMLDivElement | null>(null);

  const handleGridScroll = React.useCallback(
    (args: { scrollTop: number }) => {
      saveScrollPosition(args.scrollTop);
      scrollHide(args);
    },
    [saveScrollPosition, scrollHide]
  );

  const {
    data: albums = [] as Album[],
    isLoading,
    error,
  } = useQuery({
    queryKey: [QUERY_KEYS.ALL_ALBUMS],
    queryFn: () => invokeEventToMainProcess('get-all-albums', undefined) as Promise<Album[]>,
  });

  useEffect(() => {
    dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: true });
  }, [dispatch]);

  const handleAlbumClick = useCallback(
    (album: Album) => {
      navigate(`/main_window/albums/${album.Id}`);
    },
    [navigate]
  );

  const [gridLayout, setGridLayout] = useState(() => calcLayout(800));

  const handleResize = useCallback(({ width }: { width: number }) => {
    setGridLayout(prev => {
      const next = calcLayout(width);
      if (next.colCount === prev.colCount && next.colWidth === prev.colWidth) return prev;
      return next;
    });
  }, []);

  const itemData = useMemo<CellData>(
    () => ({
      albums,
      colCount: gridLayout.colCount,
      colWidth: gridLayout.colWidth,
      onClick: handleAlbumClick,
    }),
    [albums, gridLayout, handleAlbumClick]
  );

  if (isLoading)
    return (
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <PageToolbar title="Albums" />
        <LinearProgress color="primary" sx={{ borderRadius: 1 }} />
      </Box>
    );

  if (error)
    return (
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <PageToolbar title="Albums" />
        <Typography sx={{ p: 3, color: 'error.main' }}>Error loading albums</Typography>
      </Box>
    );

  if (!albums.length)
    return (
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <PageToolbar title="Albums" />
        <Empty page="Albums" hint="Add a music folder in Settings, then scan your library." />
      </Box>
    );

  return (
    <Box
      component={motion.div}
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -20, opacity: 0 }}
      transition={{ duration: 0.3 }}
      sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      <PageToolbar title={`Albums (${albums.length})`} />

      {/* The table pages' insets, less the last column's trailing GAP on the right. */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          pl: { xs: 2, sm: 3 },
          pr: { xs: `${16 - GAP}px`, sm: `${24 - GAP}px` },
        }}
      >
        <FloatingScrollbar targetRef={scrollerRef} />
        <AutoSizer onResize={handleResize}>
          {({ height, width }: { height: number; width: number }) => {
            const { colCount, colWidth, rowHeight } = calcLayout(width);
            const rowCount = Math.ceil(albums.length / colCount);

            return (
              <FixedSizeGrid
                columnCount={colCount}
                columnWidth={colWidth + GAP}
                rowCount={rowCount}
                rowHeight={rowHeight}
                height={height}
                width={width}
                initialScrollTop={initialScrollTop}
                overscanRowCount={4}
                onScroll={handleGridScroll}
                itemData={itemData}
                outerRef={scrollerRef}
                outerElementType={ScrollContainer}
              >
                {Cell}
              </FixedSizeGrid>
            );
          }}
        </AutoSizer>
      </Box>
    </Box>
  );
};

export default Albums;
