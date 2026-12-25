import React from 'react';
import {
  alpha,
  Box,
  ButtonBase,
  Collapse,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  MenuItem,
  Select,
  Typography,
  type Theme,
} from '@mui/material';
import { Icon, type IconifyIcon } from '@iconify/react';
import chevronRightIcon from '@iconify/icons-fluent/chevron-right-20-regular';
import XTFader from '../../components/XTFader';
import { featureGroupSx, insetSurface, subheaderSx, subOptionsSx } from './settingsSx';

/** A section of rows under a sticky header, as on the main Settings page. */
export function SettingsGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <List
      subheader={
        title ? (
          <ListSubheader color="inherit" sx={subheaderSx}>
            {title}
          </ListSubheader>
        ) : undefined
      }
    >
      {children}
    </List>
  );
}

/**
 * A setting row. Given children, they are its options: a recessed panel under the row,
 * shown while `expanded`, as Mood Analysis does on the main page.
 */
export function SettingsRow({
  icon,
  title,
  description,
  titleId,
  control,
  expanded = false,
  children,
}: {
  /** An element for a mark the Fluent set lacks, such as a brand's. */
  icon: IconifyIcon | React.ReactElement;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** For the control's aria-labelledby. */
  titleId?: string;
  control?: React.ReactNode;
  expanded?: boolean;
  children?: React.ReactNode;
}) {
  const row = (
    <ListItem sx={{ flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
      <ListItemIcon>
        {React.isValidElement(icon) ? icon : <Icon icon={icon} width="2rem" />}
      </ListItemIcon>
      {/* A small basis, so on a narrow window only a wide control wraps, not the text. */}
      <ListItemText
        id={titleId}
        primary={title}
        secondary={description}
        sx={{ flex: '1 1 10rem' }}
      />
      {control && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 'auto', mr: 0.5 }}>
          {control}
        </Box>
      )}
    </ListItem>
  );
  if (!children) return row;
  return (
    // The gap under the panel collapses with it, so a closed row spaces like any other.
    <Box component="li" sx={{ ...featureGroupSx, mb: 0 }}>
      <List disablePadding>
        {row}
        <Collapse in={expanded} unmountOnExit>
          <List disablePadding sx={theme => ({ ...subOptionsSx(theme), mb: 1.5 })}>
            {children}
          </List>
        </Collapse>
      </List>
    </Box>
  );
}

/** A row inside a SettingsRow's options panel. */
export function SettingsSubRow({
  icon,
  label,
  labelId,
  children,
}: {
  icon: IconifyIcon;
  label: React.ReactNode;
  /** For the control's aria-labelledby. */
  labelId?: string;
  children: React.ReactNode;
}) {
  return (
    // As tall as a panel row with a description, like the main page's, though this has none.
    <ListItem sx={{ flexWrap: { xs: 'wrap', sm: 'nowrap' }, minHeight: 68 }}>
      <ListItemIcon>
        <Icon icon={icon} width="1.5rem" />
      </ListItemIcon>
      <ListItemText primary={label} primaryTypographyProps={{ id: labelId }} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, ml: 'auto', mr: 0.5 }}>
        {children}
      </Box>
    </ListItem>
  );
}

const navCardSx = (theme: Theme) => {
  const tint = alpha(theme.palette.primary.main, 0.1);
  return {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    width: '100%',
    minHeight: 48,
    px: 2,
    py: 2,
    textAlign: 'left',
    borderRadius: `${theme.shape.borderRadius}px`,
    border: `1px solid ${theme.palette.surfaces.glassBorder}`,
    bgcolor: insetSurface(theme),
    // Laid over the card's own colour: lightening it instead would match the page.
    '&:hover, &.Mui-focusVisible': { backgroundImage: `linear-gradient(${tint}, ${tint})` },
  };
};

export function SliderSubRow({
  icon,
  label,
  value,
  range,
  format,
  onChange,
  onCommit,
}: {
  icon: IconifyIcon;
  label: string;
  value: number;
  range: { min: number; max: number; step: number };
  format: (_v: number) => string;
  onChange: (_v: number) => void;
  onCommit: (_v: number) => void;
}) {
  return (
    <SettingsSubRow icon={icon} label={label}>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ minWidth: 64, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
      >
        {format(value)}
      </Typography>
      <Box sx={{ width: { xs: 160, sm: 260 }, display: 'flex', px: 1 }}>
        <XTFader
          orientation="horizontal"
          value={value}
          min={range.min}
          max={range.max}
          step={range.step}
          aria-label={label}
          getAriaValueText={format}
          onChange={(_, v) => onChange(v as number)}
          onChangeCommitted={(_, v) => onCommit(v as number)}
        />
      </Box>
    </SettingsSubRow>
  );
}

/**
 * A link to a sub-page, drawn as a Windows Settings card. Only these are cards, so a card
 * always means "opens a page"; settings themselves stay rows.
 */
export function SettingsNavCard({
  icon,
  title,
  description,
  onClick,
}: {
  icon: IconifyIcon;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    // As wide as Music Sources on the main page, with its icon slot, but taller: a whole
    // page sits behind it.
    <ListItem disableGutters>
      <ButtonBase component="div" onClick={onClick} sx={navCardSx}>
        <ListItemIcon sx={{ minWidth: { xs: '2.75rem', sm: '3.5rem' } }}>
          <Icon icon={icon} width="2rem" />
        </ListItemIcon>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="div">{title}</Typography>
          <Typography component="div" variant="body2" color="text.secondary">
            {description}
          </Typography>
        </Box>
        <Icon
          icon={chevronRightIcon}
          width={20}
          style={{ flexShrink: 0, marginLeft: 16, opacity: 0.7 }}
        />
      </ButtonBase>
    </ListItem>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Shown under the label in the open menu only, so the closed control stays short. */
  detail?: string;
}

export function ChoiceSelect<T extends string>({
  labelledBy,
  value,
  choices,
  onChange,
}: {
  labelledBy: string;
  value: T;
  choices: Choice<T>[];
  onChange: (_next: T) => void;
}) {
  return (
    <Select
      size="small"
      value={value}
      inputProps={{ 'aria-labelledby': labelledBy }}
      renderValue={v => choices.find(c => c.value === v)?.label}
      onChange={e => onChange(e.target.value as T)}
      sx={{ minWidth: 180 }}
    >
      {choices.map(c => (
        <MenuItem key={c.value} value={c.value} sx={{ maxWidth: 360 }}>
          <ListItemText
            primary={c.label}
            secondary={c.detail}
            secondaryTypographyProps={{ sx: { whiteSpace: 'normal' } }}
          />
        </MenuItem>
      ))}
    </Select>
  );
}
