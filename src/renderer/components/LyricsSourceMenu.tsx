import React, { useState } from 'react';
import Chip from '@mui/material/Chip';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { alpha, styled } from '@mui/material/styles';
import { Icon } from '@iconify/react';
import chevronDownIcon from '@iconify/icons-fluent/chevron-down-16-regular';
import checkmarkIcon from '@iconify/icons-fluent/checkmark-16-regular';
import { SOURCE_LABELS, type LyricsOption, type LyricsSource } from '../utils/lyricsSource';

// Same fill as the lyrics panel's offset pill, so the two read as one set.
const Trigger = styled(Chip)(({ theme }) => ({
  backgroundColor: alpha(theme.palette.text.primary, 0.08),
  '&.MuiChip-sizeMedium': { height: 32 },
  '&.MuiChip-clickable.MuiChip-sizeMedium::after': { inset: 'calc((100% - 44px) / 2) -2px' },
  '&.MuiChip-clickable:hover': { backgroundColor: alpha(theme.palette.text.primary, 0.14) },
  '& .MuiChip-label': {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
    opacity: 0.8,
  },
}));

const Item = styled(MenuItem)({ minHeight: 44 });

const ORDER = Object.keys(SOURCE_LABELS) as LyricsSource[];

interface LyricsSourceMenuProps {
  current: LyricsSource | null;
  options: LyricsOption[] | null;
  onChoose: (_source: LyricsSource) => void;
  className?: string;
}

const LyricsSourceMenu = React.memo(function LyricsSourceMenu({
  current,
  options,
  onChoose,
  className,
}: LyricsSourceMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const have = new Set(options?.map(o => o.source));
  const sources = ORDER.filter(s => s === 'LRCLIB' || have.has(s));

  return (
    <>
      <Trigger
        className={className}
        clickable
        aria-haspopup="menu"
        onClick={e => setAnchor(e.currentTarget)}
        label={
          <>
            {current ? `Source: ${SOURCE_LABELS[current]}` : 'No lyrics'}
            <Icon icon={chevronDownIcon} width={14} />
          </>
        }
      />
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {sources.map(source => (
          <Item
            key={source}
            selected={source === current}
            onClick={() => {
              setAnchor(null);
              onChoose(source);
            }}
          >
            <ListItemIcon>
              {source === current && <Icon icon={checkmarkIcon} width={16} />}
            </ListItemIcon>
            <ListItemText
              primary={SOURCE_LABELS[source]}
              secondary={source === 'LRCLIB' && !have.has('LRCLIB') ? 'Look up online' : undefined}
            />
          </Item>
        ))}
      </Menu>
    </>
  );
});

export default LyricsSourceMenu;
