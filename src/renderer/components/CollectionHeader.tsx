import React from 'react';
import { Box, Button, Typography, useMediaQuery, useTheme } from '@mui/material';
import { Icon, type IconifyIcon } from '@iconify/react';
import playIcon from '@iconify/icons-fluent/play-24-filled';
import Marquee from './Marquee';
import {
  artPlaceholderSx,
  blurredArtSx,
  coverRadius,
  detailBannerArtBg,
  detailBannerBg,
} from '../styles/listSx';
import { formatTotalDuration } from '../utils/formatDuration';
import { pickCovers, toMediaSrc } from '../utils/misc';
import type { Track } from '../utils/store';

interface CollectionHeaderProps {
  /** e.g. "Genre". */
  kind: string;
  title: string;
  songs: readonly Track[];
  /** Stands in for the covers when no song has one. */
  icon: IconifyIcon;
  onPlayAll: () => void;
}

/** Banner for a page of songs grouped by a tag (genre, year). */
const CollectionHeader: React.FC<CollectionHeaderProps> = ({
  kind,
  title,
  songs,
  icon,
  onPlayAll,
}) => {
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down('md'));
  const covers = React.useMemo(() => pickCovers(songs, 4).map(toMediaSrc), [songs]);
  // Fewer than four would leave holes in the grid.
  const tiles = covers.length === 4 ? covers : covers.slice(0, 1);
  const artSize = isPhone ? 112 : 180;
  // The table's Container gutter, so the art's left edge meets the table's.
  const gutter = { xs: 2, sm: 3 };

  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        flexShrink: 0,
        p: gutter,
        borderRadius: '0.5rem 0 0 0',
        background: covers.length ? detailBannerArtBg : detailBannerBg,
      }}
    >
      {covers.length > 0 && <Box component="img" src={covers[0]} alt="" sx={blurredArtSx} />}
      <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0 }}>
        <Box
          sx={{
            ...artPlaceholderSx,
            position: 'relative',
            flexShrink: 0,
            overflow: 'hidden',
            width: artSize,
            height: artSize,
            borderRadius: t => `${coverRadius(t)}px`,
            '& > *': { position: 'absolute', inset: 0 },
          }}
        >
          {tiles.length > 0 ? (
            <Box
              sx={{
                display: 'grid',
                // minmax(0, …) so a cover's own pixel size can't push a row past half the art.
                gridTemplate:
                  tiles.length > 1
                    ? 'repeat(2, minmax(0, 1fr)) / repeat(2, minmax(0, 1fr))'
                    : 'minmax(0, 1fr) / minmax(0, 1fr)',
              }}
            >
              {tiles.map(src => (
                <Box
                  key={src}
                  component="img"
                  src={src}
                  alt=""
                  // A missing file leaves the placeholder showing, not a broken-image glyph.
                  onError={e => (e.currentTarget.style.visibility = 'hidden')}
                  sx={{
                    width: '100%',
                    height: '100%',
                    minWidth: 0,
                    minHeight: 0,
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
              ))}
            </Box>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon icon={icon} height={isPhone ? '3rem' : '4.5rem'} />
            </Box>
          )}
        </Box>

        <Box sx={{ minWidth: 0, pl: gutter }}>
          <Typography
            variant="caption"
            sx={{ color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 1 }}
          >
            {kind}
          </Typography>
          <Marquee text={title}>
            <Typography
              component="h1"
              title={title}
              sx={{
                fontSize: isPhone ? 22 : 34,
                fontWeight: 800,
                lineHeight: 1.1,
                mb: 0.5,
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </Typography>
          </Marquee>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {songs.length} {songs.length === 1 ? 'song' : 'songs'} · {formatTotalDuration(songs)}
          </Typography>
          {songs.length > 0 && (
            <Button
              variant="contained"
              startIcon={<Icon icon={playIcon} />}
              onClick={onPlayAll}
              sx={{ mt: 1 }}
            >
              Play All
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default CollectionHeader;
