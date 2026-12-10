import React from 'react';
import Box from '@mui/material/Box';
import IconButton, { type IconButtonTypeMap } from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { styled } from '@mui/material/styles';
import type { OverridableComponent } from '@mui/material/OverridableComponent';
import { Icon } from '@iconify/react';
import pause32Filled from '@iconify/icons-fluent/pause-32-filled';
import play32Filled from '@iconify/icons-fluent/play-32-filled';
import fastForward28Filled from '@iconify/icons-fluent/fast-forward-28-filled';
import speaker132Regular from '@iconify/icons-fluent/speaker-1-32-regular';
import speaker232Regular from '@iconify/icons-fluent/speaker-2-32-regular';
import speakerMute32Filled from '@iconify/icons-fluent/speaker-mute-32-filled';

/** The play bar's transport and volume pieces, shared with Tag Manager's preview bar. */

export const TransportRow = styled(Box)({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.625rem',
});

// styled() drops the `component` prop from the types; these render as motion.div.
export const ControlButton = styled(IconButton)(({ theme }) => ({
  backgroundColor: theme.palette.surfaces.control,
})) as OverridableComponent<IconButtonTypeMap>;

const SKIP_STYLE: React.CSSProperties = { margin: '0.2rem' };
const PLAY_STYLE: React.CSSProperties = { margin: '0.3rem' };

export function TransportIcon({
  kind,
  color,
}: {
  kind: 'prev' | 'next' | 'play' | 'pause';
  color?: string;
}) {
  if (kind === 'play' || kind === 'pause') {
    return (
      <Icon
        icon={kind === 'play' ? play32Filled : pause32Filled}
        width={35}
        style={PLAY_STYLE}
        color={color}
      />
    );
  }
  return (
    <Icon
      icon={fastForward28Filled}
      width={25}
      style={SKIP_STYLE}
      flip={kind === 'prev' ? 'horizontal' : undefined}
      color={color}
    />
  );
}

export function VolumeIcon({ level, muted }: { level: number; muted: boolean }) {
  const icon =
    muted || level === 0 ? speakerMute32Filled : level < 40 ? speaker132Regular : speaker232Regular;
  return <Icon icon={icon} width={20} />;
}

export const VolumeLabel = styled(Typography)(({ theme }) => ({
  fontSize: '0.75rem',
  marginLeft: theme.spacing(2),
}));
